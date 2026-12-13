# Wettkampf-Planer

Web-App (PWA) für Triathleten: Packliste, Rennplan, Verpflegung und Pacing mit Streckenprofil für mehrere Rennen.
Ohne Server und ohne Build-Schritt, alle Daten bleiben lokal im Browser (`localStorage`).

## Starten

`index.html` über einen lokalen Webserver öffnen, z. B. `python -m http.server 8000` im Projektordner.

## Stand

- [x] Schritt 1: Grundgerüst, Athletenprofil, Rennen-Liste (anlegen, kopieren, löschen), Sicherung als JSON
- [x] Schritt 2: Packliste (Vorlage nach Distanz) und Rennplan (Zeitplan rückwärts ab Startzeit, Notizen)
- [x] Schritt 3: Pacing mit Streckenprofil (Rad: Physikmodell, GPX-Import, Handeingabe; Schwimmen, Wechsel, Lauf mit Pace-Abfall, Gesamtzeit mit Zielzeit-Abgleich, Rennverlauf im Rennplan)
- [x] Schritt 4: Verpflegung (Zielwerte KH/Flüssigkeit/Natrium für Rad und Lauf, eigene Produkte, Zeitplan mit Uhrzeiten, Einkaufsliste, Leistungsdiagnostik-PDF lokal auswerten)
- [x] Schritt 5: PWA-Feinschliff (Offline-Betrieb getestet, Cache zuerst mit Update im Hintergrund, Speicher-Schutz, Sicherungs-Hinweis)

## Struktur

- `js/store.js` Datenmodell, Speicherung, Hilfsfunktionen
- `js/pack.js` Packliste, `js/plan.js` Rennplan
- `js/bike.js` Rad-Physik und GPX-Auswertung, `js/pace.js` Pacing-Ansicht
- `js/app.js` Router und Ansichten
- `css/style.css` Layout, Dark Mode

## Drittanbieter

`lib/` enthält pdf.js 3.11.174 (Apache-2.0, siehe `lib/pdfjs-LICENSE.txt`). Es liest Diagnostik-PDFs lokal im Browser, es wird nichts hochgeladen.

## Installieren und Offline

- iPhone: Seite in Safari öffnen, Teilen, „Zum Home-Bildschirm“.
- Android: Chrome-Menü, „App installieren“.
- Nach dem ersten Laden läuft die App ohne Netz. Updates werden im Hintergrund geladen und gelten ab dem nächsten Start.
- Alle Daten liegen nur auf dem Gerät. Vor dem Rennen im Profil eine Sicherung exportieren.
