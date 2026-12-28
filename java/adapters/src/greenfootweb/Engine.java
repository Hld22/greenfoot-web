package greenfootweb;

import greenfoot.Actor;
import greenfoot.ActorVisitor;
import greenfoot.GreenfootImage;
import greenfoot.UserInfo;
import greenfoot.World;
import greenfoot.WorldVisitor;
import greenfoot.core.ActInterruptedException;
import greenfoot.core.ImageCache;
import greenfoot.core.Simulation;
import greenfoot.core.WorldHandler;
import greenfoot.event.SimulationListener;
import greenfoot.gui.WorldRenderer;
import greenfoot.platforms.GreenfootUtilDelegate;
import greenfoot.platforms.WorldHandlerDelegate;
import greenfoot.util.GreenfootUtil;
import java.awt.image.BufferedImage;
import java.awt.image.DataBufferInt;
import java.lang.reflect.Constructor;
import java.lang.reflect.Field;
import java.lang.reflect.InvocationTargetException;
import java.net.URL;
import java.util.Collections;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;

/**
 * Connects the original Greenfoot simulation to the page. All project code
 * (constructors, act(), interactive calls) runs on Greenfoot's simulation thread;
 * the main thread only reads commands and compiles.
 */
final class Engine {
    private static final long FRAME_NANOS = 24_000_000L;

    private static Simulation simulation;
    private static WorldHandler handler;
    private static volatile Project project;
    private static volatile String worldClass;

    private static final Queue<Runnable> tasks = new ConcurrentLinkedQueue<>();
    private static volatile Runnable nextWorld;

    private static volatile boolean running;
    private static volatile boolean inRound;
    private static volatile boolean inTask;
    private static volatile boolean held;
    private static volatile boolean pauseAfterRound;
    private static String publishedState = "";

    private static final WorldRenderer renderer = new WorldRenderer();
    private static BufferedImage image;
    private static long lastFrame;

    private Engine() { }

    static void start() {
        GreenfootUtil.initialise(new Resources());
        ActorVisitor.setDelegate(Engine::classImage);
        Simulation.initialize();
        WorldHandler.initialise(new Display());
        handler = WorldHandler.getInstance();
        simulation = Simulation.getInstance();
        simulation.attachWorldHandler(handler);
        simulation.addSimulationListener(new Listener());
        try {
            // Otherwise every key press asks AWT for the num lock state.
            Field numLock = handler.getKeyboardManager().getClass().getDeclaredField("hasNumLock");
            numLock.setAccessible(true);
            numLock.setBoolean(handler.getKeyboardManager(), false);
        } catch (ReflectiveOperationException e) {
            // Only affects the numeric keypad.
        }
    }

    static WorldHandler handler() { return handler; }
    static Project project() { return project; }
    static World world() { return handler.getWorld(); }
    static boolean onSimulationThread() { return Thread.currentThread() == simulation; }

    // ---- Commands from the page (main thread) ----

    static void run() {
        if (!handler.hasWorld()) return;
        Guard.hold(false);
        pauseAfterRound = false;
        simulation.setPaused(false);
    }

    static void pause() {
        if (inRound || inTask) {
            Guard.hold(true);
            new Thread(() -> {
                try {
                    Thread.sleep(Guard.GRACE_NANOS / 1_000_000L + 10L);
                } catch (InterruptedException e) {
                    return;
                }
                if (Guard.holding() && !held) simulation.interrupt(); // cut a running Greenfoot.delay() short
            }, "Pause").start();
        } else {
            simulation.setPaused(true);
        }
    }

    static void act() {
        if (!handler.hasWorld()) return;
        if (held || running) {
            pauseAfterRound = true;
            Guard.hold(false);
        } else {
            simulation.runOnce();
        }
    }

    static void stop() { simulation.setPaused(true); }

    static void setSpeed(int speed) { simulation.setSpeed(speed); }

    static void reset() {
        if (project != null && worldClass != null) show(project, worldClass, -1);
    }

    /** Abandons whatever project code is running and then creates the given world. */
    static void show(Project target, String className, int speed) {
        nextWorld = () -> createWorld(target, className, speed);
        tasks.clear();
        Guard.abort();
        Json.event("cancelAsk").send();
        simulation.setPaused(true);
        simulation.interrupt();
        // Runs once the old act() has unwound. If a world exists, its round is ended
        // properly first and the STOPPED event below continues with the new world.
        simulation.runLater(() -> {
            Guard.clear();
            if (!handler.hasWorld()) takeNextWorld();
        });
    }

    /** Stops the current world without a replacement, e.g. after a failed compile. */
    static void unload() {
        if (!handler.hasWorld()) return;
        nextWorld = Engine::clearWorld;
        tasks.clear();
        Guard.abort();
        Json.event("cancelAsk").send();
        simulation.setPaused(true);
        simulation.interrupt();
        simulation.runLater(Guard::clear);
    }

    /** Runs project code on the simulation thread, also while an act() is held by Pause. */
    static void submit(Runnable task) {
        tasks.add(task);
        simulation.runLater(Engine::drain);
    }

    // ---- Simulation thread ----

    private static boolean drain() {
        boolean any = false;
        for (Runnable task; (task = tasks.poll()) != null; any = true) {
            inTask = true;
            publishState();
            try {
                task.run();
            } catch (ActInterruptedException e) {
                // Reset was pressed while the task was running.
            } catch (Throwable t) {
                report(t);
            } finally {
                inTask = false;
                publishState();
            }
        }
        return any;
    }

    /** Called by the guard in the middle of project code while Pause is active. */
    static void holdHere() {
        if (held) return; // interactive call made while holding: let it run
        boolean outerTask = inTask;
        held = true;
        inTask = false;
        publishState();
        handler.paint(true);
        try {
            while (Guard.holding() && !Guard.aborting()) {
                if (drain()) handler.paint(true);
                try {
                    Thread.sleep(25L);
                } catch (InterruptedException e) {
                    // Woken up by another command; the loop condition decides.
                }
            }
        } finally {
            held = false;
            inTask = outerTask;
            publishState();
        }
    }

    private static void takeNextWorld() {
        Runnable next = nextWorld;
        nextWorld = null;
        if (next != null) next.run();
        publishState();
    }

    private static void clearWorld() {
        handler.discardWorld();
        Interaction.clear();
        Json.event("noWorld").send();
    }

    private static void createWorld(Project target, String className, int speed) {
        if (target != project) {
            ImageCache.getInstance().clearImageCache();
            project = target;
        }
        if (speed >= 0) simulation.setSpeed(speed);
        worldClass = className;
        Interaction.clear();
        handler.getKeyboardManager().focusLost();
        handler.clearWorldSet();
        inTask = true;
        publishState();
        try {
            Constructor<?> constructor = target.loader.loadClass(className).getDeclaredConstructor();
            constructor.setAccessible(true);
            Object world = Simulation.newInstance(constructor);
            if (!handler.checkWorldSet()) handler.setWorld((World) world, false);
            Json.event("world").put("name", world().getClass().getName())
                .put("width", world().getWidth()).put("height", world().getHeight())
                .put("cellSize", world().getCellSize()).send();
        } catch (Throwable t) {
            Throwable cause = t instanceof InvocationTargetException ? t.getCause() : t;
            if (cause instanceof ActInterruptedException) {
                if (nextWorld == null) clearWorld(); // otherwise superseded by another reset
                return;
            }
            clearWorld();
            report(cause);
        } finally {
            inTask = false;
            publishState();
        }
    }

    static void report(Throwable t) {
        Throwable cause = t instanceof InvocationTargetException && t.getCause() != null ? t.getCause() : t;
        cause.printStackTrace();
        Json.event("error").put("message", "Fehler im Programm, siehe Ausgabe.").send();
    }

    private static synchronized void publishState() {
        if (nextWorld != null) return; // a reset passes through states nobody needs to see
        String state = held && !inTask ? "held" : running || inRound || inTask ? "running" : "paused";
        if (state.equals(publishedState)) return;
        publishedState = state;
        Json.event("state").put("state", state).send();
    }

    private static final class Listener implements SimulationListener {
        @Override public void simulationChangedSync(SyncEvent event) {
            if (event == SyncEvent.STARTED) {
                running = true;
                publishState();
            } else if (event == SyncEvent.NEW_ACT_ROUND) {
                inRound = true;
                publishState();
                Guard.breathe(); // at full speed the simulation itself never sleeps
            } else if (event == SyncEvent.END_ACT_ROUND) {
                inRound = false;
                if (pauseAfterRound || Guard.holding()) {
                    pauseAfterRound = false;
                    Guard.hold(false);
                    simulation.setPaused(true);
                }
            }
        }

        @Override public void simulationChangedAsync(AsyncEvent event) {
            if (event == AsyncEvent.CHANGED_SPEED) {
                Json.event("speed").put("speed", simulation.getSpeed()).send();
            } else if (event == AsyncEvent.STOPPED) {
                running = false;
                inRound = false;
                pauseAfterRound = false;
                if (!Guard.aborting()) {
                    Guard.hold(false);
                    if (nextWorld != null) simulation.runLater(Engine::takeNextWorld);
                }
                publishState();
            }
        }
    }

    // ---- Greenfoot platform hooks ----

    private static final class Display implements WorldHandlerDelegate {
        @Override public void paint(World world, boolean force) {
            if (world == null) return;
            long now = System.nanoTime();
            if (!force && now - lastFrame < FRAME_NANOS) return;
            int width = WorldVisitor.getWidthInPixels(world);
            int height = WorldVisitor.getHeightInPixels(world);
            if (image == null || image.getWidth() != width || image.getHeight() != height) {
                image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
            }
            renderer.renderWorld(world, image);
            Bridge.frame(((DataBufferInt) image.getRaster().getDataBuffer()).getData(), width, height);
            lastFrame = System.nanoTime();
        }

        @Override public String ask(String prompt) {
            handler.paint(true);
            String answer = Bridge.ask(prompt == null ? "" : prompt);
            if (Guard.aborting()) throw new ActInterruptedException("Reset");
            return answer == null ? "" : answer;
        }

        @Override public void instantiateNewWorld(String className, Runnable runIfError) { reset(); }

        @Override public void notifyStoppedWithError() {
            Json.event("error").put("message", "Fehler im Programm, siehe Ausgabe.").send();
        }

        @Override public void setWorld(World oldWorld, World newWorld) {
            if (newWorld != null) Json.event("worldName").put("name", newWorld.getClass().getName()).send();
        }

        @Override public void discardWorld(World world) { }
        @Override public void objectAddedToWorld(Actor actor) { }
    }

    private static GreenfootImage classImage(String className) {
        Project current = project;
        return current == null ? null : GreenfootUtil.getGreenfootImage(className,
            current.properties.getProperty("class." + className + ".image"));
    }

    private static final class Resources implements GreenfootUtilDelegate {
        @Override public URL getResource(String path) {
            URL found = project == null ? null : project.resource(path);
            return found != null ? found : Engine.class.getClassLoader().getResource(path);
        }

        @Override public String getGreenfootLogoPath() {
            return Engine.class.getClassLoader().getResource("greenfoot.png").toString();
        }

        @Override public Iterable<String> getSoundFiles() { return Collections.emptyList(); }
        @Override public boolean isStorageSupported() { return false; }
        @Override public UserInfo getCurrentUserInfo() { return null; }
        @Override public boolean storeCurrentUserInfo(UserInfo data) { return false; }
        @Override public List<UserInfo> getTopUserInfo(int limit) { return null; }
        @Override public List<UserInfo> getNearbyUserInfo(int limit) { return null; }
        @Override public GreenfootImage getUserImage(String userName) { return null; }
        @Override public String getUserName() { return null; }
    }
}
