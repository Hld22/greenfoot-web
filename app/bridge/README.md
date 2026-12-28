# Greenfoot Web – Simulation controls

## Implementiert in diesem Prototyp

- Echter `greenfoot.Actor` und echte `greenfoot.World`.
- Originaler Greenfoot-`Simulation`-Thread, verbunden über `WorldHandler`.
- Browser-Steuerung über eine JavaScript-Native-Bridge, die ein Java-Steuerthread abfragt.
- **Start** löst `Simulation.setPaused(false)` aus.
- **Pause** löst `Simulation.setPaused(true)` aus.
- **Act** fordert mit `Simulation.runOnce()` genau einen Act-Zyklus an.
- **Reset** installiert eine neue Greenfoot-Welt und lässt die Simulation pausiert.

## Build und Prüfung

GitHub Actions kompiliert den Adapter gegen den bereits getesteten Probe-4-Kern und legt die kombinierte JAR im Feature-Branch ab.

Ein erfolgreicher Java-Build bestätigt noch nicht die Browser-Laufzeit. Alle vier Bedienelemente müssen anschließend manuell auf GitHub Pages getestet werden.

## Einschränkungen

- Actors werden weiterhin als gelbe Canvas-Kreise gezeichnet; originales `GreenfootImage`-Rendering fehlt.
- Es gibt nur einen Demonstrations-Actor, keine beliebigen Schülerprojekte.
- Editor, Schülercode-Kompilierung, ZIP-Import sowie Tastatur-/Mausadapter fehlen.
- Der Java-Steuerthread fragt Browserbefehle in kurzen Intervallen ab; Responsivität und Thread-Verhalten müssen im Browser validiert werden.
