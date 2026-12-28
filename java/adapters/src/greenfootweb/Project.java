package greenfootweb;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.lang.reflect.Constructor;
import java.lang.reflect.Executable;
import java.lang.reflect.Method;
import java.net.MalformedURLException;
import java.net.URL;
import java.net.URLConnection;
import java.net.URLStreamHandler;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.TreeMap;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import org.objectweb.asm.Type;

/** One loaded scenario: its files, compiled classes and class loader, all in memory. */
final class Project {
    final Map<String, byte[]> files = new LinkedHashMap<>();
    /** Class files by binary name, as produced by the compiler or shipped without source. */
    final Map<String, byte[]> classes = new TreeMap<>();
    final Properties properties = new Properties();
    /** See {@link GuardTransformer#transform}. */
    private final Map<String, List<String>> parameterNames = new HashMap<>();
    Loader loader;

    static Project read(String zipPath) throws IOException {
        Project project = new Project();
        try (ZipInputStream zip = new ZipInputStream(new FileInputStream(zipPath))) {
            for (ZipEntry entry; (entry = zip.getNextEntry()) != null; ) {
                if (!entry.isDirectory()) project.files.put(entry.getName(), readAll(zip));
            }
        }
        byte[] settings = project.files.get("project.greenfoot");
        if (settings != null) project.properties.load(new ByteArrayInputStream(settings));
        for (Map.Entry<String, byte[]> file : project.files.entrySet()) {
            String path = file.getKey();
            if (!path.endsWith(".class")) continue;
            String name = path.substring(0, path.length() - 6);
            int inner = name.indexOf('$');
            String outer = inner < 0 ? name : name.substring(0, inner);
            // A class file next to its source is a leftover from an earlier build.
            if (!project.files.containsKey(outer + ".java")) {
                project.classes.put(name.replace('/', '.'), file.getValue());
            }
        }
        return project;
    }

    private static byte[] readAll(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] chunk = new byte[16384];
        for (int n; (n = in.read(chunk)) > 0; ) out.write(chunk, 0, n);
        return out.toByteArray();
    }

    void link() {
        Guard.forgetClasses();
        loader = new Loader(this);
    }

    /** Name of a parameter, or an empty string for methods that are not part of the project. */
    static String parameterName(Executable e, int index) {
        ClassLoader owner = e.getDeclaringClass().getClassLoader();
        if (!(owner instanceof Loader)) return "";
        String signature = e instanceof Method ? e.getName() + Type.getMethodDescriptor((Method) e)
            : "<init>" + Type.getConstructorDescriptor((Constructor<?>) e);
        List<String> names = ((Loader) owner).project.parameterNames.get(e.getDeclaringClass().getName() + "." + signature);
        return names != null && index < names.size() ? names.get(index) : "";
    }

    URL resource(String path) {
        String clean = path.replace('\\', '/');
        while (clean.startsWith("./")) clean = clean.substring(2);
        byte[] data = files.get(clean);
        if (data == null) return null;
        try {
            return new URL("greenfoot-project", "", -1, "/" + clean, new Memory(data));
        } catch (MalformedURLException e) {
            return null;
        }
    }

    static final class Loader extends ClassLoader {
        private final Project project;

        Loader(Project project) {
            super(Loader.class.getClassLoader());
            this.project = project;
        }

        /** Project classes win over the runtime, so a scenario may use any class name. */
        @Override protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
            Class<?> loaded = findLoadedClass(name);
            if (loaded != null) return loaded;
            return project.classes.containsKey(name) ? findClass(name) : super.loadClass(name, resolve);
        }

        @Override protected Class<?> findClass(String name) throws ClassNotFoundException {
            byte[] data = project.classes.get(name);
            if (data == null) throw new ClassNotFoundException(name);
            byte[] guarded = GuardTransformer.transform(data, Guard.classNumber(name), project.parameterNames);
            return defineClass(name, guarded, 0, guarded.length);
        }

        @Override protected URL findResource(String name) { return project.resource(name); }
    }

    private static final class Memory extends URLStreamHandler {
        private final byte[] data;

        Memory(byte[] data) { this.data = data; }

        @Override protected URLConnection openConnection(URL url) {
            return new URLConnection(url) {
                @Override public void connect() { connected = true; }
                @Override public int getContentLength() { return data.length; }
                @Override public long getContentLengthLong() { return data.length; }
                @Override public InputStream getInputStream() { return new ByteArrayInputStream(data); }
            };
        }
    }

    Map<String, String> sources() {
        Map<String, String> sources = new HashMap<>();
        for (Map.Entry<String, byte[]> file : files.entrySet()) {
            if (file.getKey().endsWith(".java")) {
                // The page always hands over UTF-8, whatever the project's own charset is.
                sources.put(file.getKey(), new String(file.getValue(), java.nio.charset.StandardCharsets.UTF_8));
            }
        }
        return sources;
    }
}
