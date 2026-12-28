/*
 * Greenfoot Web bootstrap for the Planet standalone scenario.
 *
 * Greenfoot is distributed under GPL-2.0 with the Classpath Exception.
 * This small launcher initializes the standalone platform services before
 * delegating to the scenario's existing WebLauncher.
 */
import greenfoot.platforms.standalone.GreenfootUtilDelegateStandAlone;
import greenfoot.util.GreenfootUtil;

public final class PlanetBrowserBootstrap {
    private PlanetBrowserBootstrap() {
    }

    public static void main(String[] args) throws Exception {
        GreenfootUtil.initialise(new GreenfootUtilDelegateStandAlone());
        System.out.println("[Planet] Greenfoot standalone services initialized");
        WebLauncher.main(args);
    }
}
