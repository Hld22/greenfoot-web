package variant.probe5;

import greenfoot.World;

/** A real Greenfoot World containing the bridge actor. */
public final class GreenfootBridgeWorld extends World {
    public GreenfootBridgeWorld() {
        super(20, 15, 32);
        addObject(new GreenfootBridgeActor(), 5, 5);
    }
}
