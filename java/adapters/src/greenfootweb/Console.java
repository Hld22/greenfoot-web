package greenfootweb;

import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Forwards System.out and System.err to the page in batches. */
final class Console extends OutputStream {
    private static final int LIMIT = 100_000;
    private final boolean error;
    private final ByteArrayOutputStream buffer = new ByteArrayOutputStream();
    private boolean dropped;

    private Console(boolean error) { this.error = error; }

    static void install() throws Exception {
        Console out = new Console(false);
        Console err = new Console(true);
        System.setOut(new PrintStream(out, true, "UTF-8"));
        System.setErr(new ErrorStream(err));
        Thread flusher = new Thread(() -> {
            while (true) {
                try {
                    Thread.sleep(60L);
                } catch (InterruptedException e) {
                    return;
                }
                out.send();
                err.send();
            }
        }, "ConsoleFlusher");
        flusher.setDaemon(true);
        flusher.start();
    }

    @Override public void write(int b) { write(new byte[] {(byte) b}, 0, 1); }

    @Override public synchronized void write(byte[] b, int off, int len) {
        if (buffer.size() + len > LIMIT) dropped = true;
        else buffer.write(b, off, len);
    }

    private void send() {
        String text;
        synchronized (this) {
            if (buffer.size() == 0) return;
            text = new String(buffer.toByteArray(), StandardCharsets.UTF_8);
            if (dropped) text += "\n… (zu viel Ausgabe, Rest verworfen)\n";
            buffer.reset();
            dropped = false;
        }
        Json.event("output").put("error", error).put("text", text).send();
    }

    /** Makes stack traces readable: line number of the topmost project frame, no endless repetitions. */
    private static final class ErrorStream extends PrintStream {
        private static final Pattern FRAME = Pattern.compile("(\\s*at (.+)\\.[^.(]+\\()Unknown Source(\\).*)");
        private boolean located;
        private String previous = "";
        private int repeated;

        ErrorStream(OutputStream out) throws java.io.UnsupportedEncodingException { super(out, true, "UTF-8"); }

        @Override public void println(Object value) {
            // Very large methods can still fill the stack; CheerpJ calls that an arithmetic error.
            boolean overflow = value instanceof ArithmeticException && ((Throwable) value).getStackTrace().length > 500;
            println(overflow ? "java.lang.StackOverflowError: Eine Methode ruft sich endlos selbst auf." : String.valueOf(value));
            // In Safari the project's calls are missing after a division by zero, but the guard knows the line.
            if (value instanceof ArithmeticException && Arrays.stream(((Throwable) value).getStackTrace()).noneMatch(f -> Guard.knows(f.getClassName()))) {
                println("\tat " + Guard.currentClass() + "(" + Guard.currentPosition() + ")");
            }
        }

        @Override public synchronized void println(String value) {
            String line = String.valueOf(value);
            if (line.equals(previous) && line.startsWith("\tat ")) {
                repeated++;
                return;
            }
            if (repeated > 0) super.println("\t… " + repeated + " weitere gleiche Aufrufe");
            repeated = 0;
            previous = line;
            super.println(locate(line));
        }

        private String locate(String text) {
            Matcher frame = FRAME.matcher(text);
            if (!frame.matches()) {
                located = false;
                return text;
            }
            if (located || !frame.group(2).equals(Guard.currentClass())) return text;
            located = true;
            return frame.group(1) + Guard.currentPosition() + frame.group(3);
        }
    }
}
