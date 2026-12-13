package it.atelier.ultimoturno;

import java.io.Closeable;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.InterfaceAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.SocketTimeoutException;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.ArrayDeque;
import java.util.Enumeration;
import java.util.Locale;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;

/** One authenticated pair per activity. No discovery, DNS, saved codes or remote server. */
final class LanTransport {
    static final int MAX_BYTES = 128 * 1024;
    private static final int PORT = 38471, SLOTS = 16, HELLO_MS = 5000, IDLE_MS = 100000;
    private static final byte[] VERSION = "UT/1.4.0/1".getBytes(StandardCharsets.US_ASCII);
    private static final String LOST = "Connessione interrotta. Controlla il Wi-Fi e ricrea la stanza.";
    private static final String ACCESS = "Verifica il codice, la rete e la versione del gioco.";
    private static final String NO_LAN = "Usa la stessa rete Wi-Fi o lo stesso hotspot e controlla l’IP.";
    private final SecureRandom random = new SecureRandom();
    private final Runnable signal;
    private final AddressChooser chooser;
    private final int port;
    private final ArrayDeque<Event> events = new ArrayDeque<>();
    private Session current;
    // A restart replaces any pending attempt. At most one reader and one writer survive a switch.
    private static ThreadPoolExecutor worker(String role) {
        return new ThreadPoolExecutor(0, 1, 15, TimeUnit.SECONDS, new ArrayBlockingQueue<>(1),
            r -> { Thread t = new Thread(r, "Turno-" + role); t.setDaemon(true); return t; },
            new ThreadPoolExecutor.DiscardOldestPolicy());
    }
    private final ThreadPoolExecutor reader = worker("LAN");
    private final ThreadPoolExecutor writer = worker("TX");

    static final class Event {
        final String kind, text;
        Event(String kind, String text) { this.kind = kind; this.text = text; }
    }

    /** Test seam for local sockets. Only the default selector is used on Android. */
    interface AddressChooser {
        Local choose(InetAddress target) throws IOException;
        default InetAddress parse(String ip) throws IOException { return privateIP(ip); }
    }
    static final class Local {
        final InetAddress ip;
        final int prefix;
        Local(InetAddress ip, int prefix) { this.ip = ip; this.prefix = prefix; }
        boolean accepts(InetAddress other) {
            if (!(other instanceof Inet4Address) || prefix < 8 || prefix > 30) return false;
            if (ip.isLoopbackAddress()) return ip.equals(other); // JVM tests only
            if (!ip.isSiteLocalAddress() || !other.isSiteLocalAddress() || ip.equals(other)) return false;
            int local = ByteBuffer.wrap(ip.getAddress()).getInt();
            int remote = ByteBuffer.wrap(other.getAddress()).getInt();
            int mask = -1 << (32 - prefix);
            int host = remote & ~mask;
            return ((local ^ remote) & mask) == 0 && host != 0 && host != ~mask;
        }
    }

    static InetAddress privateIP(String value) throws IOException {
        if (value == null || value.length() > 15) throw new IOException(NO_LAN);
        String[] parts = value.split("\\.", -1);
        if (parts.length != 4) throw new IOException(NO_LAN);
        byte[] raw = new byte[4];
        for (int i = 0; i < 4; i++) {
            if (!parts[i].matches("0|[1-9][0-9]{0,2}")) throw new IOException(NO_LAN);
            int n = Integer.parseInt(parts[i]);
            if (n > 255) throw new IOException(NO_LAN);
            raw[i] = (byte)n;
        }
        InetAddress ip = InetAddress.getByAddress(raw);
        if (!ip.isSiteLocalAddress()) throw new IOException(NO_LAN);
        return ip;
    }

    private static Local wifi(InetAddress target) throws IOException {
        Enumeration<NetworkInterface> all = NetworkInterface.getNetworkInterfaces();
        Local best = null;
        int rank = -1;
        while (all != null && all.hasMoreElements()) {
            NetworkInterface net = all.nextElement();
            String name = net.getName().toLowerCase(Locale.ROOT);
            int score = name.startsWith("ap") || name.startsWith("swlan") || name.startsWith("softap")
                || name.startsWith("br") ? 3 : name.startsWith("wlan") || name.startsWith("wifi") ? 2 :
                name.startsWith("eth") ? 1 : 0;
            if (score <= rank || score == 0 || !net.isUp() || net.isLoopback()) continue;
            for (InterfaceAddress binding : net.getInterfaceAddresses()) {
                InetAddress ip = binding.getAddress();
                int prefix = binding.getNetworkPrefixLength();
                if (!(ip instanceof Inet4Address) || !ip.isSiteLocalAddress() || prefix < 8 || prefix > 30) continue;
                Local local = new Local(ip, prefix);
                if (target == null || local.accepts(target)) { best = local; rank = score; break; }
            }
        }
        return best;
    }

    LanTransport(Runnable signal) { this(signal, LanTransport::wifi, PORT); }
    LanTransport(Runnable signal, AddressChooser chooser, int port) {
        this.signal = signal; this.chooser = chooser; this.port = port;
    }
    synchronized Event poll() { return events.pollFirst(); }
    synchronized boolean hasEvents() { return !events.isEmpty(); }
    synchronized boolean start(boolean hosting, String ip, String code) {
        close();
        if (reader.isShutdown()) return false;
        current = new Session(hosting, ip, code);
        reader.execute(current);
        return true;
    }
    synchronized boolean send(String text) {
        if (current == null || !current.connected || text == null || text.isEmpty() || text.length() > MAX_BYTES)
            return false;
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        return bytes.length <= MAX_BYTES && current.outgoing.offer(bytes);
    }
    synchronized void close() {
        Session previous = current;
        current = null;
        events.clear();
        if (previous != null) previous.cancel();
    }
    synchronized void dispose() {
        close(); reader.shutdownNow(); writer.shutdownNow();
    }
    private static void release(Closeable c) {
        if (c != null) try { c.close(); } catch (IOException ignored) {}
    }
    static String readFrame(DataInputStream input) throws IOException {
        int length = input.readInt();
        if (length <= 0 || length > MAX_BYTES) throw new IOException("Invalid frame");
        byte[] data = new byte[length];
        input.readFully(data);
        return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(data)).toString();
    }

    private final class Session implements Runnable {
        final boolean hosting;
        final String ip, code;
        final ArrayBlockingQueue<byte[]> outgoing = new ArrayBlockingQueue<>(SLOTS);
        volatile boolean cancelled, connected;
        volatile Socket peer;
        volatile ServerSocket listener;
        Session(boolean hosting, String ip, String code) {
            this.hosting = hosting; this.ip = ip; this.code = code;
        }
        void cancel() {
            cancelled = true; connected = false;
            release(listener); release(peer);
            outgoing.clear(); outgoing.offer(new byte[0]);
        }
        boolean offer(String kind, String text) {
            synchronized (LanTransport.this) {
                if (this != current || cancelled || events.size() >= SLOTS) return false;
                events.addLast(new Event(kind, text));
            }
            signal.run();
            return true;
        }
        void finish(String reason) {
            synchronized (LanTransport.this) {
                if (this != current) return;
                current = null;
                cancel();
                events.addLast(new Event("closed", reason));
            }
            signal.run();
        }

        // Both sides prove knowledge of the one-use code without sending it to the other.
        // Role-specific proofs bind two random challenges to this protocol version.
        byte[] proof(String key, byte role, byte[] challenge, byte[] response) throws GeneralSecurityException {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.US_ASCII), "HmacSHA256"));
            mac.update(VERSION); mac.update(role); mac.update(challenge);
            return mac.doFinal(response);
        }
        boolean handshake(Socket socket, String key) throws IOException, GeneralSecurityException {
            socket.setSoTimeout(HELLO_MS); socket.setTcpNoDelay(true);
            DataInputStream in = new DataInputStream(socket.getInputStream());
            DataOutputStream out = new DataOutputStream(socket.getOutputStream());
            byte[] challenge = new byte[16], response = new byte[16], version = new byte[VERSION.length], tag = new byte[32];
            out.write(VERSION); out.flush(); in.readFully(version);
            if (!MessageDigest.isEqual(version, VERSION)) return false;
            if (hosting) {
                random.nextBytes(challenge); out.write(challenge); out.flush();
                in.readFully(response); in.readFully(tag);
                if (!MessageDigest.isEqual(tag, proof(key, (byte)1, challenge, response))) return false;
                out.write(proof(key, (byte)2, challenge, response)); out.flush();
            } else {
                in.readFully(challenge);
                random.nextBytes(response); out.write(response);
                out.write(proof(key, (byte)1, challenge, response)); out.flush();
                in.readFully(tag);
                if (!MessageDigest.isEqual(tag, proof(key, (byte)2, challenge, response))) return false;
            }
            socket.setSoTimeout(IDLE_MS);
            return true;
        }
        void listen(Local local) throws IOException, GeneralSecurityException {
            String secret = String.format(Locale.ROOT, "%08d", random.nextInt(100000000));
            listener = new ServerSocket();
            if (cancelled) return;
            listener.setReuseAddress(true);
            listener.bind(new InetSocketAddress(local.ip, port), 1);
            final long end = System.nanoTime() + TimeUnit.MINUTES.toNanos(10);
            if (!offer("waiting", "{\"ip\":\"" + local.ip.getHostAddress() + "\",\"code\":\"" + secret + "\"}")) return;
            int tries = 0;
            while (!cancelled) {
                long left = TimeUnit.NANOSECONDS.toMillis(end - System.nanoTime());
                if (left <= 0) throw new SocketTimeoutException();
                listener.setSoTimeout((int)left);
                Socket guest = listener.accept();
                peer = guest;
                if (cancelled) return;
                try {
                    if (local.accepts(guest.getInetAddress()) && handshake(guest, secret)) return;
                } catch (IOException invalid) {
                    if (cancelled) return;
                }
                release(guest);
                if (++tries >= 5) { finish("Troppi tentativi. Crea una nuova stanza."); return; }
            }
        }
        @Override public void run() {
            String reason = LOST;
            try {
                if (cancelled) return;
                if (!hosting && (code == null || !code.matches("[0-9]{8}"))) { reason = ACCESS; return; }
                InetAddress remote = hosting ? null : chooser.parse(ip);
                Local local = chooser.choose(remote);
                if (local == null || (!hosting && !local.accepts(remote))) { reason = NO_LAN; return; }
                if (hosting) {
                    listen(local);
                    release(listener);
                } else {
                    peer = new Socket();
                    if (cancelled) return;
                    peer.bind(new InetSocketAddress(local.ip, 0));
                    peer.connect(new InetSocketAddress(remote, port), HELLO_MS);
                    reason = ACCESS;
                    if (!handshake(peer, code)) return;
                }
                if (cancelled) return;
                reason = LOST;
                connected = true;
                if (!offer("connected", hosting ? "host" : "guest")) return;
                writer.execute(this::write);
                DataInputStream input = new DataInputStream(peer.getInputStream());
                while (!cancelled) {
                    String text = readFrame(input);
                    if (!offer("data", text)) { reason = "Connessione sovraccarica. Ricrea la stanza."; return; }
                }
            } catch (SocketTimeoutException timeout) {
                reason = "Tempo scaduto. Controlla il Wi-Fi e ricrea la stanza.";
            } catch (IOException | GeneralSecurityException | RuntimeException error) {
                // Transport details, endpoint addresses and codes stay out of error messages.
            } finally {
                release(listener); release(peer);
                finish(reason);
            }
        }
        private void write() {
            try {
                DataOutputStream out = new DataOutputStream(peer.getOutputStream());
                while (!cancelled) {
                    byte[] data = outgoing.take();
                    if (cancelled || data.length == 0) break;
                    out.writeInt(data.length); out.write(data); out.flush();
                }
            } catch (IOException error) {
                release(peer);
            } catch (InterruptedException stopped) {
                Thread.currentThread().interrupt(); release(peer);
            }
        }
    }
}
