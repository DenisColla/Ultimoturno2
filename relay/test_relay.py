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
        self.relay.trusted = [server.ip_network("127.0.0.1")]
        ws = await self.socket(additional_headers=headers)
        await ws.send("[]")
        await self.message(ws)
        self.assertEqual(set(map(str, self.relay.attempts)), {"127.0.0.1", "192.0.2.2"})
        # A chain of trusted hops (Cloudflare, then Render) is walked back to
        # the first untrusted address. Earlier entries may be forged.
        self.relay.trusted = server.Relay("127.0.0.0/8, 198.51.100.0/24,2001:db8::/32").trusted
        chain = {"X-Forwarded-For": "203.0.113.66, 192.0.2.9, 198.51.100.7"}
        ws = await self.socket(additional_headers=chain)
        await ws.send("[]")
        await self.message(ws)
        self.assertIn("192.0.2.9", set(map(str, self.relay.attempts)))
        self.assertNotIn("203.0.113.66", set(map(str, self.relay.attempts)))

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

    # Resume v2. Both phones must speak server.PROTOCOL for tickets to exist.
    async def modern(self):
        host, guest, code = await self.connected()
        await host.send(json.dumps(["hello", 1, [server.PROTOCOL, "salo", [1, 7, "levels"]]]))
        self.assertEqual((await asyncio.wait_for(guest.recv(), 2))[:9], '["hello",')
        await guest.send(json.dumps(["hello", 1, [server.PROTOCOL, "edo", None]]))
        tickets = {}
        for role, ws in (("host", host), ("guest", guest)):
            msg = await self.message(ws)
            self.assertEqual(msg["event"], "ticket")
            self.assertRegex(msg["ticket"], r"^[0-9a-f]{64}$")
            tickets[role] = msg["ticket"]
        self.assertEqual((await asyncio.wait_for(host.recv(), 2))[:9], '["hello",')
        self.assertNotEqual(tickets["host"], tickets["guest"])
        return host, guest, code, tickets

    async def resume(self, code, role, ticket):
        ws = await self.socket(origin=server.ORIGIN)
        await ws.send(json.dumps(dict(action="resume", version=2, code=code, role=role, ticket=ticket)))
        return ws

    @staticmethod
    def drop(ws):
        # No close frame: the relay only sees the TCP connection vanish.
        ws.transport.abort()

    async def leave(self, ws, *others):
        await ws.send('{"action":"leave"}')
        for peer in (ws, *others):
            await asyncio.wait_for(peer.wait_closed(), 2)

    async def test_resume_restores_the_seat(self):
        host, guest, code, tickets = await self.modern()
        self.drop(guest)
        waiting = await self.message(host)
        self.assertEqual(waiting["event"], "reconnecting")
        self.assertTrue(0 < waiting["ms"] <= server.REJOIN_SECONDS * 1000)
        # Game traffic during the barrier is discarded, never queued.
        await host.send('["frame",9,{"lost":true},1]')
        guest = await self.resume(code, "guest", tickets["guest"])
        syncs = [await self.message(ws) for ws in (host, guest)]
        self.assertEqual({m["event"] for m in syncs}, {"sync"})
        self.assertEqual(syncs[0]["id"], syncs[1]["id"])
        for ws in (host, guest):
            await ws.send(json.dumps({"action": "sync", "id": syncs[0]["id"]}))
        for ws in (host, guest):
            self.assertEqual(await self.message(ws), {"event": "resumed"})
        room = self.relay.rooms[code]
        self.assertEqual(room.deadline, 0)
        for sender, receiver in ((host, guest), (guest, host)):
            await sender.send('["ping",20,0,1]')
            self.assertEqual(await asyncio.wait_for(receiver.recv(), 2), '["ping",20,0,1]')
        # The host's seat can be resumed too, and a half-open socket is replaced.
        stale = host
        host = await self.resume(code, "host", tickets["host"])
        await asyncio.wait_for(stale.wait_closed(), 2)
        sync = await self.message(guest)
        self.assertEqual((await self.message(host))["id"], sync["id"])
        for ws in (host, guest):
            await ws.send(json.dumps({"action": "sync", "id": sync["id"]}))
        for ws in (host, guest):
            self.assertEqual(await self.message(ws), {"event": "resumed"})
        await self.leave(host, guest)

    async def test_resume_rejects_wrong_ticket(self):
        host, guest, code, tickets = await self.modern()
        self.drop(guest)
        self.assertEqual((await self.message(host))["event"], "reconnecting")
        for role, ticket in (("guest", tickets["host"]), ("guest", "0" * 64), ("host", tickets["guest"])):
            ws = await self.resume(code, role, ticket)
            msg = await self.message(ws)
            self.assertEqual(msg["event"], "error")
            self.assertIn("Rientro non disponibile", msg["message"])
            self.assertNotIn("retry", msg)
        for text in ('{"action":"resume","version":2,"code":"%s","role":"guest","ticket":"%s","x":1}'
                     % (code, tickets["guest"]),
                     '{"action":"resume","version":1,"code":"%s","role":"guest","ticket":"%s"}'
                     % (code, tickets["guest"])):
            ws = await self.socket()
            await ws.send(text)
            self.assertEqual((await self.message(ws))["event"], "error")
        ws = await self.resume("99999999" if code != "99999999" else "99999998", "guest", tickets["guest"])
        self.assertIn("inesistente", (await self.message(ws))["message"])
        # The room survives failed attempts and the real ticket still works.
        guest = await self.resume(code, "guest", tickets["guest"])
        sync = await self.message(guest)
        self.assertEqual(sync, await self.message(host))
        await self.leave(guest, host)

    async def test_rejoin_window_expires(self):
        with patch.object(server, "REJOIN_SECONDS", .3):
            host, guest, code, tickets = await self.modern()
            self.drop(guest)
            self.assertEqual((await self.message(host))["event"], "reconnecting")
            msg = await asyncio.wait_for(self.message(host), 2)
            self.assertIn("Tempo di rientro scaduto", msg["message"])
            await asyncio.wait_for(host.wait_closed(), 2)
            ws = await self.resume(code, "guest", tickets["guest"])
            self.assertIn("inesistente", (await self.message(ws))["message"])
            # Both phones lost: the reservation expires with nobody to tell.
            host, guest, code, tickets = await self.modern()
            self.drop(guest)
            self.assertEqual((await self.message(host))["event"], "reconnecting")
            self.drop(host)
            await asyncio.sleep(.5)
            self.assertNotIn(code, self.relay.rooms)

    async def test_sync_barrier(self):
        host, guest, code, tickets = await self.modern()
        room = self.relay.rooms[code]
        self.drop(guest)
        self.assertEqual((await self.message(host))["event"], "reconnecting")
        deadline = room.deadline
        guest = await self.resume(code, "guest", tickets["guest"])
        first = (await self.message(host))["id"]
        self.assertEqual((await self.message(guest))["id"], first)
        # A second drop during the barrier cannot extend the reservation.
        self.drop(guest)
        self.assertEqual((await self.message(host))["event"], "reconnecting")
        guest = await self.resume(code, "guest", tickets["guest"])
        sync = await self.message(host)
        self.assertEqual(await self.message(guest), sync)
        self.assertGreater(sync["id"], first)
        self.assertEqual(room.deadline, deadline)
        # Stale or one-sided answers do not lift the barrier.
        await host.send(json.dumps({"action": "sync", "id": first}))
        await guest.send(json.dumps({"action": "sync", "id": sync["id"]}))
        await guest.send('["input",5,[0],1]')
        with self.assertRaises(TimeoutError):
            await asyncio.wait_for(host.recv(), .3)
        self.assertTrue(room.deadline)
        await host.send(json.dumps({"action": "sync", "id": sync["id"]}))
        for ws in (host, guest):
            self.assertEqual(await self.message(ws), {"event": "resumed"})
        # A late duplicate answer after the barrier is ignored, not fatal.
        await host.send(json.dumps({"action": "sync", "id": sync["id"]}))
        await host.send('["frame",30,{},1]')
        self.assertEqual(await asyncio.wait_for(guest.recv(), 2), '["frame",30,{},1]')
        # Unknown control objects still end the room.
        await guest.send('{"action":"other"}')
        self.assertIn("non valido", (await self.message(host))["message"])
        await asyncio.wait_for(asyncio.gather(host.wait_closed(), guest.wait_closed()), 2)

    async def test_paused_room_keeps_the_seat_longer(self):
        """A phone frozen in the background during a pause has ten minutes."""
        host, guest, code, tickets = await self.modern()
        room = self.relay.rooms[code]
        # Only the host's reliable pause control counts, not the guest's request.
        await guest.send('["pause",2,true,1,1]')
        self.assertEqual(await asyncio.wait_for(host.recv(), 2), '["pause",2,true,1,1]')
        self.assertFalse(room.paused)
        await host.send('["pause",3,true,1,1]')
        self.assertEqual(await asyncio.wait_for(guest.recv(), 2), '["pause",3,true,1,1]')
        self.assertTrue(room.paused)
        self.drop(guest)
        waiting = await self.message(host)
        self.assertEqual(waiting["event"], "reconnecting")
        self.assertGreater(waiting["ms"], server.REJOIN_SECONDS * 1000)
        self.assertLessEqual(waiting["ms"], server.PAUSED_REJOIN_SECONDS * 1000)
        guest = await self.resume(code, "guest", tickets["guest"])
        sync = await self.message(host)
        self.assertEqual(await self.message(guest), sync)
        for ws in (host, guest):
            await ws.send(json.dumps({"action": "sync", "id": sync["id"]}))
        for ws in (host, guest):
            self.assertEqual(await self.message(ws), {"event": "resumed"})
        # Once the game resumes, a drop gets the usual window again.
        await host.send('["pause",4,false,1,2]')
        self.assertEqual(await asyncio.wait_for(guest.recv(), 2), '["pause",4,false,1,2]')
        self.drop(guest)
        waiting = await self.message(host)
        self.assertLessEqual(waiting["ms"], server.REJOIN_SECONDS * 1000)
        await self.leave(host)

    async def test_slow_reader_loses_samples_not_the_room(self):
        """A guest that cannot keep up must not stall the host behind drain():
        frames and inputs are dropped, controls and pings still go through."""
        import socket
        with patch.object(server, "WRITE_SECONDS", .5):
            host, guest, code, tickets = await self.modern()
            room = self.relay.rooms[code]
            relay_side = room.sockets["guest"].transport.get_extra_info("socket")
            relay_side.setsockopt(socket.SOL_SOCKET, socket.SO_SNDBUF, 4096)
            guest.transport.get_extra_info("socket").setsockopt(socket.SOL_SOCKET, socket.SO_RCVBUF, 4096)
            guest.transport.pause_reading()
            frame = json.dumps(["frame", 0, {"a": "x" * 4000}, 1])
            for _ in range(120):
                await host.send(frame)
            await host.send('["ready",130,null,1,1]')
            await host.send('["ping",131,0,1]')
            # No write timed out: the guest keeps its seat and nobody is told to wait.
            with self.assertRaises(TimeoutError):
                await asyncio.wait_for(host.recv(), 1)
            self.assertIs(room.sockets["guest"].transport.get_extra_info("socket"), relay_side)
            self.assertFalse(room.deadline)
            guest.transport.resume_reading()
            frames = 0
            while True:
                text = await asyncio.wait_for(guest.recv(), 4)
                if text.startswith('["frame",'):
                    frames += 1
                    continue
                self.assertEqual(text, '["ready",130,null,1,1]')
                break
            self.assertEqual(await asyncio.wait_for(guest.recv(), 2), '["ping",131,0,1]')
            self.assertLess(frames, 120)
            await self.leave(host, guest)

    async def test_retry_hint_for_transient_refusals(self):
        with patch.object(server, "ATTEMPTS_PER_MINUTE", 0):
            ws = await self.socket()
            msg = await self.message(ws)
            self.assertIn("Troppi tentativi", msg["message"])
            self.assertIs(msg["retry"], True)

    async def test_long_session_with_bursts(self):
        """Ten simulated minutes at 20 Hz each way, a 250-message catch-up
        burst and a resume halfway. A fake clock drives the rate budget."""
        clock = [server.monotonic()]
        with patch.object(server, "monotonic", lambda: clock[0]):
            host, guest, code, tickets = await self.modern()
            sent = received = 0
            frame = json.dumps(["frame", 0, {"a": [100] * 300}, 1])

            async def pump(count, step):
                nonlocal sent, received
                for _ in range(count):
                    clock[0] += step
                    await host.send(frame)
                    await guest.send('["input",1,[0,0,0,0,0,0,0,0,0,0,1,4,0,0,0,0],1]')
                    sent += 1
                for _ in range(count):
                    self.assertEqual(await asyncio.wait_for(guest.recv(), 2), frame)
                    self.assertTrue((await asyncio.wait_for(host.recv(), 2)).startswith('["input"'))
                    received += 1

            for minute in range(10):
                for _ in range(12):
                    await pump(100, .05)
                if minute == 4:
                    # A stalled network releases a backlog that the old burst
                    # of 128 messages would have treated as a flood.
                    clock[0] += 12
                    await pump(250, 0)
                if minute == 6:
                    self.drop(guest)
                    self.assertEqual((await self.message(host))["event"], "reconnecting")
                    guest = await self.resume(code, "guest", tickets["guest"])
                    sync = await self.message(host)
                    self.assertEqual(await self.message(guest), sync)
                    for ws in (host, guest):
                        await ws.send(json.dumps({"action": "sync", "id": sync["id"]}))
                    for ws in (host, guest):
                        self.assertEqual(await self.message(ws), {"event": "resumed"})
            self.assertEqual(sent, received)
            self.assertEqual(sent, 12250)
            self.assertIn(code, self.relay.rooms)
            await self.leave(host, guest)


if __name__ == "__main__":
    unittest.main()
