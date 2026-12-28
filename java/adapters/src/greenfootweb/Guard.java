package greenfootweb;

import greenfoot.core.ActInterruptedException;
import java.util.ArrayList;
import java.util.List;

/**
 * Called from every loop iteration and method entry of project classes
 * (see {@link GuardTransformer}).
 *
 * CheerpJ runs all Java threads on the browser's main thread. A student's
 * "while (true) {}" would therefore freeze the whole tab, including any restart
 * button. The guard gives time back to the browser, and it is the point where
 * Reset can abandon an act() that never returns and Pause can hold one half way.
 */
public final class Guard {
    private static final long BREATHE_NANOS = 15_000_000L;

    /** Position of the project code that ran last: class number in the upper, line in the lower 16 bits. */
    public static int line;
    private static final List<String> classNames = new ArrayList<>();

    private static volatile boolean attention;
    private static volatile boolean abort;
    private static volatile boolean hold;
    private static int count;
    private static long lastBreath = System.nanoTime();

    private Guard() { }

    public static void tick() {
        if (attention) {
            attend();
        }
        if ((++count & 63) == 0) {
            breathe();
        }
    }

    private static void attend() {
        if (!Engine.onSimulationThread()) return;
        if (abort) throw new ActInterruptedException("Reset");
        if (hold) Engine.holdHere();
        if (abort) throw new ActInterruptedException("Reset");
    }

    /** Lets the browser handle input and repaint, at most once every 15 ms. */
    static void breathe() {
        long now = System.nanoTime();
        if (now - lastBreath < BREATHE_NANOS) return;
        try {
            Thread.sleep(1L);
        } catch (InterruptedException e) {
            // Simulation interrupts its thread to cut delays short. Keeping the flag
            // set would make every following sleep return at once and freeze the page.
        }
        lastBreath = System.nanoTime();
    }

    static void abort() {
        abort = true;
        hold = false;
        attention = true;
    }

    static void clear() {
        abort = false;
        hold = false;
        attention = false;
    }

    static synchronized int classNumber(String className) {
        classNames.add(className);
        return classNames.size() - 1 & 0x7fff;
    }

    static synchronized void forgetClasses() { classNames.clear(); }

    /** Name of the class whose code ran last. */
    static synchronized String currentClass() {
        int index = line >>> 16;
        return index < classNames.size() ? classNames.get(index) : "";
    }

    /** Source position of the code that ran last, such as "Rover.java:12". */
    static String currentPosition() {
        String name = currentClass();
        int inner = name.indexOf('$');
        return (inner < 0 ? name : name.substring(0, inner)) + ".java:" + (line & 0xffff);
    }

    static boolean aborting() { return abort; }

    static void hold(boolean on) {
        hold = on;
        attention = on || abort;
    }

    static boolean holding() { return hold; }
}
