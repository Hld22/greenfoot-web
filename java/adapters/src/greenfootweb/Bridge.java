package greenfootweb;

/** Native methods implemented in app/runtime/runtime.js. */
final class Bridge {
    private Bridge() { }

    /** Blocks the calling thread until the page has a command. Fields are separated by U+0001. */
    static native String nextCommand();

    /** Sends one JSON encoded event to the page. */
    static native void event(String json);

    /** Shows a finished frame (0xRRGGBB per pixel). */
    static native void frame(int[] pixels, int width, int height);

    /** Shows an input dialog and blocks until it is answered. */
    static native String ask(String prompt);

    static native void sound(int id, String action, String path, int value);
}
