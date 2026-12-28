package greenfootweb;

import greenfoot.World;
import greenfoot.gui.input.KeyboardManager;
import greenfoot.gui.input.mouse.MousePollingManager;
import greenfoot.sound.SoundFactory;
import java.lang.reflect.Modifier;
import java.util.Arrays;
import javafx.scene.input.KeyCode;
import javafx.scene.input.MouseButton;

/** Entry point: boots Greenfoot, then serves commands from the page until the page goes away. */
public final class Main {
    private static Compiler compiler;

    private Main() { }

    public static void main(String[] args) throws Exception {
        Console.install();
        Engine.start();
        compiler = new Compiler(args[0]);
        Json.event("booted").send();
        while (true) {
            String command = Bridge.nextCommand();
            if (command == null) continue;
            try {
                handle(command.split("\u0001", -1));
            } catch (Throwable t) {
                t.printStackTrace();
                Json.event("error").put("message", "Interner Fehler: " + t).send();
            }
        }
    }

    private static int num(String text) { return (int) Math.round(Double.parseDouble(text)); }

    private static String[] rest(String[] a, int from) { return Arrays.copyOfRange(a, from, a.length); }

    private interface Action { void run() throws Exception; }

    private static void interact(Action action) {
        Engine.submit(() -> {
            try {
                action.run();
            } catch (Interaction.BadArgument e) {
                Json.event("callError").put("message", e.getMessage()).send();
            } catch (RuntimeException e) {
                throw e;
            } catch (java.lang.reflect.InvocationTargetException e) {
                if (e.getCause() instanceof greenfoot.core.ActInterruptedException) return;
                Engine.report(e);
            } catch (Exception e) {
                Engine.report(e);
            }
        });
    }

    private static void handle(String[] a) throws Exception {
        MousePollingManager mouse = Engine.handler().getMouseManager();
        switch (a[0]) {
            case "load": load(a[1], a[2], num(a[3])); break;
            case "run": Engine.run(); break;
            case "pause": Engine.pause(); break;
            case "act": Engine.act(); break;
            case "reset": Engine.reset(); break;
            case "speed": Engine.setSpeed(num(a[1])); break;
            case "key": key(a[1].equals("down"), a[2], a[3]); break;
            case "blur": Engine.handler().getKeyboardManager().focusLost(); break;
            case "mouseDown": mouse.mousePressed(num(a[1]), num(a[2]), button(a[3])); break;
            case "mouseUp": mouse.mouseReleased(num(a[1]), num(a[2]), button(a[3])); break;
            case "mouseClick": mouse.mouseClicked(num(a[1]), num(a[2]), button(a[3]), num(a[4])); break;
            case "mouseDrag": mouse.mouseDragged(num(a[1]), num(a[2]), button(a[3])); break;
            case "mouseMove": mouse.mouseMoved(num(a[1]), num(a[2])); break;
            case "mouseExit": mouse.mouseExited(); break;
            case "menu": interact(() -> Interaction.menu(num(a[1]), num(a[2]))); break;
            case "place": interact(() -> Interaction.place(a[1], num(a[2]), num(a[3]), num(a[4]), rest(a, 5))); break;
            case "call": interact(() -> Interaction.call(num(a[1]), num(a[2]), rest(a, 3))); break;
            case "remove": interact(() -> Interaction.remove(num(a[1]))); break;
            case "inspect": interact(() -> Interaction.inspect(num(a[1]))); break;
            case "dragStart": interact(() -> Interaction.dragStart(num(a[1]), num(a[2]))); break;
            case "dragMove": interact(() -> Interaction.dragMove(num(a[1]), num(a[2]))); break;
            case "dragEnd": interact(Interaction::dragEnd); break;
            case "saveWorld": interact(Interaction::saveWorld); break;
            case "soundEnded": SoundFactory.getInstance().ended(num(a[1])); break;
            default: throw new IllegalArgumentException("Unbekannter Befehl: " + a[0]);
        }
    }

    private static MouseButton button(String name) { return MouseButton.valueOf(name); }

    private static void key(boolean down, String code, String text) {
        KeyboardManager keyboard = Engine.handler().getKeyboardManager();
        KeyCode key;
        try {
            key = KeyCode.valueOf(code);
        } catch (IllegalArgumentException e) {
            key = KeyCode.UNDEFINED;
        }
        if (key == KeyCode.UNDEFINED && text.isEmpty()) return;
        if (down) keyboard.keyPressed(key, text);
        else keyboard.keyReleased(key, text);
    }

    /** Compiles a project and, if that works, shows its world. */
    private static void load(String zip, String wantedWorld, int speed) throws Exception {
        Project project = Project.read(zip);
        Json diagnostics = Json.array();
        boolean ok = compiler.compile(project, diagnostics);
        Json classes = Json.array();
        String world = "";
        if (ok) {
            project.link();
            for (Class<?> type : Interaction.projectClasses(project)) {
                classes.add(Interaction.describe(type));
                boolean usable = World.class.isAssignableFrom(type) && !Modifier.isAbstract(type.getModifiers())
                    && Arrays.stream(type.getDeclaredConstructors()).anyMatch(c -> c.getParameterCount() == 0);
                if (usable && (world.isEmpty() || type.getName().equals(wantedWorld))) world = type.getName();
            }
        }
        Json.event("compiled").put("ok", ok).put("diagnostics", diagnostics)
            .put("classes", classes).put("world", world).send();
        if (!ok || world.isEmpty()) Engine.unload();
        else Engine.show(project, world, speed);
    }
}
