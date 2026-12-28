/*
 * Greenfoot Web bootstrap for the Planet standalone scenario.
 *
 * Greenfoot is distributed under GPL-2.0 with the Classpath Exception.
 * This launcher initializes the Greenfoot core while replacing its JavaFX
 * renderer with a browser canvas.
 */
import greenfoot.Actor;
import greenfoot.World;
import greenfoot.core.ExportedProjectProperties;
import greenfoot.core.Simulation;
import greenfoot.core.WorldHandler;
import greenfoot.gui.WorldRenderer;
import greenfoot.platforms.WorldHandlerDelegate;
import greenfoot.platforms.standalone.ActorDelegateStandAlone;
import greenfoot.platforms.standalone.GreenfootUtilDelegateStandAlone;
import greenfoot.util.GreenfootUtil;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Base64;
import javax.imageio.ImageIO;

public final class PlanetBrowserBootstrap {
    private PlanetBrowserBootstrap() {
    }

    public static native void publishFrame(String pngBase64);
    public static native void publishStatus(String message);

    public static void main(String[] args) throws Exception {
        publishStatus("Java-Bootstrap erreicht: main() gestartet.");
        System.out.println("[Planet] Bootstrap main() gestartet.");

        publishStatus("Initialisiere Greenfoot-Dienstprogramme…");
        GreenfootUtil.initialise(new GreenfootUtilDelegateStandAlone());

        publishStatus("Initialisiere Actor-Delegate und Projekteigenschaften…");
        ActorDelegateStandAlone.setupAsActorDelegate();
        ActorDelegateStandAlone.initProperties(new ExportedProjectProperties());

        publishStatus("Initialisiere Greenfoot-Simulation…");
        Simulation.initialize();
        WorldHandler.initialise(new BrowserWorldDelegate());
        Simulation.getInstance().attachWorldHandler(WorldHandler.getInstance());

        publishStatus("Greenfoot-Kerndienste bereit. Starte Planet-Szenario…");
        System.out.println("[Planet] Greenfoot-Kerndienste bereit.");
        WebLauncher.main(args);

        publishStatus("Planet-Einstiegsmethode wurde beendet. Prüfe aktive Welt…");
        World world = WorldHandler.getInstance().getWorld();
        if (world != null) {
            render(world);
            publishStatus("Planet-Welt wurde erzeugt.");
        } else {
            publishStatus("WebLauncher lief durch, hat aber keine aktive Greenfoot-Welt gesetzt.");
        }
    }

    private static final class BrowserWorldDelegate implements WorldHandlerDelegate {
        @Override public void setWorld(World oldWorld, World newWorld) {
            publishStatus("Greenfoot-Welt gesetzt; rendere erste Ansicht…");
            if (newWorld != null) render(newWorld);
        }
        @Override public void instantiateNewWorld(String className, Runnable runIfError) {
            publishStatus("World-Neustart angefordert: " + className);
        }
        @Override public void discardWorld(World world) { }
        @Override public void objectAddedToWorld(Actor actor) {
            World world = actor.getWorld();
            if (world != null) render(world);
        }
        @Override public String ask(String prompt) { return ""; }
        @Override public void paint(World world, boolean forcePaint) {
            if (world != null) render(world);
        }
        @Override public void notifyStoppedWithError() {
            publishStatus("Greenfoot hat einen Fehler in der Simulation gemeldet.");
        }
    }

    private static synchronized void render(World world) {
        try {
            int width = world.getWidth() * world.getCellSize();
            int height = world.getHeight() * world.getCellSize();
            if (width <= 0 || height <= 0) return;
            BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_ARGB);
            new WorldRenderer().renderWorld(world, image);
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            if (ImageIO.write(image, "png", output)) {
                publishFrame(Base64.getEncoder().encodeToString(output.toByteArray()));
            } else {
                publishStatus("Kein PNG-Encoder in der Java-Laufzeit verfügbar.");
            }
        } catch (Throwable error) {
            publishStatus("Renderfehler: " + error.getClass().getSimpleName()
                + ": " + String.valueOf(error.getMessage()));
            error.printStackTrace();
        }
    }
}
