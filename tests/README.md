# Tests

`npm test` startet den lokalen Server und führt alle Tests aus. Internetzugang ist nötig, weil CheerpJ geladen wird.

| Datei | Prüft |
|---|---|
| `source.spec.js` | Quelltext- und ZIP-Funktionen, ohne Browser |
| `runtime.spec.js` | Verhalten laufender Projekte: Reset, Pause, Endlosschleifen, Fehler, Eingaben, Klang, Greenfoot-API |
| `ide.spec.js` | Bedienung: Editor, Objekte, Klassen, Speichern, Export, Tablet |
| `learning.spec.js` | Blockfarben, Falten, Vervollständigung, Büroklammer, Arbeitsblätter, schmale Bildschirme und Schutz vor Überschreiben bei blockiertem Java-CDN |
| `planet.spec.js` | das Planet-Projekt, nur wenn es lokal vorhanden ist |

Einzelne Tests: `npx playwright test --project=chromium -g "Reset"`

WebKit ist die Engine von Safari. Das ersetzt keinen Test auf einem echten iPad, vor allem nicht für Touch, Bildschirmtastatur, Ton und Speicherbedarf.
