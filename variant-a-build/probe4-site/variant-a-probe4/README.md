# Greenfoot Web – Variante A – Probe 4: CheerpJ Java 11

## Ziel

Derselbe originale Greenfoot-3.7.1-Simulations-Probe aus Probe 3 wird erstmals über CheerpJ 5.1 mit Java 11 gestartet.

## Inhalt

- `web/index.html`: Browser-Testseite mit CheerpJ 5.1 / Java 11.
- `lib/greenfoot-probe.jar`: JAR aus dem in Probe 3 erfolgreich kompilierten Java-11-Bytecode.
- `src/` und `stubs/`: Testquellen und klar gekennzeichnete Kompilier-Shims.
- `scripts/package-probe.sh`: reproduzierbarer Neu-Build aus dem Greenfoot-3.7.1- und BlueJ-Quellcode.

## Test lokal

Der Webserver muss HTTP Range Requests unterstützen. Laut CheerpJ-Dokumentation funktioniert `file://` nicht; `python -m http.server` ist für diesen Test ebenfalls nicht geeignet. Zum Beispiel:

```bash
npx http-server . -p 8080
```

Dann `http://localhost:8080/web/` öffnen. Die Seite lädt CheerpJ 5.1 und startet die Java-11-Probe.

Alternativ den Ordnerinhalt so bereitstellen, dass `web/index.html` und `lib/greenfoot-probe.jar` beide unter demselben Webroot erreichbar sind. Der `/app/`-Pfad in der HTML-Seite bezieht sich auf den Webroot, deshalb ist die empfohlene lokale Struktur:

```text
probe4-site/
  index.html
  lib/greenfoot-probe.jar
```

Dazu `web/index.html` als `index.html` in `probe4-site/` kopieren.

## Erwartung

In der Browser-Konsole sollte erscheinen:

```text
ORIGINAL_SIMULATION_PROBE=5->6; actCount=1; completed=true; threadAlive=false
```

Die Seite zeigt außerdem den Exit-Code von `cheerpjRunMain`. Exit-Code 0 allein ist nicht ausreichend: Der obige Java-Ausdruck muss ebenfalls sichtbar sein.

## Status / Einschränkungen

- Der Desktop-JVM-Test von Probe 3 wurde erneut ausgeführt und bestand.
- Das JAR wurde aus diesen Klassen gepackt.
- **CheerpJ wurde in dieser Umgebung noch nicht ausgeführt.** Das Paket ist ein Browser-Testaufbau, kein bestätigter CheerpJ-Erfolg.
- Die Input-Manager und `GreenfootUtil` sind weiterhin Probe-Stubs. Es ist noch keine vollständige Greenfoot-Plattformintegration.
- Noch keine Canvas-Darstellung, echte Tastatur-/Mauseingabe, ZIP-Projektimport oder Schülercode-Kompilierung.

## Build neu erstellen

Nach Entpacken der Originalquellen:

```bash
GREENFOOT_SOURCE_DIR=/path/to/greenfoot BLUEJ_SOURCE_DIR=/path/to/bluej ./scripts/package-probe.sh
```

CheerpJ-Anleitung: https://cheerpj.com/docs/getting-started/Java-app
