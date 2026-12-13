package it.atelier.ultimoturno;

import java.io.ByteArrayInputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Pure Java. Only this fixture can select a loopback address. */
public final class TestLanTransport {
    private static void check(boolean ok) {
        if (!ok) throw new AssertionError();
    }
    private static String next(LanTransport p, String kind) throws Exception {
        long end = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        while (System.nanoTime() < end) {
            LanTransport.Event e = p.poll();
            if (e == null) { Thread.sleep(5); continue; }
            if (!kind.equals(e.kind)) throw new AssertionError("Expected "+kind+" but got "+e.kind+" "+e.text);
            return e.text;
        }
        throw new AssertionError("Timed out waiting for "+kind);
    }
    private static String host(LanTransport p) throws Exception {
        check(p.start(true, null, null));
        String json = next(p, "waiting");
        Matcher m = Pattern.compile("\\{\"ip\":\"127\\.0\\.0\\.1\",\"code\":\"([0-9]{8})\"\\}").matcher(json);
        check(m.matches());
        return m.group(1);
    }
    private static void connect(LanTransport a, LanTransport b, String code) throws Exception {
        check(b.start(false, "127.0.0.1", code));
        check("guest".equals(next(b, "connected")));
        check("host".equals(next(a, "connected")));
    }
    public static void main(String[] args) throws Exception {
        LanTransport.Local qa = new LanTransport.Local(LanTransport.privateIP("192.168.43.1"), 24);
        check(qa.accepts(LanTransport.privateIP("192.168.43.2")));
        for (String value : new String[]{"192.168.43.255", "192.168.43.0", "192.168.42.2", "192.168.43.1", "10.1.1.2", "172.16.0.1"})
            check(!qa.accepts(LanTransport.privateIP(value)));
        for (String invalid : new String[]{null, "", "host", "example.net", "127.0.0.1", "172.32.0.1", "10.0.0.300",
                                          "192.168.0.1:8080", "192.168.01.01", "::1", "10.1", "8.8.8.8"}) {
            try { LanTransport.privateIP(invalid); throw new AssertionError(invalid); }
            catch (IOException expected) {}
        }
        for (byte[] bytes : new byte[][] {
            {0,0,0,0}, {-1,-1,-1,-1}, {0,2,0,1}, {0,0,0,3,'x'}, {0,0,0,1,-1}
        }) {
            try {
                LanTransport.readFrame(new DataInputStream(new ByteArrayInputStream(bytes)));
                throw new AssertionError("Invalid frame accepted");
            } catch (IOException expected) {}
        }
        InetAddress loop = InetAddress.getByAddress(new byte[]{127,0,0,1});
        LanTransport.AddressChooser chooser = new LanTransport.AddressChooser() {
            @Override public LanTransport.Local choose(InetAddress target) { return new LanTransport.Local(loop, 8); }
            @Override public InetAddress parse(String ip) { return loop; }
        };
        int port;
        try (ServerSocket free = new ServerSocket(0, 1, loop)) { port = free.getLocalPort(); }
        LanTransport a = new LanTransport(() -> {}, chooser, port);
        LanTransport b = new LanTransport(() -> {}, chooser, port);
        try {
            check(!a.send("disconnected"));
            host(a); a.close();
            String code = host(a);
            try (Socket other = new Socket(loop, port)) {
                DataOutputStream out = new DataOutputStream(other.getOutputStream());
                out.write("UT/0.0.0/0".getBytes(StandardCharsets.US_ASCII));
                out.flush();
            }
            String wrong = (code.charAt(0) == '0' ? "1" : "0") + code.substring(1);
            check(b.start(false, "127.0.0.1", wrong));
            next(b, "closed");
            check(!a.hasEvents());
            connect(a, b, code);
            check(!a.send(null) && !a.send(""));
            char[] chars = new char[LanTransport.MAX_BYTES];
            Arrays.fill(chars, 'x');
            String limit = new String(chars);
            check(!a.send(limit + "x"));
            Arrays.fill(chars, 'ò');
            check(!a.send(new String(chars)));
            check(a.send(limit));
            check(limit.equals(next(b, "data")));
            String text = "Prima riga\nSeconda 🧟 \" + ' fine";
            for (int i=0; i<10; i++) check(b.send(text + i));
            for (int i=0; i<10; i++) check((text+i).equals(next(a, "data")));
            a.close();
            next(b, "closed"); check(!a.hasEvents() && !a.send("no"));
            connect(a, b, host(a));
            check(a.send("nuova stanza")); check("nuova stanza".equals(next(b,"data")));
            b.close(); next(a, "closed"); check(!b.hasEvents());
            for (int i=0; i<15; i++) { a.start(true, null, null); a.close(); }
            host(a); a.close(); Thread.sleep(25); check(!a.hasEvents());
        } finally { a.dispose(); b.dispose(); }
        System.out.println("OK · private subnet, version, pairing, limits, framing, FIFO, cancellation and reconnection on loopback");
    }
}
