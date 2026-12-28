# Greenfoot Web

Browserbasierte, kostenlose Lernumgebung für Greenfoot-Projekte. Zielplattformen: Windows, macOS und iPad; Bereitstellung zunächst statisch über GitHub Pages.

## Entwicklungsstand

- **Probe 4:** CheerpJ 5.1 / Java 11 startet den originalen Greenfoot-Simulations-Probe. Im Browser wurde Exit-Code 0 und die erwartete Konsolenausgabe bestätigt.
- **Probe 5:** Java-zu-JavaScript-Brücke bewegt einen Demonstrations-Actor auf einem Canvas. Erfolgreich im Browser getestet.
- **Noch nicht umgesetzt:** vollständige Greenfoot-Welt mit originalen Actors, Java-Editor, Kompilierung von Schülerprojekten und ZIP-Import.

## Einstieg

- [Anwendungs- und Integrationsübersicht](app/README.md)
- [Probe 4 – Original-Simulation](variant-a-build/probe4-site/)
- [Probe 5 – Browser-Brücke](variant-a-build/probe5-site/)
- [Architekturplan](docs/ARCHITECTURE.md)

## Architekturprinzip

Variante A bleibt das Ziel: den originalen Greenfoot-Kern so weit wie möglich wiederverwenden und nur Plattform-, Render- und Eingabeanbindung für den Browser ersetzen. Probe 5 ist derzeit nur ein isolierter Brückentest und darf nicht als bereits integrierte Greenfoot-Engine verstanden werden.

## Lizenz

Greenfoot-Quellcode und enthaltene Komponenten behalten ihre jeweiligen ursprünglichen Lizenz- und Copyright-Hinweise. Vor einer Verteilung sind die Lizenztexte und die Greenfoot GPL v2 + Classpath Exception zu beachten.

Copyright by Hauke Held
