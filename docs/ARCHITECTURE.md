# Greenfoot Web – Architektur und Integrationsplan

## Ziel

Eine eigenständige, browserbasierte, kostenlose Greenfoot-Lernumgebung mit Java/Greenfoot als bewusst begrenztem Funktionsumfang. Hosting soll statisch möglich bleiben; Projekte werden zunächst lokal im Browser gespeichert.

## Zielarchitektur

```text
app/
  editor/       Java-Editor und Diagnose
  world/        Canvas-Renderer und Eingabeadapter
  runtime/      CheerpJ-Initialisierung und Java-Start
  bridge/       JavaScript-Native-Bridge und Actor-Adapter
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

Diese Struktur ist das Zielbild. Komponenten werden erst dann als integriert markiert, wenn sie reproduzierbar gebaut und im Browser getestet wurden.

## Bereits im Browser nachgewiesen

1. Probe 4: CheerpJ 5.1 startet Java 11 und den vorhandenen originalen Greenfoot-Simulations-Probe. Bestätigt wurden Exit-Code 0 und `ORIGINAL_SIMULATION_PROBE=5->6; actCount=1; completed=true; threadAlive=false`.
2. Probe 5: Eine Java-Klasse ruft JavaScript-Native-Methoden auf; JavaScript zeichnet einen Demonstrations-Actor in Canvas. Bestätigt wurde `JAVA_BROWSER_BRIDGE=OK; frames=9; completed=true`.

## Neuer Integrationsversuch – noch nicht verifiziert

Unter `app/bridge/` liegt ein Java-Adapter, der:
- von `greenfoot.Actor` erbt,
- die Bewegung über `move(1)` ausführt,
- in einer von `greenfoot.World` abgeleiteten Welt läuft,
- die tatsächlichen Koordinaten über CheerpJ-Native-Methoden an Canvas meldet.

Der Build verwendet die Probe-4-JAR als Klassenbasis. Ein GitHub-Actions-Workflow kompiliert die zusätzlichen Klassen und stellt die kombinierte JAR als Artefakt bereit. Erst der anschließende Browserlauf kann bestätigen, ob diese Integration funktioniert.

## Noch offen

- Der neue Actor-/World-Bridge-Test muss noch erfolgreich gebaut und in CheerpJ ausgeführt werden.
- `GreenfootImage`-Rendering, Welt-Hintergründe, Tastatur/Maus, Pause/Reset und Thread-Abbruch müssen geprüft werden.
- Es gibt noch keinen Java-Editor, keine Schülercode-Kompilierung und keinen ZIP-Projektimport.

## Integrationsreihenfolge

1. Originalen Actor/World-Kern über die Browser-Bridge zeichnen (aktueller Schritt).
2. GreenfootImage-/Sprite-Übertragung und Welt-Hintergrund ergänzen.
3. Start/Pause/Act/Reset und Eingaben anbinden.
4. Erst danach Editor, Kompilierung und ZIP-Import integrieren.

## Aufräumregeln

- Probe-4- und Probe-5-Referenztests bleiben unverändert und separat.
- Quellcode, Lizenzhinweise und Beispielprojekte werden nicht als „unnötig“ gelöscht.
- Generierte Klassen und redundante Kopien dürfen erst entfernt werden, wenn sie nicht mehr für reproduzierbare Builds oder GitHub-Pages-Tests benötigt werden.
- ZIP-Archive bleiben vorerst als historische Entwicklungsartefakte erhalten. Nach Prüfung kann eine gezielte Bereinigung erfolgen.
