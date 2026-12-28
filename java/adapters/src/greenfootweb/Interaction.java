package greenfootweb;

import greenfoot.Actor;
import greenfoot.ActorVisitor;
import greenfoot.World;
import greenfoot.WorldVisitor;
import java.lang.reflect.Constructor;
import java.lang.reflect.Executable;
import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Everything done with the mouse in Greenfoot: placing, dragging, inspecting and calling methods. */
final class Interaction {
    private static final Map<Integer, Object> objects = new HashMap<>();
    private static int nextId;

    /** Statements that recreate the interactive changes, for "save the world". */
    private static final class Step {
        final Object target;
        String code;
        final boolean call;

        Step(Object target, String code, boolean call) {
            this.target = target;
            this.code = code;
            this.call = call;
        }
    }

    private static final List<Step> steps = new ArrayList<>();
    private static final Map<Object, String> names = new java.util.IdentityHashMap<>();
    private static int unsaved;

    private static Actor dragged;
    private static int dragStartX, dragStartY, dragOffsetX, dragOffsetY;

    private Interaction() { }

    static void clear() {
        objects.clear();
        steps.clear();
        names.clear();
        unsaved = 0;
        dragged = null;
    }

    // ---- Describing classes and objects ----

    static Json describe(Class<?> type) {
        String kind = World.class.isAssignableFrom(type) ? "world" : Actor.class.isAssignableFrom(type) ? "actor" : "other";
        Json constructors = Json.array();
        if (!Modifier.isAbstract(type.getModifiers()) && !type.isInterface()) {
            for (Constructor<?> c : constructors(type)) constructors.add(signature(c));
        }
        return Json.object().put("name", type.getName()).put("kind", kind)
            .put("parent", type.getSuperclass() == null ? "" : type.getSuperclass().getName())
            .put("instantiable", !Modifier.isAbstract(type.getModifiers()) && !type.isInterface() && !type.isEnum())
            .put("constructors", constructors);
    }

    private static List<Constructor<?>> constructors(Class<?> type) {
        List<Constructor<?>> list = new ArrayList<>();
        for (Constructor<?> c : type.getDeclaredConstructors()) {
            if (!Modifier.isPrivate(c.getModifiers()) && !c.isSynthetic()) list.add(c);
        }
        list.sort((a, b) -> a.getParameterCount() - b.getParameterCount());
        return list;
    }

    private static Json signature(Executable e) {
        Json params = Json.array();
        Class<?>[] types = e.getParameterTypes();
        for (int i = 0; i < types.length; i++) {
            params.add(Json.object().put("type", types[i].getSimpleName()).put("name", Project.parameterName(e, i))
                .put("supported", supported(types[i])));
        }
        return params;
    }

    private static boolean own(Class<?> type) { return type.getClassLoader() instanceof Project.Loader; }

    /** Methods of project classes first, then those of Actor or World; overridden ones only once. */
    private static List<Method> methods(Class<?> type) {
        List<Method> list = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Class<?> c = type; c != null && c != Object.class; c = c.getSuperclass()) {
            List<Method> declared = new ArrayList<>();
            for (Method m : c.getDeclaredMethods()) {
                int mod = m.getModifiers();
                boolean visible = Modifier.isPublic(mod) || own(c) && !Modifier.isPrivate(mod) && !Modifier.isProtected(mod);
                if (visible && !m.isSynthetic()) declared.add(m);
            }
            declared.sort((a, b) -> a.getName().compareTo(b.getName()));
            for (Method m : declared) {
                StringBuilder key = new StringBuilder(m.getName());
                for (Class<?> p : m.getParameterTypes()) key.append(',').append(p.getName());
                if (seen.add(key.toString())) list.add(m);
            }
        }
        return list;
    }

    private static Json describe(Object target) {
        int id = ++nextId;
        objects.put(id, target);
        Json methods = Json.array();
        int index = 0;
        for (Method m : methods(target.getClass())) {
            methods.add(Json.object().put("index", index++).put("name", m.getName())
                .put("from", m.getDeclaringClass().getSimpleName()).put("own", own(m.getDeclaringClass()))
                .put("returns", m.getReturnType().getSimpleName()).put("params", signature(m)));
        }
        return Json.object().put("id", id).put("class", target.getClass().getName())
            .put("actor", target instanceof Actor).put("methods", methods);
    }

    /** Lists the actors under the pointer (topmost first) and the world itself. */
    static void menu(int x, int y) {
        World world = Engine.world();
        if (world == null) return;
        Json items = Json.array();
        for (Actor actor : actorsAt(world, x, y)) items.add(describe(actor));
        items.add(describe(world));
        Json.event("menu").put("x", x).put("y", y).put("items", items).send();
    }

    private static List<Actor> actorsAt(World world, int x, int y) {
        Collection<Actor> found = WorldVisitor.getObjectsAtPixel(world, x, y);
        List<Actor> actors = new ArrayList<>(found);
        actors.sort((a, b) -> ActorVisitor.getLastPaintSeqNum(b) - ActorVisitor.getLastPaintSeqNum(a));
        return actors;
    }

    static void inspect(int id) throws IllegalAccessException {
        Object target = objects.get(id);
        if (target == null) return;
        Json fields = Json.array();
        for (Class<?> c = target.getClass(); c != null && own(c); c = c.getSuperclass()) {
            for (Field f : c.getDeclaredFields()) {
                if (f.isSynthetic()) continue;
                f.setAccessible(true);
                fields.add(Json.object().put("name", f.getName()).put("type", f.getType().getSimpleName())
                    .put("value", show(f.get(target))));
            }
        }
        Json event = Json.event("inspect").put("class", target.getClass().getName()).put("fields", fields);
        if (target instanceof Actor && ((Actor) target).getWorld() != null) {
            Actor actor = (Actor) target;
            event.put("x", actor.getX()).put("y", actor.getY()).put("rotation", actor.getRotation());
        }
        event.send();
    }

    // ---- Placing, moving, removing ----

    static void place(String className, int constructor, int x, int y, String[] texts) throws Exception {
        World world = Engine.world();
        if (world == null) return;
        Constructor<?> c = constructors(Engine.project().loader.loadClass(className)).get(constructor);
        Object[] args = parse(c, texts);
        c.setAccessible(true);
        Actor actor = (Actor) c.newInstance(args);
        int cellX = clamp(WorldVisitor.toCellFloor(world, x), world.getWidth());
        int cellY = clamp(WorldVisitor.toCellFloor(world, y), world.getHeight());
        world.addObject(actor, cellX, cellY);
        String type = c.getDeclaringClass().getSimpleName();
        // The page turns this marker into a variable name that is free in the source.
        String name = "\u0002" + type + ":" + (names.size() + 1) + "\u0002";
        names.put(actor, name);
        steps.add(new Step(actor, type + " " + name + " = new " + type + "(" + source(c, texts) + ");", true));
        steps.add(new Step(actor, "addObject(" + name + ", " + cellX + ", " + cellY + ");", false));
        changed();
    }

    private static int clamp(int value, int size) { return Math.max(0, Math.min(size - 1, value)); }

    static void remove(int id) {
        Object target = objects.get(id);
        if (!(target instanceof Actor) || Engine.world() == null) return;
        Engine.world().removeObject((Actor) target);
        if (names.remove(target) == null) unsaved++;
        steps.removeIf(step -> step.target == target);
        changed();
    }

    static void dragStart(int x, int y) {
        dragged = null;
        World world = Engine.world();
        if (world == null) return;
        List<Actor> actors = actorsAt(world, x, y);
        if (actors.isEmpty()) return;
        dragged = actors.get(0);
        int cell = world.getCellSize();
        dragStartX = dragged.getX();
        dragStartY = dragged.getY();
        dragOffsetX = dragStartX * cell + cell / 2 - x;
        dragOffsetY = dragStartY * cell + cell / 2 - y;
    }

    static void dragMove(int x, int y) {
        World world = Engine.world();
        if (dragged == null || dragged.getWorld() != world || world == null) return;
        int px = x + dragOffsetX, py = y + dragOffsetY;
        int cellX = WorldVisitor.toCellFloor(world, px), cellY = WorldVisitor.toCellFloor(world, py);
        if (cellX < 0 || cellY < 0 || cellX >= world.getWidth() || cellY >= world.getHeight()) return;
        ActorVisitor.setLocationInPixels(dragged, px, py);
    }

    static void dragEnd() {
        Actor actor = dragged;
        dragged = null;
        if (actor == null || actor.getWorld() == null) return;
        int x = actor.getX(), y = actor.getY();
        if (x == dragStartX && y == dragStartY) return;
        // Go through setLocation() once, as Greenfoot does, so overriding it takes effect.
        int cell = actor.getWorld().getCellSize();
        ActorVisitor.setLocationInPixels(actor, dragStartX * cell + cell / 2, dragStartY * cell + cell / 2);
        actor.setLocation(x, y);
        String name = names.get(actor);
        if (name == null) {
            unsaved++;
        } else {
            Step last = null;
            for (Step step : steps) if (step.target == actor) last = step;
            if (last != null && !last.call) {
                boolean added = last.code.startsWith("addObject(");
                last.code = added ? "addObject(" + name + ", " + x + ", " + y + ");"
                    : name + ".setLocation(" + x + ", " + y + ");";
            } else {
                steps.add(new Step(actor, name + ".setLocation(" + x + ", " + y + ");", false));
            }
        }
        changed();
    }

    // ---- Calling methods ----

    static void call(int id, int index, String[] texts) throws Exception {
        Object target = objects.get(id);
        if (target == null) return;
        Method method = methods(target.getClass()).get(index);
        Object[] args = parse(method, texts);
        method.setAccessible(true);
        String text = method.getName() + "(" + source(method, texts) + ")";
        Object result = method.invoke(target, args);
        boolean isVoid = method.getReturnType() == void.class;
        if (isVoid) {
            String name = names.get(target);
            if (target instanceof World) steps.add(new Step(target, text + ";", true));
            else if (name != null) steps.add(new Step(target, name + "." + text + ";", true));
            else unsaved++;
            changed();
        }
        Json.event("result").put("call", text).put("void", isVoid)
            .put("returns", method.getReturnType().getSimpleName()).put("value", isVoid ? null : show(result)).send();
    }

    private static String show(Object value) {
        if (value instanceof String) return "\"" + value + "\"";
        if (value instanceof Character) return "'" + value + "'";
        return String.valueOf(value);
    }

    private static boolean supported(Class<?> type) {
        return type.isPrimitive() || type == String.class || type == Class.class;
    }

    private static Object[] parse(Executable target, String[] texts) {
        Class<?>[] types = target.getParameterTypes();
        if (texts.length != types.length) throw new IllegalArgumentException("Falsche Anzahl an Parametern");
        Object[] args = new Object[types.length];
        for (int i = 0; i < types.length; i++) args[i] = parse(types[i], texts[i].trim());
        return args;
    }

    private static Object parse(Class<?> type, String text) {
        try {
            if (type == int.class) return Integer.decode(text);
            if (type == double.class) return Double.valueOf(text);
            if (type == boolean.class) {
                if (text.equals("true") || text.equals("false")) return Boolean.valueOf(text);
                throw new IllegalArgumentException();
            }
            if (type == long.class) return Long.decode(text);
            if (type == float.class) return Float.valueOf(text);
            if (type == short.class) return Short.decode(text);
            if (type == byte.class) return Byte.decode(text);
            if (type == char.class) {
                String c = unquote(text, '\'');
                if (c.length() != 1) throw new IllegalArgumentException();
                return c.charAt(0);
            }
            // Interned like a literal: school code often compares strings with ==.
            if (type == String.class) return text.equals("null") ? null : unquote(text, '"').intern();
            if (type == Class.class) {
                String name = text.endsWith(".class") ? text.substring(0, text.length() - 6) : text;
                return Engine.project().loader.loadClass(name);
            }
        } catch (IllegalArgumentException | ClassNotFoundException e) {
            throw new BadArgument("„" + text + "“ ist kein gültiger Wert für " + type.getSimpleName() + ".");
        }
        if (text.equals("null")) return null;
        throw new BadArgument("Parameter vom Typ " + type.getSimpleName() + " können hier nicht eingegeben werden.");
    }

    static final class BadArgument extends RuntimeException {
        private static final long serialVersionUID = 1L;

        BadArgument(String message) { super(message); }
    }

    private static String unquote(String text, char quote) {
        int n = text.length();
        return n >= 2 && text.charAt(0) == quote && text.charAt(n - 1) == quote ? text.substring(1, n - 1) : text;
    }

    /** The arguments as Java source. */
    private static String source(Executable target, String[] texts) {
        List<String> parts = new ArrayList<>();
        for (int i = 0; i < texts.length; i++) {
            Class<?> type = target.getParameterTypes()[i];
            String text = texts[i].trim();
            if (type == String.class && !text.equals("null")) {
                text = '"' + unquote(text, '"').replace("\\", "\\\\").replace("\"", "\\\"") + '"';
            } else if (type == char.class) {
                text = "'" + unquote(text, '\'') + "'";
            } else if (type == Class.class && !text.endsWith(".class")) {
                text += ".class";
            }
            parts.add(text);
        }
        return String.join(", ", parts);
    }

    // ---- Save the world ----

    private static void changed() {
        Json.event("worldChanged").put("steps", steps.size()).send();
    }

    static void saveWorld() {
        World world = Engine.world();
        if (world == null) return;
        Json lines = Json.array();
        for (Step step : steps) lines.add(step.code);
        Json.event("worldCode").put("class", world.getClass().getName()).put("lines", lines)
            .put("unsaved", unsaved).send();
    }

    static List<Class<?>> projectClasses(Project project) throws ClassNotFoundException {
        List<Class<?>> list = new ArrayList<>();
        for (String name : project.classes.keySet()) {
            if (name.indexOf('$') < 0) list.add(project.loader.loadClass(name));
        }
        return Collections.unmodifiableList(list);
    }
}
