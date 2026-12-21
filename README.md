# Lerntheorien Dashboard

Lern-Dashboard für Pädagogik/Psychologie, 11. Klasse FOS: Lernbegriff, klassisches Konditionieren (Pawlow) und Lernen am Erfolg (Thorndike).

## Bereiche

- **Start:** nächster Block, Gesamtfortschritt, Suche, Reiz-Reaktions-Schema, Thorndikes Katze als Modell, Tagesplan, schwache Karten
- **Lernen:** komplette Zusammenfassung, Schlüsselbegriffe lassen sich abdecken
- **Karten:** 37 Karteikarten nach Thema
- **Quiz:** Kprim-Fragen und Begriffe zuordnen
- **Fälle:** 8 Übungsfälle mit Antwortfeld und Musterlösung
- **Prüfung:** Aufgabentypen, Bewertung, Aufbau der Antwort

## Dateien

| Datei | Inhalt |
| --- | --- |
| `index.html` | Aufbau und Zusammenfassung |
| `data.js` | Karten, Quizfragen, Fälle |
| `app.js` | Logik |
| `style.css` | Gestaltung |

Kein Build nötig: `index.html` im Browser öffnen. Der Fortschritt liegt im `localStorage` des Browsers.

Der Wald ist eine eigene Zeichnung (SVG in `index.html`). Die Festungs-Version liegt im Commit `e1b7520`, der frühere Stand mit Skinner und Verstärkern im Commit `7bba2ae`.
