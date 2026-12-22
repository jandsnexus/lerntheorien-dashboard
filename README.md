# S.A.M. Gym

Trainingstagebuch fürs Handy: Sätze eintragen, Fortschritt sehen, Körperwerte und Fotos vergleichen. Statische Seite ohne Build, ohne Konto, ohne fremde Server.

Das frühere Lerntheorien-Dashboard liegt im Branch `lerntheorien-archiv`.

## Bedienung

1. Beim ersten Start fragt die App Größe, Gewicht und Ziel ab.
2. **Heute** zeigt den nächsten Trainingstag und kurze Hinweise.
3. **Training**: Gewicht und Wiederholungen eintragen, Satz abhaken. Übungen lassen sich hinzufügen, ändern, sortieren und löschen.
4. **Fortschritt** zeigt Kraft, Rekorde und Sätze pro Muskel.
5. **Körper**: Gewicht, Maße und Fotos mit Vorher/Nachher.

Über das Browsermenü lässt sich die Seite zum Startbildschirm hinzufügen. Danach läuft sie auch ohne Empfang.

## So rechnet die App

- **Steigerung:** Schaffen alle Arbeitssätze das obere Wiederholungsziel, kommt ein Gewichtsschritt dazu. Liegt der Schnitt zweimal beim selben Gewicht unter dem Minimum, geht es rund 10 % zurück, immer in ganzen Schritten. Nach 14 Tagen Pause startet eine Übung ebenfalls leichter.
- **Wochensätze:** direkter Satz 1, Mithilfe 0,5, gezählt über 7 Tage. Die Zielbereiche sind Planungswerte dieser App, keine Studiengrenzen. Sie gelten für 6 Einheiten pro Woche und sinken mit deinem Wochenziel, höchstens auf die Hälfte.
- **Maximalkraft:** Schätzung nach Epley.
- **Kalorien:** grobe Schätzung nach Mifflin-St Jeor. Die App fragt kein Geschlecht ab und nutzt das Mittel beider Konstanten (-78). Für den Aufbau kommen 10 % dazu.
- **Erholung:** Faustformel über 48 bis 72 Stunden, keine Messung.

Alle Werte sind Orientierung und ersetzen keine ärztliche Beratung.

## Dateien

| Datei | Inhalt |
| --- | --- |
| `index.html`, `css/`, `fonts/`, `icons/` | Oberfläche |
| `js/data.js` | Trainingsplan, Übungen, Muskeln, Quellen |
| `js/logic.js` | Rechenlogik |
| `js/store.js` | Speicher, Backup, Fotos |
| `js/viz.js`, `js/boot.js` | Diagramme, Startsequenz |
| `js/app.js` | Ansichten und Bedienung |
| `sw.js`, `manifest.webmanifest` | Offline-Betrieb und Installation |
| `tests/` | Tests, Start mit `node --test` |

Bei jeder Veröffentlichung `VERSION` in `sw.js` erhöhen. Seite, CSS und Skripte erneuern sich online auch sonst, immer als ganzer Satz. Schriften und Icons nur mit neuer `VERSION`.

## Datenschutz

Einträge liegen im `localStorage`, Fotos in der `IndexedDB` dieses Browsers. Nichts wird hochgeladen. Wer die Browserdaten löscht, löscht auch das Tagebuch, deshalb ab und zu ein Backup exportieren. Im Repo stehen keine echten Körperdaten.

## Quellen

- Wochensätze, Mithilfe als halber Satz: [Pelland et al., Preprint](https://sportrxiv.org/index.php/server/preprint/view/460). Mehr Sätze bringen im Schnitt mehr, der Zusatznutzen wird kleiner.
- Satzpausen: [Singer et al. 2024](https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full). Kleiner Vorteil für mehr als 60 Sekunden, über 90 Sekunden kaum weiterer Unterschied. Schwere Übungen haben hier trotzdem längere Pausen, damit die Wiederholungen halten.
- Zunahme 0,25 bis 0,5 % pro Woche, 10 bis 20 % Überschuss, 1,6 bis 2,2 g Protein pro kg: [Iraki et al. 2019](https://pubmed.ncbi.nlm.nih.gov/31247944/). Zu Protein auch [Morton et al. 2018](https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/).
- BMI-Marken 23 und 27,5: [WHO-Expertengruppe 2004](https://pubmed.ncbi.nlm.nih.gov/14726171). Zusätzliche Marken für asiatische Bevölkerungen, keine Diagnose.
- Fettfreie Masse und Krafttraining bei südasiatischen Männern: [Scientific Reports 2022](https://www.nature.com/articles/s41598-022-06446-7). 34 Männer, 12 Wochen, Gruppenwerte, keine Aussage über einzelne Personen.
- Taille unter der halben Körpergröße: [NICE NG246](https://www.nice.org.uk/guidance/NG246/chapter/identifying-and-assessing-overweight-obesity-and-central-adiposity).

Wiederholungsbereiche von 6 bis 20 und die doppelte Progression sind gängige Trainingspraxis und hier nicht einzeln belegt.
