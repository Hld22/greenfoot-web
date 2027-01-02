# Greenfoot Web

Greenfoot im Browser, ohne Installation: Projekte öffnen, Java schreiben, übersetzen und auf der originalen Greenfoot-Engine laufen lassen. Ein Konto ist nicht nötig. Projekte werden im Browser bearbeitet und auf diesem Gerät gespeichert. Die Java-Laufzeit kommt über das Internet.

**[Greenfoot Web öffnen](https://hld22.github.io/greenfoot-web/)**

## Im Unterricht starten

1. Wähle im Projektfenster „Beispiel: Käfergarten“ und warte, bis die Welt erscheint.
2. Öffne „Arbeitsblätter“. Lies [Auf Käferspur](projects/examples/kaefergarten/Kaeferspur.pdf) direkt neben `Kaefer.java`. Die Simulation pausiert beim Öffnen.
3. Probiere einen Aufruf in `act()` aus. „Vorschläge“ oder Strg + Leertaste zeigt Methoden, Variablen und Java-Blöcke. Mit Tab wechselst du zwischen Platzhaltern.
4. Vollständig geklammerte Blöcke bekommen eine Hintergrundfarbe. Die Legende steht links unter „Farben im Code“. Mit dem Pfeil neben der Zeilennummer kannst du den Block einklappen.
5. „Tipps“ öffnet die Büroklammer. Sie nutzt lokale Regeln für den geöffneten Code und die letzte passende Compiler-Meldung. Sie kann sich irren. Es gibt keinen externen KI-Dienst.
6. Schließe das Arbeitsblatt und teste mit „Act“ einen einzelnen Schritt. „Start“ lässt das Programm laufen. „Zoom“ ändert die Ansicht unabhängig vom Tempo.
7. Nutze „Als ZIP speichern“, bevor du den Computer wechselst. Ein geteiltes Browserprofil kann auch zuvor gespeicherte Projekte anzeigen.

[Eigene Projekte mit Arbeitsblättern vorbereiten](projects/README.md) · [Daten und Lizenzen](https://hld22.github.io/greenfoot-web/licenses/)

## Platz für Code und Bühne

- Ziehe die beiden senkrechten Griffe mit der Maus oder einem Finger. Bei ausgewähltem Griff gehen auch die Pfeiltasten. Mit gedrückter Umschalttaste sind die Schritte größer. Ein Doppelklick, die Eingabetaste oder „Ansicht → Breiten zurücksetzen“ stellt die Ausgangsbreiten wieder her.
- Der Browser merkt sich die Aufteilung. Im Querformat mit ausreichend Platz erscheinen drei Spalten. Auf schmaleren Tablets ab 760 Pixeln kannst du unter „Ansicht“ zwischen Tabs und „Drei Bereiche nebeneinander“ wechseln. Beim Lesen eines Arbeitsblatts verschiebt der rechte Griff die Grenze zur PDF.
- „Ansicht → Quelltext im Fokus“ pausiert eine laufende Simulation und gibt dem Code die ganze Breite. Mit „Fokus beenden“ oder Esc kommst du zurück. Der optionale Zeilenumbruch unter „Ansicht“ verändert nur die Darstellung.
- Im Klassenbaum zeigt die hohle Dreiecksspitze zur Oberklasse. Unterklassen mit derselben Oberklasse teilen sich eine Verbindung. Die Anzeige folgt den `extends`-Angaben und nennt unter dem Baum die direkte Oberklasse der gewählten Klasse.

## Mit dem eigenen Code lernen

- Klicke auf den Dateinamen über dem Editor. Wähle eine Methode oder einen Konstruktor, um direkt zur Definition zu springen.
- Öffne „Tipps“ und dann „Lerncheck“. Bei passenden Aufrufen von `move`, `turn` oder `super` startet der Lerncheck mit einer Vorhersage zu deinem Code. Der Link zur Zeile führt dich zurück. Übungsbeispiele zu Bedingungen, Schleifen und Attributen erklären die Lösung. Es werden keine Antworten gespeichert.
- Öffne „Verlauf“ unter „Klassen“ oder über den Speicherstatus. Die IDE behält bis zu drei automatisch gesicherte Stände nach erfolgreichem Übersetzen. Mit „Stand merken“ kannst du drei weitere Stände selbst benennen, auch wenn der Code noch Fehler enthält. „Als Kopie öffnen“ erhält dein bisheriges Projekt. Mit dem Projekt löschst du auch seinen Verlauf. Eine ZIP enthält nur den aktuellen Stand.
- Auf dem iPad gibt es bei Java-Dateien eine Leiste für Klammern, Semikolon und weitere Zeichen. Du kannst sie über den Speicherstatus ausblenden, etwa mit externer Tastatur.

## Speichern auf dem iPad

Projekte mit Quelltexten, Bildern, Klängen und PDFs bleiben in der lokalen Browserdatenbank (IndexedDB). Schüleränderungen erzeugen weder GitHub-Dateien noch Commits. Öffne die IDE im selben Browserprofil, um dort weiterzuarbeiten. Jede Person sollte ein eigenes Profil haben.

Tippe auf „Im Browser gespeichert“, um auf unterstützten Geräten dauerhaften Speicher anzufragen. Safari entscheidet, ob die Anfrage bewilligt wird. Bei „Nicht gespeichert!“ kannst du die Speicherung erneut versuchen oder sofort eine ZIP-Kopie herunterladen. Die Anzeige bestätigt eine Speicherung im Browser und sagt nichts über eine Sicherung in der App „Dateien“ aus.

Für eine zusätzliche lokale Kopie wählst du in den Safari-Einstellungen unter „Downloads“ den Ort „Auf meinem iPad“. Tippe dann in der IDE auf „Als ZIP speichern“. Die ZIP kannst du unter „Projekte“ wieder öffnen.

## Fehler erkennen und Darstellung wählen

Nach einer kurzen Schreibpause prüft die IDE den Java-Text lokal. Unter „Ausgabe“ kannst du die Meldungen antippen und mit dem Fehlerzähler zwischen den Stellen springen. Bei erkannten fehlenden Semikolons erscheint „Semikolon einsetzen“. Diese Änderung kannst du rückgängig machen. „Übersetzen“ überprüft zusätzlich das gesamte Projekt mit dem Java-Compiler, etwa auf falsche Typen und unbekannte Namen.

Die IDE startet hell. Der Schalter „Hell“ oder „Dunkel“ ändert Oberfläche, Editor und Weltbedienung. Die Wahl bleibt für dieses Browserprofil gespeichert.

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

© 2027 Hauke Held · Konzept und Gestaltung der Lernumgebung Greenfoot Web. Die Lizenzen der eingebundenen Komponenten bleiben unberührt.

Die Engine stammt aus Greenfoot 3.7.1 (GPL v2 mit Classpath Exception). Alle Lizenztexte und Quellen stehen unter [licenses/](licenses/).

Java im Browser: [Built with CheerpJ](https://cheerpj.com). Der Anbieter zählt Bildungszwecke zur kostenlosen Community-Lizenz. Für den konkreten Einsatz gelten die [Bedingungen des Anbieters](https://cheerpj.com/licensing/).

Copyright by Hauke Held
