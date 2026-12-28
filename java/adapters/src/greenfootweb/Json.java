package greenfootweb;

/** Minimal JSON writer; the runtime only ever produces JSON, it never parses it. */
final class Json {
    private final StringBuilder out = new StringBuilder();
    private boolean first = true;
    private final char close;

    private Json(char open, char close) {
        out.append(open);
        this.close = close;
    }

    static Json object() { return new Json('{', '}'); }
    static Json array() { return new Json('[', ']'); }
    static Json event(String type) { return object().put("type", type); }

    private void comma() {
        if (!first) out.append(',');
        first = false;
    }

    private Json raw(String key, String value) {
        comma();
        out.append(quote(key)).append(':').append(value);
        return this;
    }

    Json put(String key, String value) { return raw(key, value == null ? "null" : quote(value)); }
    Json put(String key, long value) { return raw(key, Long.toString(value)); }
    Json put(String key, boolean value) { return raw(key, Boolean.toString(value)); }
    Json put(String key, Json value) { return raw(key, value.toString()); }

    Json add(String value) {
        comma();
        out.append(quote(value));
        return this;
    }

    Json add(Json value) {
        comma();
        out.append(value);
        return this;
    }

    void send() { Bridge.event(toString()); }

    @Override public String toString() { return out.toString() + close; }

    static String quote(String s) {
        StringBuilder b = new StringBuilder(s.length() + 2).append('"');
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 0x20 || c == 0x2028 || c == 0x2029) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }
}
