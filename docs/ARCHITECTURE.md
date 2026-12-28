# Architektur

```text
app/ide/        Oberfläche: Projekt, Editor, Objektmenüs (JavaScript, ohne Framework)
app/runtime/    führt ein Projekt aus: CheerpJ, Canvas, Eingaben, Klang (läuft im iframe)
app/vendor/     gebündelte Bibliotheken: CodeMirror, JSZip (erzeugt aus tools/vendor.js)
java/greenfoot-core/  originale Greenfoot-Klassen ohne Desktop-Oberfläche
java/adapters/        Browser-Anpassung: Compiler, Steuerung, Zeichnen, Klang
java/lib/             ASM (Bytecode)
projects/examples/    eigene Beispielprojekte
tests/                automatische Tests
```

`tools/build-runtime.sh` fügt Engine, Anpassung und ASM zu `app/runtime/greenfoot-web-runtime.jar` zusammen.

## Ablauf

1. Die IDE packt das Projekt in ein ZIP (Quelltexte in UTF-8) und übergibt es der Laufzeit.
2. Java liest das ZIP in den Speicher und übersetzt es mit dem `javac`, das in CheerpJ (Java 11) enthalten ist. Fehler gehen als Liste mit Datei, Zeile und Spalte zurück.
3. Beim Laden der Klassen baut `GuardTransformer` Wächteraufrufe ein (siehe unten).
4. Die originale `Simulation` führt die Welt aus. Bilder gehen als rohe Pixel an das Canvas.

JavaScript und Java tauschen Textbefehle aus: `Bridge.nextCommand()` holt Befehle ab, `Bridge.event()` meldet Ereignisse als JSON. Alle Befehle stehen in `Main.java`, alle Ereignisse in `onEvent` in `app/ide/ide.js`.

## Warum es den Wächter gibt

In CheerpJ laufen alle Java-Threads im selben Browser-Thread. Eine Endlosschleife würde die ganze Seite einfrieren, auch jeden Knopf und jeden Timer, der sie beenden soll. Deshalb ruft jede Methode und jede Schleife eines Projekts `Guard` auf:

- **Atempause:** spätestens alle 15 ms kommt der Browser an die Reihe.
- **Reset:** wirft im laufenden `act()` eine `ActInterruptedException`, die Greenfoot selbst kennt und still behandelt.
- **Pause:** hält ein langes `act()` an Ort und Stelle an. Kurze laufen zu Ende.
- **Rekursion:** endet nach 2000 Aufrufen, bevor der Browser-Stack voll ist.
- **Zeilennummern:** CheerpJ liefert in Stacktraces keine, der Wächter merkt sich die aktuelle Zeile.
- **`System.exit()`:** beendet nur die Simulation. Ohne Umleitung stürzt der Browser-Tab ab.

## Änderungen an Greenfoot

- `greenfoot/GreenfootImage.java`: Drehen und Spiegeln ohne `AffineTransformOp`, das CheerpJ nicht unterstützt.
- `greenfoot/sound/SoundFactory.java`: spielt Klänge über Web Audio.
- `javafx/scene/input/`: nur die beiden Aufzählungen, die die Engine für Tasten und Maus braucht.
- Entfernt: Desktop-Oberfläche, BlueJ, JavaFX, Stride, Export, MP3-Decoder.
