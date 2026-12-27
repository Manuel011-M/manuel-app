# Manuel

Kleine Web-App fürs Handy: Heute, Kalender, To-dos mit Hausaufgaben, Gewohnheiten (mit Trinken und Protein) Körper (Schlaf, Schritte, Sport) und Geld (nur zum Anschauen).

Aufgebaut auf der [DLverse-App](https://github.com/dlovrenovic9-hub/dlverse-app).

- Die Daten sind **nicht** hier. Sie liegen als Markdown-Notizen in einem privaten GitHub-Repository. Die App liest und schreibt sie direkt über die GitHub-Schnittstelle.
- Der Schlüssel dafür wird einmal in der App eingegeben und bleibt nur auf dem Gerät.
- Kein Server, keine Datenbank, keine Kosten.

| Datei | Inhalt |
| --- | --- |
| `lib.js` | Notizen lesen und ändern (ohne Bildschirm, mit Tests) |
| `sync.js` | Abgleich mit GitHub, Warteschlange ohne Internet |
| `app.js`, `style.css` | Oberfläche |
| `sw.js` | startet die App auch ohne Internet |
| `datenschutz.html` | Datenschutz-Seite, die WHOOP für die Verbindung verlangt |

