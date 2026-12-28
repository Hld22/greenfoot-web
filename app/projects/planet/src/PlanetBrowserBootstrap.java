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
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.util.Base64;
import javax.imageio.ImageIO;

public final class PlanetBrowserBootstrap {
    private static String worldClassName = "Planet";
    private static final int START = 1, PAUSE = 2, ACT_ONCE = 3, RESET = 4;

    private PlanetBrowserBootstrap() { }

    public static native void publishFrame(String pngBase64);
    public static native void publishStatus(String message);
    public static native int pollCommand();

    public static void main(String[] args) throws Exception {
        if (args != null && args.length > 0 && "--extract-project".equals(args[0])) {
            extractProjectFiles(args);
            return;
        }
        if (args != null && args.length > 0 && args[0] != null && !args[0].trim().isEmpty()) {
            worldClassName = args[0].trim();
        }
        if (!worldClassName.matches("[A-Za-z_$][A-Za-z0-9_$]*(\\.[A-Za-z_$][A-Za-z0-9_$]*)*")) {
            throw new IllegalArgumentException("Ungültiger World-Klassenname: " + worldClassName);
        }
        publishStatus("Java-Bootstrap erreicht. Lade World-Klasse: " + worldClassName);
        GreenfootUtil.initialise(new GreenfootUtilDelegateStandAlone());
        ActorDelegateStandAlone.setupAsActorDelegate();
        ActorDelegateStandAlone.initProperties(new ExportedProjectProperties());

        Simulation.initialize();
        WorldHandler.initialise(new BrowserWorldDelegate());
        final WorldHandler handler = WorldHandler.getInstance();
        final Simulation simulation = Simulation.getInstance();
        simulation.attachWorldHandler(handler);

        Thread controls = new Thread(() -> controlLoop(simulation, handler), "PlanetBrowserControls");
        controls.setDaemon(true);
        controls.start();

        publishStatus("Greenfoot bereit. Erzeuge Welt " + worldClassName + "…");
        // WebLauncher only constructed the scenario in this browser setup; it
        // did not register the resulting World with WorldHandler. Construct
        // the scenario world directly and explicitly make it the active world.
        World initialWorld = createWorld();
        handler.setWorld(initialWorld, false);
        render(initialWorld);
        publishStatus("Welt bereit: " + worldClassName + ". Start, Pause, Act und Reset sind verfügbar.");
    }

    /**
     * Copies flat files from CheerpJ's JavaScript-writable /str mount into
     * /files, where Java can create the directory tree needed by javac and
     * by Greenfoot's image/resource loader.
     *
     * Arguments are pairs: /str/source-N, relative/project/path.
     */
    private static void extractProjectFiles(String[] args) throws Exception {
        if ((args.length - 1) % 2 != 0) {
            throw new IllegalArgumentException("Projektdatei-Liste ist unvollständig.");
        }
        File root = new File("/files/greenfoot-import");
        if (!root.exists() && !root.mkdirs()) {
            throw new IllegalStateException("Projektverzeichnis konnte nicht angelegt werden: " + root);
        }
        File classes = new File("/files/greenfoot-classes");
        if (!classes.exists() && !classes.mkdirs()) {
            throw new IllegalStateException("Klassenverzeichnis konnte nicht angelegt werden: " + classes);
        }
        byte[] buffer = new byte[8192];
        for (int i = 1; i < args.length; i += 2) {
            String source = args[i];
            String relative = args[i + 1].replace('\\\\', '/');
            if (source == null || !source.startsWith("/str/") ||
                relative.startsWith("/") || relative.isEmpty()) {
                throw new IllegalArgumentException("Ungültiger Projektdateipfad: " + relative);
            }
            String[] parts = relative.split("/");
            for (String part : parts) {
                if (part.isEmpty() || ".".equals(part) || "..".equals(part)) {
                    throw new IllegalArgumentException("Unsicherer Projektdateipfad: " + relative);
                }
            }
            File target = new File(root, relative);
            String rootPath = root.getCanonicalPath() + File.separator;
            if (!target.getCanonicalPath().startsWith(rootPath)) {
                throw new IllegalArgumentException("Projektdateipfad verlässt das Projektverzeichnis: " + relative);
            }
            File parent = target.getParentFile();
            if (!parent.exists() && !parent.mkdirs()) {
                throw new IllegalStateException("Projekt-Unterordner konnte nicht angelegt werden: " + parent);
            }
            try (FileInputStream input = new FileInputStream(source);
                 FileOutputStream output = new FileOutputStream(target)) {
                int count;
                while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            }
        }
        publishStatus("Projektdateien in das Java-Dateisystem übernommen: " + ((args.length - 1) / 2));
    }

    private static World createWorld() throws Exception {
        Class<?> worldType = Class.forName(worldClassName);
        if (!World.class.isAssignableFrom(worldType)) {
            throw new IllegalArgumentException(worldClassName + " erweitert greenfoot.World nicht.");
        }
        return (World) worldType.getDeclaredConstructor().newInstance();
    }

    private static void controlLoop(Simulation simulation, WorldHandler handler) {
        while (!Thread.currentThread().isInterrupted()) {
            try {
                int command = pollCommand();
                switch (command) {
                    case START:
                        simulation.setPaused(false);
                        publishStatus("Simulation läuft.");
                        break;
                    case PAUSE:
                        simulation.setPaused(true);
                        publishStatus("Simulation pausiert.");
                        break;
                    case ACT_ONCE:
                        // Greenfoot clears runOnce while transitioning from running
                        // to paused. Wait until its simulation thread has completed
                        // that transition before requesting the single step.
                        simulation.setPaused(true);
                        if (waitUntilPaused(simulation, 3000L)) {
                            simulation.runOnce();
                            publishStatus("Einzelschritt angefordert.");
                        } else {
                            publishStatus("Act fehlgeschlagen: Simulation konnte nicht sicher pausieren.");
                        }
                        break;
                    case RESET:
                        simulation.setPaused(true);
                        World current = handler.getWorld();
                        if (current == null) {
                            publishStatus("Reset nicht möglich: Planet-Welt ist nicht registriert.");
                        } else {
                            World fresh = createWorld();
                            handler.setWorld(fresh, false);
                            render(fresh);
                            publishStatus("Welt " + worldClassName + " zurückgesetzt. Simulation pausiert.");
                        }
                        break;
                    default:
                        break;
                }
                Thread.sleep(30L);
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
            } catch (Throwable error) {
                publishStatus("Steuerungsfehler: " + error.getClass().getSimpleName()
                    + ": " + String.valueOf(error.getMessage()));
                error.printStackTrace();
            }
        }
    }

    /**
     * In Greenfoot, WAITING is the state reached inside simulationWait() once
     * the current act-round has finished and the paused simulation is idle.
     */
    private static boolean waitUntilPaused(Simulation simulation, long timeoutMillis)
        throws InterruptedException {
        long deadline = System.nanoTime() + timeoutMillis * 1_000_000L;
        while (System.nanoTime() < deadline) {
            if (simulation.getState() == Thread.State.WAITING) {
                return true;
            }
            Thread.sleep(5L);
        }
        return simulation.getState() == Thread.State.WAITING;
    }

    private static final class BrowserWorldDelegate implements WorldHandlerDelegate {
        @Override public void setWorld(World oldWorld, World newWorld) {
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
