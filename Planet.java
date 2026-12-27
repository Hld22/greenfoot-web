import greenfoot.*; // (World, Actor, GreenfootImage, Greenfoot and MouseInfo)

/**
 * Die einzigen aktiven Akteure in der Roboterwelt sind die Roboter.
 * Die Welt besteht aus 14 * 10 Feldern.
 */

public class Planet extends World
{
    private static int zellenGroesse = 50;

    /**
     * Erschaffe eine Welt mit 15 * 12 Zellen.
     */
    public Planet()
    {
        super(16, 12, zellenGroesse);
        setBackground("images/boden.png");
        setPaintOrder(String.class, Rover.class, Marke.class, Gestein.class, Huegel.class);
        Greenfoot.setSpeed(20); 
        prepare();
    }

    
    /**
     * Bereite die Welt für den Programmstart vor.
     * Das heißt: Erzeuge die Anfangs-Objekte und füge sie der Welt hinzu.
     */
    private void prepare()
    {

        Rover rover = new Rover();
        addObject(rover,6,3);
        Huegel huegel = new Huegel();
        addObject(huegel,6,4);
        Huegel huegel2 = new Huegel();
        addObject(huegel2,7,4);
        huegel2.setLocation(7,4);
        Huegel huegel3 = new Huegel();
        addObject(huegel3,7,4);
        Huegel huegel4 = new Huegel();
        addObject(huegel4,8,5);
        Huegel huegel5 = new Huegel();
        addObject(huegel5,7,5);
        Huegel huegel6 = new Huegel();
        addObject(huegel6,7,6);
        Huegel huegel7 = new Huegel();
        addObject(huegel7,6,6);
        Huegel huegel8 = new Huegel();
        addObject(huegel8,6,5);
        Huegel huegel9 = new Huegel();
        addObject(huegel9,8,6);
        Huegel huegel10 = new Huegel();
        addObject(huegel10,8,7);
        Huegel huegel11 = new Huegel();
        addObject(huegel11,7,7);
        Huegel huegel12 = new Huegel();
        addObject(huegel12,6,7);
        Huegel huegel13 = new Huegel();
        addObject(huegel13,5,7);
        Huegel huegel14 = new Huegel();
        addObject(huegel14,9,7);
        Huegel huegel15 = new Huegel();
        addObject(huegel15,9,5);
        Huegel huegel16 = new Huegel();
        addObject(huegel16,8,4);
        removeObject(huegel13);
      
        addObject(huegel13,9,6);
        Huegel huegel17 = new Huegel();
        addObject(huegel17,10,5);
        removeObject(huegel12);
        removeObject(huegel11);
        removeObject(huegel14);
        removeObject(huegel10);
    }
}