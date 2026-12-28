package greenfootweb;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Set;
import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.FileObject;
import javax.tools.ForwardingJavaFileManager;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileManager;
import javax.tools.JavaFileObject;
import javax.tools.SimpleJavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.StandardLocation;
import javax.tools.ToolProvider;

/** Compiles all sources of a project with the javac that ships with the Java runtime. */
final class Compiler {
    private final JavaCompiler javac = ToolProvider.getSystemJavaCompiler();
    private final StandardJavaFileManager system =
        javac.getStandardFileManager(null, null, StandardCharsets.UTF_8);
    private final List<String> options;

    Compiler(String classPath) {
        options = Arrays.asList("-cp", classPath, "-g", "-parameters", "-proc:none", "-Xlint:none", "-nowarn");
    }

    /** Fills {@code project.classes}; returns whether there were no errors. */
    boolean compile(Project project, Json diagnostics) {
        List<JavaFileObject> units = new ArrayList<>();
        for (Map.Entry<String, String> source : project.sources().entrySet()) {
            units.add(new Source(source.getKey(), source.getValue()));
        }
        if (units.isEmpty()) return true;
        DiagnosticCollector<JavaFileObject> found = new DiagnosticCollector<>();
        boolean ok = javac.getTask(null, new Memory(system, project), found, options, null, units).call();
        for (Diagnostic<? extends JavaFileObject> d : found.getDiagnostics()) {
            boolean error = d.getKind() == Diagnostic.Kind.ERROR;
            if (!error && d.getSource() == null) continue;
            long length = Math.max(1, d.getEndPosition() - d.getPosition());
            diagnostics.add(Json.object()
                .put("severity", error ? "error" : "warning")
                .put("file", d.getSource() instanceof Source ? ((Source) d.getSource()).path : null)
                .put("line", d.getLineNumber())
                .put("column", d.getColumnNumber())
                .put("length", length)
                .put("code", d.getCode())
                .put("message", d.getMessage(null)));
        }
        return ok;
    }

    private static final class Source extends SimpleJavaFileObject {
        final String path;
        private final String text;

        Source(String path, String text) {
            super(URI.create("string:///" + path.replaceAll("[^A-Za-z0-9_$./-]", "_")), Kind.SOURCE);
            this.path = path;
            this.text = text;
        }

        @Override public CharSequence getCharContent(boolean ignoreEncodingErrors) { return text; }

        @Override public boolean isNameCompatible(String simpleName, Kind kind) {
            // The URI cannot carry umlauts reliably, so compare against the real path.
            String file = path.substring(path.lastIndexOf('/') + 1);
            return kind == Kind.SOURCE && file.equals(simpleName + ".java");
        }
    }

    private static final class Output extends SimpleJavaFileObject {
        final String name;
        private final Project project;

        Output(String name, Project project) {
            super(URI.create("mem:///" + Integer.toHexString(name.hashCode()) + ".class"), Kind.CLASS);
            this.name = name;
            this.project = project;
        }

        @Override public InputStream openInputStream() { return new ByteArrayInputStream(project.classes.get(name)); }

        @Override public OutputStream openOutputStream() {
            return new ByteArrayOutputStream() {
                @Override public void close() { project.classes.put(name, toByteArray()); }
            };
        }
    }

    private static final class Memory extends ForwardingJavaFileManager<StandardJavaFileManager> {
        private final Project project;

        Memory(StandardJavaFileManager system, Project project) {
            super(system);
            this.project = project;
        }

        @Override public JavaFileObject getJavaFileForOutput(JavaFileManager.Location location, String className,
                JavaFileObject.Kind kind, FileObject sibling) {
            return new Output(className, project);
        }

        @Override public Iterable<JavaFileObject> list(JavaFileManager.Location location, String packageName,
                Set<JavaFileObject.Kind> kinds, boolean recurse) throws IOException {
            Iterable<JavaFileObject> standard = super.list(location, packageName, kinds, recurse);
            if (location != StandardLocation.CLASS_PATH || !kinds.contains(JavaFileObject.Kind.CLASS)) return standard;
            List<JavaFileObject> all = new ArrayList<>();
            for (String name : project.classes.keySet()) {
                int dot = name.lastIndexOf('.');
                if ((dot < 0 ? "" : name.substring(0, dot)).equals(packageName)) all.add(new Output(name, project));
            }
            for (JavaFileObject file : standard) all.add(file);
            return all;
        }

        @Override public String inferBinaryName(JavaFileManager.Location location, JavaFileObject file) {
            return file instanceof Output ? ((Output) file).name : super.inferBinaryName(location, file);
        }

        @Override public boolean isSameFile(FileObject a, FileObject b) {
            return a instanceof SimpleJavaFileObject || b instanceof SimpleJavaFileObject
                ? a == b : super.isSameFile(a, b);
        }

        @Override public void close() { /* the standard manager is reused */ }
    }
}
