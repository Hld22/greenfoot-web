# Greenfoot Web

Greenfoot im Browser, ohne Installation: Projekte öffnen, Java schreiben, übersetzen und auf der originalen Greenfoot-Engine laufen lassen. Alles passiert auf dem eigenen Gerät, es gibt keinen Server und kein Konto.

**Starten:** `app/ide/` auf GitHub Pages, oder lokal mit `npm start` und dann <http://localhost:8080/app/ide/>.

## Was geht

- Projekte als ZIP oder GFAR öffnen und als ZIP speichern, das sich wieder in Greenfoot öffnen lässt. Alte Projekte behalten ihre Zeichenkodierung (windows-1252).
- Automatisches Speichern im Browser.
- Java-Editor mit Fehlermarkierung und deutschen Erklärungen zu häufigen Fehlern.
- Start, Pause, Act, Reset und Tempo. Reset funktioniert auch bei Endlosschleifen, Pause auch mitten in `act()`.
- Objekte platzieren, verschieben, untersuchen, entfernen und ihre Methoden aufrufen. „Welt speichern“ schreibt das Ergebnis in `prepare()`.
- Tastatur, Maus, Touch, Bildschirmtasten, `Greenfoot.ask()` und Klänge.

**Bedienung am Tablet:** langes Drücken öffnet das Objektmenü, „Tasten“ blendet Pfeiltasten, Leertaste und Enter ein.

## Grenzen

- Beim ersten Start lädt CheerpJ die Java-Laufzeit aus dem Internet. Ohne Internet startet kein Programm.
- Kein Stride, kein Mikrofon, kein MIDI, keine Greenfoot-Galerie (`UserInfo`).
- Rekursion endet nach 2000 Aufrufen mit `StackOverflowError`, auf dem Desktop erst später.
- Der Browser kann gespeicherte Projekte löschen, zum Beispiel beim Leeren der Websitedaten. Wichtige Projekte als ZIP speichern.

## Entwicklung

Benötigt werden Node.js 22 und ein JDK ab Version 17.

```sh
npm ci
npm start                # lokaler Server
npm run build            # Editor-Bibliotheken und Java-Laufzeit neu bauen
npx playwright install   # einmalig: Testbrowser
npm test                 # Tests in Chromium, Firefox und WebKit (Safari)
```

Nach Änderungen unter `java/` oder `tools/vendor.js` bauen und die Dateien in `app/runtime/` und `app/vendor/` mit einchecken, denn GitHub Pages baut nichts.

Mehr dazu: [Architektur](docs/ARCHITECTURE.md), [Tests](tests/README.md), [Beispielprojekte](projects/README.md).

## Lizenzen

Die Engine stammt aus Greenfoot 3.7.1 (GPL v2 mit Classpath Exception). Alle Lizenztexte und Quellen stehen unter [licenses/](licenses/).

Java im Browser: [Built with CheerpJ](https://cheerpj.com). Die kostenlose Community-Lizenz gilt für private Nutzung, Bildung zum Selbstlernen und nicht kommerzielle freie Software. Ob der Einsatz an einer Schule darunter fällt, sollte vorher beim Hersteller erfragt werden: <https://cheerpj.com/docs/licensing>.

Copyright by Hauke Held
