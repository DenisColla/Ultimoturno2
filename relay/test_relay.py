"""Loopback tests with production WebSocket framing and ephemeral ports."""

import asyncio
import json
import unittest
from unittest.mock import patch

from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed, InvalidStatus

if __package__:
    from . import server
else:
    import server


class RelayTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.relay = server.Relay()
        self.server = await self.relay.listen("127.0.0.1", 0)
        self.port = self.server.sockets[0].getsockname()[1]
        self.url = f"ws://127.0.0.1:{self.port}"

    async def asyncTearDown(self):
        self.server.close()
        await asyncio.wait_for(self.server.wait_closed(), 4)
        self.assertFalse(self.relay.rooms)
        self.assertFalse(self.relay.peers)

    async def socket(self, path="/room", **headers):
        return await connect(self.url + path, proxy=None, close_timeout=1, **headers)

    async def message(self, ws):
        return json.loads(await asyncio.wait_for(ws.recv(), 2))

    async def host(self):
        host = await self.socket(origin=server.ORIGIN)
        await host.send('{"action":"create","version":1}')
        msg = await self.message(host)
        self.assertEqual(msg["event"], "waiting")
        self.assertRegex(msg["code"], r"^[0-9]{8}$")
        return host, msg["code"]

    async def join(self, code):
        guest = await self.socket()
        await guest.send(json.dumps(dict(action="join", version=1, code=code)))
        return guest

    async def connected(self):
        host, code = await self.host()
        guest = await self.join(code)
        self.assertEqual(await self.message(host), {"event": "connected", "role": "host"})
        self.assertEqual(await self.message(guest), {"event": "connected", "role": "guest"})
        return host, guest, code

    async def test_health_and_origin(self):
        reader, writer = await asyncio.open_connection("127.0.0.1", self.port)
        writer.write(b"GET /healthz HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n")
        reply = await asyncio.wait_for(reader.read(), 2)
        writer.close()
        await writer.wait_closed()
        self.assertTrue(reply.startswith(b"HTTP/1.1 200 ") and reply.endswith(b"ok\n"), reply)
        for path, origin, status in [("/room", "https://example.org", 403),
                                     ("/room?code=1", server.ORIGIN, 404),
                                     ("/", None, 404)]:
            with self.assertRaises(InvalidStatus) as ctx:
                await self.socket(path, origin=origin)
            self.assertEqual(ctx.exception.response.status_code, status)

    async def test_transparent_text_and_close(self):
        with patch.object(server.secrets, "randbelow", return_value=12345):
            host, guest, code = await self.connected()
        self.assertEqual(code, "00012345")
        third = await self.join(code)
        self.assertEqual((await self.message(third))["event"], "error")
        for sender, receiver in [(host, guest), (guest, host)]:
            frames = ['["ping",1,null]', ' ["prova", "Città 👋"] ', "è" * 65536]
            for payload in frames:
                await sender.send(payload)
            for payload in frames:
                self.assertEqual(await asyncio.wait_for(receiver.recv(), 2), payload)
        await guest.close()
        await asyncio.wait_for(host.wait_closed(), 2)

    async def test_race_and_disconnect(self):
        host, code = await self.host()
        a, b = await asyncio.gather(self.join(code), self.join(code))
        answers = await asyncio.gather(self.message(a), self.message(b))
        self.assertCountEqual([m["event"] for m in answers], ["connected", "error"])
        await host.close()
        await asyncio.wait_for(asyncio.gather(a.wait_closed(), b.wait_closed()), 2)
        late = await self.join(code)
        self.assertEqual((await self.message(late))["event"], "error")

    async def test_invalid_and_rate_limited(self):
        for text in ['{', b'{}', '{"action":"create","version":true}',
                     '{"action":"join","version":1,"code":12345678}',
                     '{"action":"join","version":1,"code":"ab345678"}']:
            ws = await self.socket()
            await ws.send(text)
            msg = await self.message(ws)
            self.assertEqual(msg["event"], "error")
            self.assertTrue(msg["message"])
        with patch.object(server, "ATTEMPTS_PER_MINUTE", 5):
            ws = await self.socket()
            self.assertIn("Troppi tentativi", (await self.message(ws))["message"])

    async def test_upstream_ip_is_opt_in(self):
        headers = {"X-Forwarded-For": "192.0.2.1, 192.0.2.2"}
        ws = await self.socket(additional_headers=headers)
        await ws.send("[]")
        await self.message(ws)
        self.assertEqual(set(map(str, self.relay.attempts)), {"127.0.0.1"})
        self.relay.trusted = server.ip_network("127.0.0.1")
        ws = await self.socket(additional_headers=headers)
        await ws.send("[]")
        await self.message(ws)
        self.assertEqual(set(map(str, self.relay.attempts)), {"127.0.0.1", "192.0.2.2"})

    async def test_timeout_and_waiting_protocol(self):
        with patch.object(server, "HELLO_SECONDS", .08):
            ws = await self.socket()
            self.assertIn("scaduta", (await self.message(ws))["message"])
        with patch.object(server, "WAIT_SECONDS", .08):
            host, _ = await self.host()
            self.assertIn("scaduta", (await self.message(host))["message"])
        host, _ = await self.host()
        await host.send("prematuro")
        self.assertEqual((await self.message(host))["event"], "error")
        with patch.object(server, "IDLE_SECONDS", .08):
            host, guest, _ = await self.connected()
            await asyncio.wait_for(asyncio.gather(host.wait_closed(), guest.wait_closed()), 2)

    async def test_caps_and_invalid_game_frames(self):
        for payload, expected in [(b"binary", 1003), ("a" * 131073, 1009)]:
            host, guest, _ = await self.connected()
            await host.send(payload)
            with self.assertRaises(ConnectionClosed):
                await asyncio.wait_for(guest.recv(), 2)
            await asyncio.wait_for(host.wait_closed(), 2)
            self.assertEqual(host.close_code, expected)
        with patch.object(server, "MAX_PEERS", 1):
            host, _ = await self.host()
            self.assertIn("occupato", (await self.message(await self.socket()))["message"])
            await host.close()


if __name__ == "__main__":
    unittest.main()
