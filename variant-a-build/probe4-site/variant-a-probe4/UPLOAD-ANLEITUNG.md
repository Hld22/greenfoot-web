# Upload-Anleitung für GitHub Pages

Bitte den Inhalt des Ordners `deploy/` in deinem Repository unter `variant-a-build/probe4-site/` ablegen:

```text
variant-a-build/
  probe4-site/
    index.html
    lib/
      greenfoot-probe.jar
```

Die HTML-Datei startet den JAR über den CheerpJ-Pfad `/app/variant-a-build/probe4-site/lib/greenfoot-probe.jar`. Das ist für die GitHub-Pages-Veröffentlichung aus dem Repository-Webroot gedacht.

Wichtig: Die Dateien nur ins Repository hochzuladen führt sie noch nicht aus. GitHub Pages muss für das Repository aktiviert sein und den `main`-Branch als Veröffentlichungsquelle verwenden. Die veröffentlichte Testseite sollte dann unter dem Repository-Unterpfad `.../greenfoot-web/variant-a-build/probe4-site/` erreichbar sein.

Auf der Seite „CheerpJ-Test starten“ klicken und die Browser-Entwicklertools öffnen. Erwartete Java-Ausgabe:

`ORIGINAL_SIMULATION_PROBE=5->6; actCount=1; completed=true; threadAlive=false`

Außerdem muss der Exit-Code `0` sein. Nur Exit-Code 0 ohne die erwartete Java-Ausgabe gilt nicht als bestanden. Wenn die JAR-Anfrage mit 404 fehlschlägt, bitte die URL aus dem Network-Tab mitteilen.
