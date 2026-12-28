package variant.probe5;

import greenfoot.Actor;

/** A real Greenfoot Actor; its act() method reports its actual Greenfoot coordinates. */
public final class GreenfootBridgeActor extends Actor {
    private int frame;

    @Override
    public void act() {
        move(1);
        frame++;
        BrowserRenderer.renderActor(getX(), getY(), frame);
        GreenfootBridgeLauncher.actorActed();
    }
}
