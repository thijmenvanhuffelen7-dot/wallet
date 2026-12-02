# Orbit-landingspagina

Statische site (geen build-stap), gebouwd met tasteskill 2.5 (`assets/` komt uit die kit, MIT-licentie in `assets/LICENSE-tasteskill`).
App-schermen in `img/` zijn echte screenshots van de Orbit-app in demo-modus.

Lokaal bekijken: `cd website && python3 -m http.server 8000` en open http://localhost:8000

Deal (door de skill geloot): hero split, nav-centre, close-type, footer-dark, ritme space, knoppen arrow,
eigen merkkleuren (#0a0a0b, accent #89cff0), lettertype Host Grotesk, effect grain-gradient, moment iris-opens.

## Status
Eindcontrole van tasteskill (`gate.mjs`): **GATE: PASS** (ronde 2 van 3), met 2 waivers (zie `waivers.json`):
- `copy-headings`: de check kent alleen Engelse zelfstandige naamwoorden; de pagina is Nederlands.
- `hero-lines`: de stresstest vult de kop tot 45 tekens; de echte kop (32) is gemeten op max. 3 regels.
20 niet-blokkerende waarschuwingen (o.a. wat ruimere witruimte tussen enkele secties).

## Nog te doen
- Wachtlijst-knop is een mailto naar `wachtlijst@orbit.example`: vervang door je echte formulier/e-mail.
- Canonical-URL toevoegen zodra je een domein hebt (staat als commentaar in de head).
- Voorwaarden/Privacy-links toevoegen als die pagina's live zijn.
- App-schermen zijn demo-data (bedragen, @demo): vervang later door schermen uit de echte app.
