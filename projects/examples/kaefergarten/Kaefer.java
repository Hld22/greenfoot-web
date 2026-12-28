import greenfoot.*;

/**
 * Ein Käfer, der Blätter frisst und um Steine herumlaufen muss.
 */
public class Kaefer extends Actor
{
    /**
     * Wird bei jedem Schritt der Simulation einmal ausgeführt.
     */
    public void act()
    {
        if (Greenfoot.isKeyDown("right")) laufe(0);
        if (Greenfoot.isKeyDown("down")) laufe(90);
        if (Greenfoot.isKeyDown("left")) laufe(180);
        if (Greenfoot.isKeyDown("up")) laufe(270);
    }

    private void laufe(int richtung)
    {
        setRotation(richtung);
        vor();
        friss();
    }

    /**
     * Geht einen Schritt vor, wenn kein Stein im Weg liegt.
     */
    public void vor()
    {
        if (!steinVorne())
        {
            move(1);
            Greenfoot.delay(1);
        }
    }

    public void dreheRechts()
    {
        turn(90);
    }

    public void dreheLinks()
    {
        turn(-90);
    }

    /**
     * Prüft, ob direkt vor dem Käfer ein Stein liegt.
     */
    public boolean steinVorne()
    {
        int dx = 0;
        int dy = 0;
        if (getRotation() == 0) dx = 1;
        if (getRotation() == 90) dy = 1;
        if (getRotation() == 180) dx = -1;
        if (getRotation() == 270) dy = -1;
        return getOneObjectAtOffset(dx, dy, Stein.class) != null;
    }

    public boolean blattVorhanden()
    {
        return isTouching(Blatt.class);
    }

    /**
     * Frisst das Blatt auf diesem Feld, falls eins da ist.
     */
    public void friss()
    {
        if (blattVorhanden())
        {
            removeTouching(Blatt.class);
            Greenfoot.playSound("knusper.wav");
            ((Garten) getWorld()).blattGefressen();
        }
    }
}
