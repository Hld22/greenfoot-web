package greenfoot.util;
import greenfoot.GreenfootImage;
import java.net.URL;
import java.io.File;
import java.io.FileNotFoundException;
import java.util.concurrent.ConcurrentHashMap;
public final class GreenfootUtil {
  private static final ConcurrentHashMap<String, GreenfootImage> cache = new ConcurrentHashMap<>();
  public static String getGreenfootLogoPath() { return "greenfoot.png"; }
  public static GreenfootImage getCachedImage(String name) { return cache.get(name); }
  public static boolean addCachedImage(String name, GreenfootImage image) { if (image == null) cache.remove(name); else cache.put(name,image); return true; }
  public static URL getURL(String name, String dir) throws FileNotFoundException { URL u = GreenfootUtil.class.getClassLoader().getResource(dir + "/" + name); if (u == null) throw new FileNotFoundException(name); return u; }
}
