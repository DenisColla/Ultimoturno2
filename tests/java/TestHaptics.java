package it.atelier.ultimoturno;

/** Vibration table: every envelope is valid, short, and shaped like the weapon it stands for. */
public final class TestHaptics {
    private static void check(boolean ok, String why) {
        if (!ok) throw new AssertionError(why);
    }

    private static long energy(String id) {
        HapticPatterns.Pattern p = HapticPatterns.get(id);
        long sum = 0;
        for (int i = 0; i < p.timings.length; i++) sum += p.timings[i] * p.amplitudes[i];
        return sum;
    }

    public static void main(String[] args) {
        StringBuilder names = new StringBuilder();
        for (String id : new java.util.TreeSet<>(HapticPatterns.names())) {
            HapticPatterns.Pattern p = HapticPatterns.get(id);
            check(p.timings.length == p.amplitudes.length && p.timings.length % 2 == 0, id + ": lunghezze");
            check(p.length() > 5 && p.length() <= 260, id + ": durata " + p.length());
            for (int i = 0; i < p.timings.length; i++) {
                check(p.timings[i] >= 0 && (i % 2 == 0 ? p.amplitudes[i] == 0 : p.amplitudes[i] > 0 && p.amplitudes[i] <= 255
                    && p.timings[i] > 0), id + ": passo " + i);
            }
            for (int strength : new int[] {1, 45, 100}) {
                int[] scaled = p.scaled(strength);
                for (int i = 0; i < scaled.length; i++) check((scaled[i] == 0) == (p.amplitudes[i] == 0) && scaled[i] <= p.amplitudes[i], id);
            }
            check(p.primitives.length > 0, id);
            for (int[] row : p.primitives) check(row.length == 3 && row[0] >= 1 && row[0] <= 8 && row[1] > 0 && row[1] <= 100 && row[2] >= 0, id);
            names.append(id).append(' ');
        }
        check(HapticPatterns.get("altro") == null && HapticPatterns.get(null) == null, "nomi sconosciuti");
        check(energy("ak") * 3 < energy("heavy") && energy("ak") * 2 < energy("shotgun"), "il Barrett e l'M870 pesano di più dell'AK-47");
        check(energy("smg") < energy("pistol") && energy("parry") < energy("wave"), "gerarchia");
        check(HapticPatterns.get("perfect").timings.length > HapticPatterns.get("parry").timings.length, "risonanza della parata perfetta");
        System.out.println(names.toString().trim());
    }
}
