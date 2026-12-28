# Greenfoot Web – erste Actor-Bridge-Integration

## Ziel dieses Schritts

Diese Integration verbindet den vorhandenen Probe-4-Greenfoot-Kern mit der JavaScript-Native-Bridge aus Probe 5:

- `GreenfootBridgeActor` erbt von `greenfoot.Actor`.
- Die Bewegung erfolgt über die originale Greenfoot-Methode `move(1)`.
- `GreenfootBridgeWorld` erbt von `greenfoot.World`.
- Die Java-Simulation aus Probe 4 führt den Actor-`act()`-Zyklus aus.
- Die tatsächlichen Actor-Koordinaten werden über `BrowserRenderer` an JavaScript gemeldet.

## Build

Voraussetzung: JDK 11 oder neuer.

Im Repository-Root ausführen:

```bash
bash app/bridge/build.sh
```

Das Skript verwendet `variant-a-build/probe4-site/lib/greenfoot-probe.jar` als Basis und ergänzt die Bridge-Klassen. Es verändert die Probe-4-JAR nicht.

## Browser-Test

Die Seite liegt unter `app/bridge/index.html`. Für den Test muss zuvor die integrierte JAR erzeugt und unter `app/bridge/lib/greenfoot-web-runtime.jar` veröffentlicht sein.

Erwartete Java-Konsolenausgabe:

```text
ORIGINAL_GREENFOOT_ACTOR_BRIDGE=5->6; actCount=1; completed=true; threadAlive=false
```

Die Browser-Welt muss den Actor zuerst bei (5,5) und anschließend bei (6,5) anzeigen.

## Status und Einschränkung

Der Quellcode für die Integration ist angelegt. Der erste GitHub-Actions-Build hat einen Compile-Fehler in einer inzwischen entfernten, ungenutzten Hilfsklasse gefunden. Diese Datei wurde entfernt; der Build wird erneut ausgeführt. Der CheerpJ-Browserlauf ist noch nicht verifiziert. Der Probe-4-Kern verwendet weiterhin seine bisherigen Browser-neutralen Stubs. Das ist ein erster echter Actor-/World-Bridge-Test, noch keine vollständige Greenfoot-Oberfläche oder GreenfootImage-Unterstützung.
