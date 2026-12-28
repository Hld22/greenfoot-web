import greenfoot.*;

/**
 * Ein Garten mit Blättern und Steinen.
 */
public class Garten extends World
{
    private int gefressen = 0;

    public Garten()
    {
        super(12, 8, 50);
        setBackground("rasen.png");
        setPaintOrder(Kaefer.class, Stein.class, Blatt.class);
        prepare();
        zeigePunkte();
    }

    /**
     * Zählt ein gefressenes Blatt.
     */
    public void blattGefressen()
    {
        gefressen = gefressen + 1;
        zeigePunkte();
    }

    private void zeigePunkte()
    {
        showText("Blätter: " + gefressen, 1, 0);
    }

    /**
     * Bereitet die Welt für den Programmstart vor: erzeugt die Anfangsobjekte
     * und fügt sie der Welt hinzu.
     */
    private void prepare()
    {
        addObject(new Kaefer(), 2, 4);
        addObject(new Stein(), 6, 3);
        addObject(new Stein(), 6, 4);
        addObject(new Stein(), 9, 1);
        addObject(new Blatt(), 4, 4);
        addObject(new Blatt(), 8, 6);
        addObject(new Blatt(), 10, 2);
        addObject(new Blatt(), 3, 1);
    }
}
