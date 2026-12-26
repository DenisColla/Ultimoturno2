package it.atelier.ultimoturno;

import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;

public final class TestSaveFiles {
    private static void check(boolean ok, String what) { if (!ok) throw new AssertionError(what); }

    public static void main(String[] args) throws Exception {
        File folder = Files.createTempDirectory("turno").toFile();
        File current = new File(folder, "salvataggio.dat");
        SaveFiles saves = new SaveFiles(folder);
        check(saves.load().isEmpty(), "empty");
        check(!saves.store("") && !saves.store(null), "nothing to store");
        check(saves.store("{\"nome\":\"djathë\"}") && saves.load().equals("{\"nome\":\"djathë\"}"), "first copy");
        check(saves.store("due") && saves.load().equals("due"), "second copy");
        byte[] whole = Files.readAllBytes(current.toPath());
        Files.write(current.toPath(), Arrays.copyOf(whole, whole.length - 1));
        check(saves.load().equals("{\"nome\":\"djathë\"}"), "a cut file falls back to the copy before it");
        check(saves.store("tre") && saves.load().equals("tre"), "write over a damaged copy");
        Files.write(current.toPath(), "x".getBytes(StandardCharsets.UTF_8));
        check(saves.load().equals("{\"nome\":\"djathë\"}"), "a damaged copy never replaces the good one");
        char[] big = new char[SaveFiles.LIMIT + 1];
        Arrays.fill(big, 'a');
        check(!saves.store(new String(big)), "size limit");
        check(saves.store("quattro") && !new File(folder, "salvataggio.tmp").exists(), "no partial file left");
        for (File f : folder.listFiles()) f.delete();
        folder.delete();
        System.out.println("OK · internal save copy: atomic write, digest, fallback, size limit");
    }
}
