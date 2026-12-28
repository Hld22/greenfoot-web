package variant.probe5;

/** Counts the act invocation while delegating movement to the original Actor API. */
public final class BridgeProbeActor extends GreenfootBridgeActor {
    @Override
    public void act() {
        super.act();
        GreenfootBridgeLauncher.actorActed();
    }
}
