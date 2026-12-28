# Greenfoot Web – Architektur und Integrationsplan

## Ziel

Eine eigenständige, browserbasierte, kostenlose Greenfoot-Lernumgebung mit Java/Greenfoot als bewusst begrenztem Funktionsumfang. Hosting soll statisch möglich bleiben; Projekte werden zunächst lokal im Browser gespeichert.

## Zielarchitektur

```text
app/
  editor/       Java-Editor und Diagnose
  world/        Canvas-Renderer und Eingabeadapter
  runtime/      CheerpJ-Initialisierung und Java-Start
  bridge/       JavaScript-Native-Bridge
  projects/     Projektmodell und ZIP-Import/Export
java/
  greenfoot-core/   geprüfter Original-Greenfoot-Kern (Quelle, Lizenz)
  adapters/         Browser-Plattformadapter
projects/
  examples/         Beispielprojekte
tests/
  probe4/           Laufzeit-Regression
  probe5/           Bridge-Regression
```

Diese Struktur ist das Zielbild. Die Verzeichnisse werden erst mit echtem Quellcode gefüllt, wenn die jeweiligen Komponenten getestet sind.

## Bereits nachgewiesen

1. Probe 4: CheerpJ 5.1 startet Java 11 und den vorhandenen originalen Greenfoot-Simulations-Probe. Der Browser-Test meldete Exit-Code 0 und die erwartete Ausgabe `ORIGINAL_SIMULATION_PROBE=5->6; actCount=1; completed=true; threadAlive=false`.
2. Probe 5: Eine Java-Klasse ruft JavaScript-Native-Methoden auf; JavaScript zeichnet einen Demonstrations-Actor in Canvas. Der Browser-Test meldete `JAVA_BROWSER_BRIDGE=OK; frames=9; completed=true`.

## Noch offen

- Probe 5 verwendet einen eigenen Demonstrations-Actor, nicht den originalen Greenfoot-Actor.
- Es ist noch keine vollständige Greenfoot-World-Initialisierung im Browser nachgewiesen.
- `GreenfootImage`-Rendering, Tastatur/Maus, Pause/Reset und Thread-Abbruch müssen geprüft werden.
- Es gibt noch keinen Java-Editor, keine Schülercode-Kompilierung und keinen ZIP-Projektimport.

## Integrationsreihenfolge

1. JavaScript-Bridge-Vertrag definieren (Koordinaten, Bilddaten, Actor-ID, Lebenszyklus).
2. Originalen Greenfoot-Actor/World-Kern aus Probe 4 in einer separaten Integrations-JAR bereitstellen.
3. Browser-Adapter implementieren und einen originalen Actor sichtbar zeichnen.
4. GreenfootImage-/Sprite-Übertragung und Welt-Hintergrund ergänzen.
5. Start/Pause/Act/Reset und Eingaben anbinden.
6. Erst danach Editor, Kompilierung und ZIP-Import integrieren.

## Aufräumregeln

- Probe-4- und Probe-5-Referenztests bleiben unverändert und separat.
- Quellcode, Lizenzhinweise und Beispielprojekte werden nicht als „unnötig“ gelöscht.
- Generierte Klassen und redundante Kopien dürfen erst entfernt werden, wenn sie nicht mehr für reproduzierbare Builds oder GitHub-Pages-Tests benötigt werden.
- ZIP-Archive bleiben vorerst als historische Entwicklungsartefakte erhalten. Nach Prüfung kann eine gezielte Bereinigung erfolgen.
