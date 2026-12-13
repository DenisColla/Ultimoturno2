"""Ephemeral two-player relay. Run one process per endpoint behind TLS."""

import asyncio
import json
import logging
import os
import re
import secrets
from ipaddress import ip_address, ip_network
from time import monotonic

from websockets.asyncio.server import serve
from websockets.exceptions import ConnectionClosed
from websockets.protocol import State

ORIGIN = "https://appassets.androidplatform.net"
MAX_MESSAGE = 131072
MAX_PEERS = 128
MAX_PER_IP = 16
ATTEMPTS_PER_MINUTE = 20
WAIT_SECONDS = 600
HELLO_SECONDS = 8
IDLE_SECONDS = 100
WRITE_SECONDS = 3

# Neither handshake headers nor URLs, close reasons, codes or frames go to logs.
quiet = logging.getLogger("relay.websocket")
quiet.disabled = True


async def event(ws, name, **details):
    await asyncio.wait_for(ws.send(json.dumps({"event": name, **details})), WRITE_SECONDS)


async def reject(ws, message):
    await event(ws, "error", message=message)
    await ws.close(1008)


def command(text):
    if not isinstance(text, str) or len(text) > 512:
        return None
    try:
        data = json.loads(text)
    except (ValueError, RecursionError):
        return None
    if not isinstance(data, dict) or type(data.get("version")) is not int or data["version"] != 1:
        return None
    if data.get("action") == "create" and set(data) == {"action", "version"}:
        return "create"
    code = data.get("code")
    if (data.get("action") == "join" and set(data) == {"action", "version", "code"}
            and isinstance(code, str) and re.fullmatch("[0-9]{8}", code)):
        return code
    return None


async def forward(source, destination):
    # A single outstanding write applies backpressure to each direction.
    start = monotonic()
    messages = size = 0
    while True:
        text = await asyncio.wait_for(source.recv(), IDLE_SECONDS)
        if not isinstance(text, str) or not text:
            await source.close(1003)
            return
        now = monotonic()
        if now - start >= 1:
            start, messages, size = now, 0, 0
        messages += 1
        size += len(text.encode("utf-8"))
        if messages > 64 or size > 4 * 1024 * 1024:
            await source.close(1008)
            return
        await asyncio.wait_for(destination.send(text), WRITE_SECONDS)


class Room:
    def __init__(self, host):
        self.host = host
        self.guest = None
        self.joined = asyncio.Event()

    async def run(self, code):
        await event(self.host, "waiting", code=code)
        # Reject early game data and release the code on a host disconnect.
        incoming = asyncio.create_task(self.host.recv())
        ready = asyncio.create_task(self.joined.wait())
        try:
            done, _ = await asyncio.wait((incoming, ready), timeout=WAIT_SECONDS,
                                         return_when=asyncio.FIRST_COMPLETED)
        finally:
            incoming.cancel()
            ready.cancel()
            await asyncio.gather(incoming, ready, return_exceptions=True)
        if incoming in done:
            await reject(self.host, "Attendi il secondo giocatore.")
            return
        if not done:
            await reject(self.host, "Stanza scaduta. Creane una nuova.")
            return
        # Both role notifications must precede all relayed packets.
        await event(self.host, "connected", role="host")
        await event(self.guest, "connected", role="guest")
        pair = [asyncio.create_task(forward(self.host, self.guest)),
                asyncio.create_task(forward(self.guest, self.host))]
        try:
            await asyncio.wait(pair, return_when=asyncio.FIRST_COMPLETED)
        finally:
            for task in pair:
                task.cancel()
            await asyncio.gather(*pair, return_exceptions=True)


class Relay:
    def __init__(self, trusted_proxy=None):
        self.trusted = ip_network(trusted_proxy) if trusted_proxy else None
        self.rooms = {}
        self.peers = {}
        self.attempts = {}
        self.cleanup = 0

    def address(self, ws):
        addr = ip_address(ws.remote_address[0])
        if self.trusted and addr in self.trusted:
            # The trusted final proxy must append or replace the last hop.
            chain = ws.request.headers.get_all("X-Forwarded-For")
            if chain:
                try:
                    addr = ip_address(chain[-1].rsplit(",", 1)[-1].strip())
                except ValueError:
                    pass
        return addr

    def admit(self, addr):
        now = monotonic()
        if now >= self.cleanup:
            self.attempts = {ip: times for ip, times in self.attempts.items() if times[-1] > now - 60}
            self.cleanup = now + 60
        if addr not in self.attempts and len(self.attempts) >= 4096:
            return False
        times = [t for t in self.attempts.get(addr, ()) if t > now - 60]
        if len(times) >= ATTEMPTS_PER_MINUTE:
            return False
        self.attempts[addr] = times + [now]
        return True

    @staticmethod
    def request(ws, request):
        if request.path == "/healthz":
            return ws.respond(200, "ok\n")
        if request.path != "/room":
            return ws.respond(404, "Percorso non disponibile.\n")

    async def host(self, ws):
        while True:
            code = f"{secrets.randbelow(100_000_000):08d}"
            if code not in self.rooms:
                break
        room = self.rooms[code] = Room(ws)
        try:
            await room.run(code)
        finally:
            self.rooms.pop(code, None)
            if room.guest is not None:
                await asyncio.gather(ws.close(), room.guest.close(), return_exceptions=True)

    async def handle(self, ws):
        addr = self.address(ws)
        if not self.admit(addr):
            await reject(ws, "Troppi tentativi. Riprova tra un minuto.")
            return
        if sum(self.peers.values()) >= MAX_PEERS or self.peers.get(addr, 0) >= MAX_PER_IP:
            await reject(ws, "Server occupato. Riprova più tardi.")
            return
        self.peers[addr] = self.peers.get(addr, 0) + 1
        try:
            try:
                first = await asyncio.wait_for(ws.recv(), HELLO_SECONDS)
            except TimeoutError:
                await reject(ws, "Richiesta scaduta. Riprova.")
                return
            action = command(first)
            if action is None:
                await reject(ws, "Richiesta non valida. Controlla il codice e la versione del gioco.")
            elif action == "create":
                await self.host(ws)
            else:
                room = self.rooms.get(action)
                if room is None or room.guest is not None or room.host.state is not State.OPEN:
                    await reject(ws, "Stanza inesistente, scaduta o già occupata.")
                    return
                # Claim synchronously. The host task owns both directions.
                room.guest = ws
                room.joined.set()
                await ws.wait_closed()
        except (ConnectionClosed, TimeoutError):
            pass
        finally:
            self.peers[addr] -= 1
            if not self.peers[addr]:
                del self.peers[addr]

    def listen(self, host, port):
        return serve(self.handle, host, port, origins=[ORIGIN, None], process_request=self.request,
                     compression=None, max_size=MAX_MESSAGE, max_queue=4, write_limit=65536,
                     open_timeout=5, close_timeout=2, ping_interval=15, ping_timeout=12,
                     server_header=None, logger=quiet)


async def main():
    relay = Relay(os.getenv("TRUSTED_PROXY"))
    async with relay.listen(os.getenv("HOST", "0.0.0.0"), int(os.getenv("PORT", "8080"))) as server:
        print(f"Relay pronto sulla porta {server.sockets[0].getsockname()[1]}", flush=True)
        await server.serve_forever()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
