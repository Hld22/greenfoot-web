package greenfoot.gui.input;
/** Browser-neutral input stub for this runtime proof only. */
public class KeyboardManager {
    public KeyboardManager() {}
    public synchronized void clearLatchedKeys() {}
    public synchronized String getKey() { return ""; }
    public synchronized boolean isKeyDown(String key) { return false; }
    public void focusGained() {}
    public void focusLost() {}
}
