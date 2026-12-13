# Wettkampf-Planer

Web-App (PWA) für Triathleten: Packliste, Rennplan, Verpflegung und Pacing mit Streckenprofil für mehrere Rennen.
Ohne Server und ohne Build-Schritt, alle Daten bleiben lokal im Browser (`localStorage`).

## Starten

`index.html` über einen lokalen Webserver öffnen, z. B. `python -m http.server 8000` im Projektordner.

## Stand

- [x] Schritt 1: Grundgerüst, Athletenprofil, Rennen-Liste (anlegen, kopieren, löschen), Sicherung als JSON
- [x] Schritt 2: Packliste (Vorlage nach Distanz) und Rennplan (Zeitplan rückwärts ab Startzeit, Notizen)
- [x] Schritt 3: Pacing mit Streckenprofil (Rad: Physikmodell, GPX-Import, Handeingabe; Schwimmen, Wechsel, Lauf mit Pace-Abfall, Gesamtzeit mit Zielzeit-Abgleich, Rennverlauf im Rennplan)
- [ ] Schritt 4: Verpflegung
- [ ] Schritt 5: PWA-Feinschliff

## Struktur

- `js/store.js` Datenmodell, Speicherung, Hilfsfunktionen
- `js/pack.js` Packliste, `js/plan.js` Rennplan
- `js/bike.js` Rad-Physik und GPX-Auswertung, `js/pace.js` Pacing-Ansicht
- `js/app.js` Router und Ansichten
- `css/style.css` Layout, Dark Mode
