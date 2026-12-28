package variant.probe5;

/** Native Java-to-browser bridge. Implemented by CheerpJ in index.html. */
public final class BrowserRenderer {
    private BrowserRenderer() {}
    public static native void renderActor(int x, int y, int frame);
    public static native void publishStatus(String message);
    /** 0 none, 1 start, 2 pause, 3 act once, 4 reset. */
    public static native int pollCommand();
}
