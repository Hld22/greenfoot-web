# Projekte

- `examples/`: eigene Beispielprojekte, die die IDE anbietet. `examples/index.json` listet jedes Projekt mit allen Dateien auf. Neue Beispiele dort eintragen.
- `planet/`: Platz für das Planet-Material aus dem Schulbuch, nur auf dem eigenen Rechner. Siehe [planet/README.md](planet/README.md).

## Arbeitsblätter für den Unterricht

Für eine Unterrichtsgruppe kannst du das Projekt in der IDE öffnen, über „Arbeitsblätter“ eine oder mehrere PDFs hinzufügen und das Projekt als ZIP verteilen. Beim Import erkennt die IDE auch PDFs in Unterordnern. Lege sie innerhalb des Projektordners neben `project.greenfoot` oder in `arbeitsblaetter/` ab. Wähle kurze Dateinamen mit Nummern für die Reihenfolge. Die PDF-Dateien zählen zum Archivlimit von 25 MB und bleiben beim Export erhalten.

Für ein frei zugängliches Beispiel gehören die PDFs in den Beispielordner. Trage ihre relativen Pfade in `files` im [Katalog](examples/index.json) ein. Neue Dateien erscheinen beim erneuten Öffnen des Beispiels. Bereits gespeicherte Projekte bleiben unverändert. Veröffentliche nur Material, für das du die Freigabe zur Weitergabe hast.

Die Vorschau nutzt den PDF-Viewer des Browsers. „Im neuen Tab öffnen“ und „PDF speichern“ stehen auch bei fehlender eingebetteter Ansicht zur Verfügung.

Für einseitige Aufgaben kannst du im Katalog zusätzlich ein Vorschaubild für Browser ohne PDF-Betrachter angeben. Der optionale Eintrag `"previews": { "Kaeferspur.pdf": "Kaeferspur.png" }` verbindet das Original mit der Vorschau. Die PNG-Vorschau wird nur auf der Website gebraucht und gehört nicht in `files`.
