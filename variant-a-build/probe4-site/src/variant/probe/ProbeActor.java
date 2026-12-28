package variant.probe;

import greenfoot.Actor;

/** Actor used to verify that the original Greenfoot Simulation invokes act(). */
public class ProbeActor extends Actor {
    @Override
    public void act() {
        move(1);
        SimulationProbeLauncher.actCount++;
        SimulationProbeLauncher.ACTED.countDown();
    }
}
