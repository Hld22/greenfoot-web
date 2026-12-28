# Greenfoot Web – Anwendungsbereich

Dieser Ordner ist der zukünftige Einstiegspunkt für die zusammengeführte Web-Anwendung.

## Status

Die Web-IDE ist noch nicht vollständig. Die getrennten Referenztests bleiben erhalten:

- [Probe 4](../variant-a-build/probe4-site/) – Java-11-Laufzeit und originaler Simulations-Probe.
- [Probe 5](../variant-a-build/probe5-site/) – JavaScript-Native-Bridge und Canvas-Demonstration.
- [Original Actor Bridge](bridge/) – neuer Integrationsversuch, Build und Browserlauf noch offen.

## Module

- `editor/`: Java-Editor und Diagnose (geplant).
- `world/`: Browser-Rendering, Actors, Weltkoordinaten, Maus-/Tastatureingabe.
- `runtime/`: CheerpJ-Initialisierung, Classpath und Start-/Stop-Lebenszyklus.
- `bridge/`: JavaScript-Native-Bridge und Greenfoot-Adapter.
- `projects/`: lokaler Projektzustand, Import/Export und Ressourcen.

Komponenten gelten erst nach reproduzierbarem Build und Browser-Test als integriert.
