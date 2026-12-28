package variant.probe5;

import greenfoot.Actor;

/** Real Greenfoot Actor driven by the original Greenfoot Simulation thread. */
public final class GreenfootBridgeActor extends Actor {
    private int frame;
    @Override public void act() {
        if (getX() >= 19) setLocation(0, getY());
        else move(1);
        frame++;
        BrowserRenderer.renderActor(getX(), getY(), frame);
    }
}
