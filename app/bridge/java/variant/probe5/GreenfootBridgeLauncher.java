package variant.probe5;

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

/**
 * Starts the original Greenfoot Simulation with a real Actor/World and
 * reports the Actor's actual coordinates through the CheerpJ native bridge.
 */
public final class GreenfootBridgeLauncher {
    private static final CountDownLatch ACTED = new CountDownLatch(1);
    private static volatile int actCount;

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

        GreenfootBridgeWorld world = new GreenfootBridgeWorld();
        GreenfootBridgeActor actor = world.getObjects(GreenfootBridgeActor.class).get(0);
        int beforeX = actor.getX();
        BrowserRenderer.renderActor(actor.getX(), actor.getY(), 0);

        handler.setWorld(world, false);
        simulation.runOnce();

        boolean completed = ACTED.await(3, TimeUnit.SECONDS);
        simulation.abort();
        simulation.interrupt();
        simulation.join(2000);

        int afterX = actor.getX();
        System.out.println("ORIGINAL_GREENFOOT_ACTOR_BRIDGE=" + beforeX + "->" + afterX
            + "; actCount=" + actCount + "; completed=" + completed
            + "; threadAlive=" + simulation.isAlive());

        if (!completed || afterX != beforeX + 1 || actCount != 1 || simulation.isAlive()) {
            throw new AssertionError("Original Greenfoot Actor bridge test failed");
        }
        BrowserRenderer.publishStatus("ORIGINAL_GREENFOOT_ACTOR_BRIDGE=OK; x="
            + afterX + "; actCount=" + actCount);
    }

    static void actorActed() {
        actCount++;
        ACTED.countDown();
    }
}
