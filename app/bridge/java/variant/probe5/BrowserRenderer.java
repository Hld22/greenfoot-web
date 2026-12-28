package variant.probe5;

/** Native Java-to-browser rendering bridge. Implemented by CheerpJ in index.html. */
public final class BrowserRenderer {
    private BrowserRenderer() {}

    public static native void renderActor(int x, int y, int frame);
    public static native void publishStatus(String message);
}
