package greenfootweb;

import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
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

    /** Gives the topmost project frame of a stack trace its line number back. */
    private static final class ErrorStream extends PrintStream {
        private static final Pattern FRAME = Pattern.compile("(\\s*at (.+)\\.[^.(]+\\()Unknown Source(\\).*)");
        private boolean located;

        ErrorStream(OutputStream out) throws java.io.UnsupportedEncodingException { super(out, true, "UTF-8"); }

        @Override public void println(Object value) { super.println((Object) locate(String.valueOf(value))); }
        @Override public void println(String value) { super.println(locate(String.valueOf(value))); }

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
