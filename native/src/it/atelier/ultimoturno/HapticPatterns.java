package it.atelier.ultimoturno;

import java.util.HashMap;
import java.util.Map;

/**
 * The closed list of game vibrations. The page may only name one of these and a strength:
 * no waveform or duration is ever accepted from the WebView. No Android classes here, so
 * the table can be checked on any computer.
 */
final class HapticPatterns {
    /** VibrationEffect.Composition primitives, by value: they need Android 11 or 12. */
    static final int CLICK = 1, THUD = 2, QUICK_RISE = 4, QUICK_FALL = 6, TICK = 7, LOW_TICK = 8;

    static final class Pattern {
        /** Rows of {primitive, scale in percent, pause before it in milliseconds}. */
        final int[][] primitives;
        /** Alternating pause and pulse, starting with a pause, for motors without primitives. */
        final long[] timings;
        final int[] amplitudes;

        Pattern(int[][] primitives, long[] timings, int[] amplitudes) {
            this.primitives = primitives;
            this.timings = timings;
            this.amplitudes = amplitudes;
        }

        long length() {
            long total = 0;
            for (long part : timings) total += part;
            return total;
        }

        /** The same envelope at a chosen strength; a pulse never falls to a silent zero. */
        int[] scaled(int strength) {
            int[] out = new int[amplitudes.length];
            for (int i = 0; i < out.length; i++) {
                out[i] = amplitudes[i] == 0 ? 0 : Math.max(1, Math.min(255, amplitudes[i] * strength / 100));
            }
            return out;
        }
    }

    private static final Map<String, Pattern> ALL = new HashMap<>();

    private static void add(String id, int[][] primitives, long[] timings, int[] amplitudes) {
        ALL.put(id, new Pattern(primitives, timings, amplitudes));
    }

    static {
        // Firearms: the dry snap of an automatic, the deep blow of a large bore.
        add("pistol", new int[][] {{CLICK, 70, 0}}, new long[] {0, 16}, new int[] {0, 150});
        add("ak", new int[][] {{CLICK, 100, 0}, {TICK, 45, 12}}, new long[] {0, 14, 10, 7}, new int[] {0, 230, 0, 90});
        add("smg", new int[][] {{TICK, 85, 0}}, new long[] {0, 10}, new int[] {0, 130});
        add("rifle", new int[][] {{CLICK, 90, 0}}, new long[] {0, 15}, new int[] {0, 200});
        add("lmg", new int[][] {{CLICK, 80, 0}, {LOW_TICK, 60, 8}}, new long[] {0, 13, 6, 9}, new int[] {0, 190, 0, 110});
        add("magnum", new int[][] {{CLICK, 100, 0}, {THUD, 55, 6}}, new long[] {0, 18, 6, 34}, new int[] {0, 255, 0, 120});
        add("shotgun", new int[][] {{THUD, 100, 0}, {CLICK, 60, 0}}, new long[] {0, 26, 0, 46}, new int[] {0, 255, 0, 150});
        add("heavy", new int[][] {{CLICK, 100, 0}, {THUD, 100, 0}, {QUICK_FALL, 70, 10}},
            new long[] {0, 34, 0, 60, 0, 50}, new int[] {0, 255, 0, 190, 0, 80});
        add("launcher", new int[][] {{THUD, 90, 0}, {QUICK_FALL, 50, 12}}, new long[] {0, 30, 0, 50}, new int[] {0, 220, 0, 110});
        // Blade: a brush in the air, a short bite, steel on steel, the shock wave that swells.
        add("slash", new int[][] {{LOW_TICK, 45, 0}}, new long[] {0, 12}, new int[] {0, 60});
        add("cut", new int[][] {{TICK, 80, 0}, {LOW_TICK, 70, 14}}, new long[] {0, 9, 14, 16}, new int[] {0, 170, 0, 90});
        add("parry", new int[][] {{CLICK, 80, 0}, {TICK, 50, 34}}, new long[] {0, 12, 34, 8}, new int[] {0, 190, 0, 90});
        add("perfect", new int[][] {{CLICK, 100, 0}, {TICK, 80, 28}, {TICK, 50, 34}, {TICK, 25, 40}},
            new long[] {0, 14, 28, 9, 34, 8, 40, 7}, new int[] {0, 255, 0, 170, 0, 100, 0, 50});
        add("wave", new int[][] {{QUICK_RISE, 80, 0}, {THUD, 100, 0}, {QUICK_FALL, 50, 0}},
            new long[] {0, 40, 0, 45, 0, 55, 0, 60}, new int[] {0, 70, 0, 160, 0, 255, 0, 90});
        // World: the blow received, a nearby blast, the clean headshot.
        add("hurt", new int[][] {{THUD, 80, 0}}, new long[] {0, 55}, new int[] {0, 170});
        add("blast", new int[][] {{THUD, 100, 0}, {QUICK_FALL, 80, 0}}, new long[] {0, 60, 0, 90}, new int[] {0, 230, 0, 100});
        add("critical", new int[][] {{TICK, 100, 0}, {CLICK, 70, 30}}, new long[] {0, 8, 30, 14}, new int[] {0, 200, 0, 160});
    }

    static Pattern get(String id) {
        return id == null ? null : ALL.get(id);
    }

    static java.util.Set<String> names() {
        return ALL.keySet();
    }

    private HapticPatterns() {}
}
