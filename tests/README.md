# Regressionstests

- Probe 4: `../variant-a-build/probe4-site/`
- Probe 5: `../variant-a-build/probe5-site/`

Die Probes bleiben getrennt. Ein späterer Integrationstest muss beide Fähigkeiten in einem gemeinsamen Laufzeitpfad nachweisen.

## Greenfoot-ZIP-Import

- Browser-Selbsttest: `zip-import-smoke.html`
- Die Datei über einen lokalen HTTP-Server öffnen (nicht als `file://`), z. B. aus dem Repository-Root mit `python -m http.server 8000`.
- Danach `http://localhost:8000/tests/zip-import-smoke.html` aufrufen und **Selbsttest starten** anklicken.
- Der Test erzeugt selbst ein ZIP mit `project.greenfoot`, einer Actor-Klasse mit absichtlichem Syntaxfehler, einer World-Klasse und einer kleinen Binärdatei. Er prüft den Import in der eingebetteten IDE.
- Der Test benötigt Internetzugriff auf jsDelivr, weil IDE und Test JSZip derzeit von dort laden.
