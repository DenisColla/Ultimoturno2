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
# Mobile networks stall for seconds. Clients ping every 2 s, so 150 s of
# silence only happens to a dead socket; a slow reader gets 6 s per write.
IDLE_SECONDS = 150
WRITE_SECONDS = 6
PING_INTERVAL = 5
PONG_TIMEOUT = 10
MESSAGES_PER_SECOND = 64
BYTES_PER_SECOND = 4 * 1024 * 1024
# Room for the catch-up burst after a stall: about 12 s of 20 Hz traffic.
MESSAGE_BURST = 256
BYTE_BURST = 6 * 1024 * 1024
MAX_FORWARDED_HOPS = 8

# Neither handshake headers nor URLs, close reasons, codes or frames go to logs.
quiet = logging.getLogger("relay.websocket")
quiet.disabled = True


async def event(ws, name, **details):
    await asyncio.wait_for(ws.send(json.dumps({"event": name, **details})), WRITE_SECONDS)


async def reject(ws, message, retry=False):
    # retry tells a resuming client that the same ticket may succeed later.
    if retry:
        await event(ws, "error", message=message, retry=True)
    else:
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


REJOIN_SECONDS = 90
# A phone sent to the background during an acknowledged pause may be frozen
# by Android for minutes; the pause never closes the room (OPEN_WORLD.md §6).
PAUSED_REJOIN_SECONDS = 600
PROTOCOL = "UT/2.0/5"
# Samples (20 Hz frames and inputs) are superseded by the next one. Above this
# much unsent data the reader is slow: drop them instead of waiting on drain(),
# which would hold the room lock and stall the sender's controls and pings.
SAMPLE_PREFIXES = ('["frame",', '["input",')
SAMPLE_BUFFER = 32 * 1024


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


def pause_state(text):
    """The host's reliable ["pause", seq, on, round, rel] control, or None."""
    if len(text) > 128 or not text.startswith('["pause",'):
        return None
    try:
        message = json.loads(text)
    except (ValueError, RecursionError):
        return None
    if isinstance(message, list) and len(message) == 5 and isinstance(message[2], bool):
        return message[2]
    return None


def backlog(ws):
    transport = getattr(ws, "transport", None)
    try:
        return transport.get_write_buffer_size() if transport else 0
    except (AttributeError, RuntimeError):
        return 0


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
        self.timers = set()
        self.pending = True
        self.closed = False
        # Last pause control forwarded from the host.
        self.paused = False

    def schedule(self, seconds):
        if self.expiry:
            self.expiry.cancel()
        deadline = self.deadline = monotonic() + seconds
        self.expiry = asyncio.get_running_loop().call_later(seconds, self.fire, deadline)

    def fire(self, deadline):
        # The event loop keeps only weak references to tasks.
        task = asyncio.create_task(self.expire(deadline))
        self.timers.add(task)
        task.add_done_callback(self.timers.discard)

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
            self.schedule(PAUSED_REJOIN_SECONDS if self.paused else REJOIN_SECONDS)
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
        if (isinstance(request, dict) and request.get("action") == "sync" and len(request) == 2
                and type(request.get("id")) is int and 0 < request["id"] <= self.generation):
            # A late answer to an older barrier, or one that arrives after
            # the barrier lifted, is harmless and must not end the room.
            if not self.deadline or request["id"] != self.generation or monotonic() >= self.deadline:
                return
            self.ack.add(role)
            if len(self.ack) == 2:
                # Only lift the barrier when both writes succeed. If the other
                # phone drops here, never disconnect the healthy ACK sender or
                # restart the rejoin reservation.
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
            if text.startswith(SAMPLE_PREFIXES) and backlog(destination) > SAMPLE_BUFFER:
                return
            if role == "host":
                paused = pause_state(text)
                if paused is not None:
                    self.paused = paused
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
        # One network or a comma-separated list: every proxy hop in front of
        # the relay (on Render, its private load balancers and Cloudflare).
        self.trusted = ([ip_network(part.strip()) for part in trusted_proxy.split(",") if part.strip()]
                        if trusted_proxy else [])
        self.rooms = {}
        self.peers = {}
        self.attempts = {}
        self.cleanup = 0

    def trusts(self, addr):
        return any(addr.version == net.version and addr in net for net in self.trusted)

    def address(self, ws):
        addr = ip_address(ws.remote_address[0])
        if not self.trusts(addr):
            return addr
        # Each trusted proxy appends the address it received the request from.
        # Walk back from the last hop and stop at the first untrusted address:
        # anything further left may have been written by the client itself.
        hops = [hop.strip() for line in ws.request.headers.get_all("X-Forwarded-For")
                for hop in line.split(",")]
        for hop in reversed(hops[-MAX_FORWARDED_HOPS:]):
            try:
                addr = ip_address(hop)
            except ValueError:
                break
            if not self.trusts(addr):
                break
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
            await reject(ws, "Troppi tentativi. Riprova tra un minuto.", retry=True)
            return
        if sum(self.peers.values()) >= MAX_PEERS or self.peers.get(addr, 0) >= MAX_PER_IP:
            await reject(ws, "Server occupato. Riprova più tardi.", retry=True)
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
