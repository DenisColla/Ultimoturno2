package it.atelier.ultimoturno;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;

/**
 * Second copy of the save, outside the WebView storage. Each write goes to a
 * temporary file, reaches the disk, then replaces the current copy; the one
 * before it is kept. A copy with a wrong digest is never returned.
 */
final class SaveFiles {
    static final int LIMIT = 1 << 20;
    private final File current, previous, partial;

    SaveFiles(File folder) {
        current = new File(folder, "salvataggio.dat");
        previous = new File(folder, "salvataggio-precedente.dat");
        partial = new File(folder, "salvataggio.tmp");
    }

    synchronized boolean store(String text) {
        if (text == null || text.isEmpty()) return false;
        byte[] body = text.getBytes(StandardCharsets.UTF_8);
        if (body.length > LIMIT) return false;
        if (text.equals(read(current))) return true;
        try (FileOutputStream out = new FileOutputStream(partial)) {
            out.write(digest(body).getBytes(StandardCharsets.US_ASCII));
            out.write('\n');
            out.write(body);
            out.flush();
            out.getFD().sync();
        } catch (IOException full) {
            partial.delete();
            return false;
        }
        // A damaged current copy must not push out the good one before it.
        if (read(current) != null && !current.renameTo(previous)) return false;
        return partial.renameTo(current);
    }

    synchronized String load() {
        String text = read(current);
        if (text == null) text = read(previous);
        return text == null ? "" : text;
    }

    private static String read(File file) {
        if (!file.isFile() || file.length() > LIMIT + 65) return null;
        try (InputStream in = new FileInputStream(file)) {
            byte[] all = bytes(in, LIMIT + 65);
            if (all.length < 66 || all[64] != '\n') return null;
            byte[] body = java.util.Arrays.copyOfRange(all, 65, all.length);
            if (!digest(body).equals(new String(all, 0, 64, StandardCharsets.US_ASCII))) return null;
            return new String(body, StandardCharsets.UTF_8);
        } catch (IOException unreadable) {
            return null;
        }
    }

    static byte[] bytes(InputStream in, int limit) throws IOException {
        ByteArrayOutputStream all = new ByteArrayOutputStream();
        byte[] part = new byte[8192];
        for (int n; (n = in.read(part)) > 0; ) {
            if (all.size() + n > limit) throw new IOException("File troppo grande");
            all.write(part, 0, n);
        }
        return all.toByteArray();
    }

    private static String digest(byte[] body) {
        try {
            StringBuilder hex = new StringBuilder(64);
            for (byte b : MessageDigest.getInstance("SHA-256").digest(body)) hex.append(String.format("%02x", b));
            return hex.toString();
        } catch (NoSuchAlgorithmException impossible) {
            throw new IllegalStateException(impossible);
        }
    }
}
