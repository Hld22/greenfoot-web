# Greenfoot Web – Anwendungsbereich

Dieser Ordner ist der zukünftige Einstiegspunkt für die zusammengeführte Web-Anwendung.

## Status

Derzeit ist dies ein Integrationsgerüst, noch keine vollständige IDE. Die vorhandenen Probe-Seiten bleiben separat und dienen als Regressionstests:

- [Probe 4](../variant-a-build/probe4-site/) – Java-11-Laufzeit und originaler Simulations-Probe.
- [Probe 5](../variant-a-build/probe5-site/) – JavaScript-Native-Bridge und Canvas-Demonstration.

## Geplante Module

- `editor/`: Java-Editor, später Monaco oder vergleichbarer Editor.
- `world/`: Browser-Rendering, Actors, Weltkoordinaten, Maus-/Tastatureingabe.
- `runtime/`: CheerpJ-Initialisierung, Classpath und Start-/Stop-Lebenszyklus.
- `bridge/`: klar versionierte Java/JavaScript-Schnittstelle.
- `projects/`: lokaler Projektzustand, Import/Export und Ressourcen.

Module werden erst dann als integriert markiert, wenn sie einen reproduzierbaren Browser-Test besitzen.
