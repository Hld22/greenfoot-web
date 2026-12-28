package greenfootweb;

/** Lets the replaced Greenfoot sound classes reach the page. */
public final class SoundBridge {
    private SoundBridge() { }

    public static void send(int id, String action, String path, int volume) {
        Bridge.sound(id, action, path, volume);
    }
}
