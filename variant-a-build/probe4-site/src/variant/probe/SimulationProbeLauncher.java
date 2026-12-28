package variant.probe;

import greenfoot.Actor;
import greenfoot.ActorVisitor;
import greenfoot.GreenfootImage;
import greenfoot.World;
import greenfoot.core.Simulation;
import greenfoot.core.WorldHandler;
import greenfoot.platforms.ActorDelegate;
import greenfoot.platforms.WorldHandlerDelegate;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/** Runs the original Greenfoot WorldHandler and Simulation with browser-neutral input shims. */
public final class SimulationProbeLauncher {
    public static final CountDownLatch ACTED = new CountDownLatch(1);
    public static volatile int actCount = 0;

    public static void main(String[] args) throws Exception {
        ActorVisitor.setDelegate(new ActorDelegate() {
            @Override public GreenfootImage getImage(String name) { return null; }
        });

        WorldHandler.initialise(new WorldHandlerDelegate() {
            @Override public void setWorld(World oldWorld, World newWorld) {}
            @Override public void instantiateNewWorld(String className, Runnable runIfError) {}
            @Override public void discardWorld(World world) {}
            @Override public void objectAddedToWorld(Actor actor) {}
            @Override public String ask(String prompt) { return ""; }
            @Override public void paint(World drawWorld, boolean forcePaint) {}
            @Override public void notifyStoppedWithError() {}
        });

        WorldHandler handler = WorldHandler.getInstance();
        Simulation.initialize();
        Simulation simulation = Simulation.getInstance();
        simulation.attachWorldHandler(handler);

        ProbeWorld world = new ProbeWorld();
        ProbeActor actor = world.getObjects(ProbeActor.class).get(0);
        int beforeX = actor.getX();
        handler.setWorld(world, false);
        simulation.runOnce();

        boolean completed = ACTED.await(3, TimeUnit.SECONDS);
        // Greenfoot's abort flag is observed after waking a paused wait.
        simulation.abort();
        simulation.interrupt();
        simulation.join(2000);

        int afterX = actor.getX();
        System.out.println("ORIGINAL_SIMULATION_PROBE=" + beforeX + "->" + afterX
            + "; actCount=" + actCount + "; completed=" + completed
            + "; threadAlive=" + simulation.isAlive());

        if (!completed || afterX != beforeX + 1 || actCount != 1 || simulation.isAlive()) {
            throw new AssertionError("Original Simulation probe failed");
        }
    }
}
