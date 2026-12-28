package variant.probe5;

import greenfoot.Actor;
import greenfoot.ActorVisitor;
import greenfoot.GreenfootImage;
import greenfoot.World;
import greenfoot.core.Simulation;
import greenfoot.core.WorldHandler;
import greenfoot.platforms.ActorDelegate;
import greenfoot.platforms.WorldHandlerDelegate;

/** Browser controls for the original Greenfoot Simulation thread. */
public final class GreenfootBridgeLauncher {
    private static final int START=1, PAUSE=2, ACT_ONCE=3, RESET=4;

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

        WorldHandler handler=WorldHandler.getInstance();
        Simulation.initialize();
        Simulation simulation=Simulation.getInstance();
        simulation.attachWorldHandler(handler);
        handler.setWorld(new GreenfootBridgeWorld(), false);
        renderCurrentActor(handler.getWorld());
        BrowserRenderer.publishStatus("BEREIT – Simulation pausiert. Start, Act oder Reset wählen.");

        Thread controls=new Thread(() -> controlLoop(simulation,handler),"BrowserControlBridge");
        controls.setDaemon(false);
        controls.start();
        controls.join();
    }

    private static void controlLoop(Simulation simulation, WorldHandler handler) {
        while (!Thread.currentThread().isInterrupted()) {
            try {
                switch (BrowserRenderer.pollCommand()) {
                    case START:
                        simulation.setPaused(false);
                        BrowserRenderer.publishStatus("Simulation läuft.");
                        break;
                    case PAUSE:
                        simulation.setPaused(true);
                        BrowserRenderer.publishStatus("Pause angefordert.");
                        break;
                    case ACT_ONCE:
                        simulation.setPaused(true);
                        simulation.runOnce();
                        BrowserRenderer.publishStatus("Einzelschritt angefordert.");
                        break;
                    case RESET:
                        simulation.setPaused(true);
                        handler.setWorld(new GreenfootBridgeWorld(), false);
                        renderCurrentActor(handler.getWorld());
                        BrowserRenderer.publishStatus("Welt zurückgesetzt. Simulation pausiert.");
                        break;
                    default:
                        break;
                }
                Thread.sleep(30L);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            } catch (Throwable t) {
                t.printStackTrace();
                BrowserRenderer.publishStatus("Java-Fehler: " + t.getClass().getSimpleName()
                    + ": " + String.valueOf(t.getMessage()));
            }
        }
    }

    private static void renderCurrentActor(World world) {
        if (world == null) return;
        java.util.List<GreenfootBridgeActor> actors=world.getObjects(GreenfootBridgeActor.class);
        if (!actors.isEmpty()) {
            GreenfootBridgeActor actor=actors.get(0);
            BrowserRenderer.renderActor(actor.getX(),actor.getY(),0);
        }
    }
}
