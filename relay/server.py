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
PING_INTERVAL = 8
PONG_TIMEOUT = 18
MESSAGES_PER_SECOND = 64
BYTES_PER_SECOND = 4 * 1024 * 1024
MESSAGE_BURST = 128
BYTE_BURST = 6 * 1024 * 1024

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
    if not isinstance(data, dict) or type(data.get("version")) is not int:
        return None
    action = data.get("action")
    if data["version"] == 1 and action == "create" and len(data) == 2:
        return data
    code = data.get("code")
    if not isinstance(code, str) or not re.fullmatch("[0-9]{8}", code):
        return None
    if data["version"] == 1 and action == "join" and len(data) == 3:
        return data
    if (data["version"] == 2 and action == "resume" and len(data) == 5
            and data.get("role") in ("host", "guest") and isinstance(data.get("ticket"), str)
            and re.fullmatch("[0-9a-f]{64}", data["ticket"])):
        return data
    return None


REJOIN_SECONDS = 30
PROTOCOL = "UT/2.0/5"


class TrafficBudget:
    """Bound a mobile network's catch-up burst without raising sustained rates."""

    def __init__(self):
        self.updated = monotonic()
        self.messages = MESSAGE_BURST
        self.octets = BYTE_BURST

    def take(self, size):
        now = monotonic()
        elapsed = now - self.updated
        self.updated = now
        self.messages = min(MESSAGE_BURST, self.messages + elapsed * MESSAGES_PER_SECOND)
        self.octets = min(BYTE_BURST, self.octets + elapsed * BYTES_PER_SECOND)
        if self.messages < 1 or self.octets < size:
            return False
        self.messages -= 1
        self.octets -= size
        return True


def modern_hello(text):
    if len(text) > 256 or not text.startswith('["hello",'):
        return False
    try:
        message = json.loads(text)
        return (isinstance(message, list) and len(message) == 3
                and isinstance(message[2], list) and message[2][0] == PROTOCOL)
    except (ValueError, RecursionError, IndexError):
        return False


class Room:
    """One reader per socket. All membership changes happen under the room lock."""

    def __init__(self, rooms, code, host):
        self.rooms = rooms
        self.code = code
        self.sockets = {"host": host, "guest": None}
        # A seat keeps its own rate budget when a ticket replaces a socket.
        self.traffic = {role: TrafficBudget() for role in self.sockets}
        self.tickets = {}
        self.modern = set()
        self.lock = asyncio.Lock()
        self.generation = 0
        self.ack = set()
        self.deadline = 0
        self.expiry = None
        self.pending = True
        self.closed = False

    def schedule(self, seconds):
        if self.expiry:
            self.expiry.cancel()
        deadline = self.deadline = monotonic() + seconds
        self.expiry = asyncio.get_running_loop().call_later(
            seconds, lambda: asyncio.create_task(self.expire(deadline)))

    async def expire(self, deadline):
        async with self.lock:
            if not self.closed and self.deadline == deadline and monotonic() >= deadline:
                await self.end("Stanza scaduta. Creane una nuova." if self.pending else
                               "Tempo di rientro scaduto. Crea una nuova stanza.")

    async def end(self, reason=None):
        if self.closed:
            return
        self.closed = True
        self.rooms.pop(self.code, None)
        if self.expiry:
            self.expiry.cancel()
        self.tickets.clear()
        connected = [ws for ws in self.sockets.values() if ws and ws.state is State.OPEN]
        if reason:
            await asyncio.gather(*(event(ws, "error", message=reason) for ws in connected),
                                 return_exceptions=True)
        await asyncio.gather(*(ws.close() for ws in connected), return_exceptions=True)

    async def attach(self, ws, role, ticket):
        async with self.lock:
            if self.closed:
                await reject(ws, "Stanza scaduta. Creane una nuova.")
                return False
            if ticket is None:
                if not self.pending:
                    await reject(ws, "Stanza già occupata.")
                    return False
                host = self.sockets["host"]
                if host.state is not State.OPEN:
                    await reject(ws, "Stanza scaduta. Creane una nuova.")
                    return False
                self.expiry.cancel()
                self.deadline = 0
                self.pending = False
                self.sockets["guest"] = ws
                await event(host, "connected", role="host")
                await event(ws, "connected", role="guest")
                return True
            if (role not in self.tickets or not secrets.compare_digest(ticket, self.tickets[role])
                    or (self.deadline and monotonic() >= self.deadline)):
                await reject(ws, "Rientro non disponibile. Crea una nuova stanza.")
                return False
            # A half-open socket may still exist when a phone changes networks.
            previous = self.sockets[role]
            self.sockets[role] = ws
            if previous is not None:
                asyncio.create_task(previous.close())
            await self.suspend()
            return True

    async def suspend(self):
        # Repeated drops during a barrier cannot extend the original reservation.
        if not self.deadline:
            self.schedule(REJOIN_SECONDS)
        self.ack.clear()
        self.generation += 1
        ms = max(1, int(1000 * (self.deadline - monotonic())))
        live = [ws for ws in self.sockets.values() if ws and ws.state is State.OPEN]
        for ws in live:
            try:
                if len(live) == 2:
                    await event(ws, "sync", id=self.generation, ms=ms)
                else:
                    await event(ws, "reconnecting", ms=ms)
            except (ConnectionClosed, TimeoutError):
                asyncio.create_task(ws.close())

    async def depart(self, role, ws):
        async with self.lock:
            if self.closed or ws is not self.sockets[role]:
                return
            await self.detach(role)

    async def detach(self, role):
        # The caller owns the lock. A blocked destination may take seconds
        # to close. Reserve its seat and notify the sender immediately.
        self.sockets[role] = None
        if self.tickets:
            await self.suspend()
        else:
            await self.end()

    async def control(self, role, text):
        try:
            request = json.loads(text) if len(text) <= 128 else None
        except (ValueError, RecursionError):
            request = None
        if request == {"action": "leave"}:
            await self.end("Il compagno ha lasciato la stanza.")
            return
        if self.deadline and isinstance(request, dict) and request.get("action") == "sync":
            if request.get("id") != self.generation or monotonic() >= self.deadline:
                return
            self.ack.add(role)
            if len(self.ack) == 2:
                # Only lift the barrier when both writes succeed. If the other
                # phone drops here, never disconnect the healthy ACK sender or
                # restart the 30-second reservation.
                for seat, channel in self.sockets.items():
                    try:
                        await event(channel, "resumed")
                    except (ConnectionClosed, TimeoutError):
                        asyncio.create_task(channel.close())
                        await self.detach(seat)
                        return
                self.expiry.cancel()
                self.deadline = 0
            return
        await self.end("Messaggio co-op non valido.")

    async def dispatch(self, role, ws, text):
        async with self.lock:
            if self.closed or self.sockets[role] is not ws:
                return
            if self.pending:
                await self.end("Attendi il secondo giocatore.")
                return
            if text.lstrip().startswith("{"):
                # Server events are always objects. Application frames are arrays.
                if self.tickets:
                    await self.control(role, text)
                else:
                    await self.end("Messaggio co-op non valido.")
                return
            if self.deadline:
                return
            if not self.tickets and modern_hello(text):
                self.modern.add(role)
                if len(self.modern) == 2:
                    self.tickets = {r: secrets.token_hex(32) for r in self.sockets}
                    for player, channel in self.sockets.items():
                        await event(channel, "ticket", ticket=self.tickets[player])
            other = "guest" if role == "host" else "host"
            destination = self.sockets[other]
            try:
                await asyncio.wait_for(destination.send(text), WRITE_SECONDS)
            except (ConnectionClosed, TimeoutError):
                asyncio.create_task(destination.close())
                await self.detach(other)

    async def read(self, ws, role):
        budget = self.traffic[role]
        while not self.closed and self.sockets[role] is ws:
            # Until the guest arrives, the invitation timer owns the deadline.
            text = await asyncio.wait_for(ws.recv(), None if self.pending else IDLE_SECONDS)
            if self.closed or self.sockets[role] is not ws:
                return
            if not isinstance(text, str) or not text:
                await ws.close(1003)
                return
            if not budget.take(len(text.encode("utf-8"))):
                await self.depart(role, ws)
                await ws.close(1008)
                return
            await self.dispatch(role, ws, text)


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

    async def session(self, ws, action):
        kind = action["action"]
        if kind == "create":
            role = "host"
            if len(self.rooms) >= MAX_PEERS:
                await reject(ws, "Server occupato. Riprova più tardi.")
                return
            while True:
                code = f"{secrets.randbelow(100_000_000):08d}"
                if code not in self.rooms:
                    break
            room = self.rooms[code] = Room(self.rooms, code, ws)
        else:
            role = action.get("role", "guest")
            room = self.rooms.get(action["code"])
            if room is None:
                await reject(ws, "Stanza inesistente o scaduta. Verifica il codice.")
                return
        try:
            if kind == "create":
                async with room.lock:
                    room.schedule(WAIT_SECONDS)
                    await event(ws, "waiting", code=code)
            elif not await room.attach(ws, role, action.get("ticket")):
                return
            await room.read(ws, role)
        finally:
            await room.depart(role, ws)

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
            else:
                await self.session(ws, action)
        except (ConnectionClosed, TimeoutError):
            pass
        finally:
            self.peers[addr] -= 1
            if not self.peers[addr]:
                del self.peers[addr]

    def listen(self, host, port):
        return serve(self.handle, host, port, origins=[ORIGIN, None], process_request=self.request,
                     compression=None, max_size=MAX_MESSAGE, max_queue=4, write_limit=65536,
                     open_timeout=5, close_timeout=2, ping_interval=PING_INTERVAL, ping_timeout=PONG_TIMEOUT,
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
