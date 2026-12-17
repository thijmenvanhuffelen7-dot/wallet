# Orbit-landingspagina

Statische site (geen build-stap), gebouwd met tasteskill 2.5 (`assets/` komt uit die kit, MIT-licentie in `assets/LICENSE-tasteskill`).
App-schermen in `img/` zijn echte screenshots van de Orbit-app in demo-modus (web-export, 390×844 @2x),
met de echte token-logo's.

Lokaal bekijken: `cd website && python3 -m http.server 8000` en open http://localhost:8000

Deal (door de skill geloot): hero split, nav-centre, close-type, footer-dark, ritme space, knoppen arrow,
eigen merkkleuren (#0a0a0b, accent #ff7a1a), lettertype Host Grotesk. Het grain-gradient-effect, de iris-animatie en het
label boven de kop zijn er bewust uitgehaald (te veel 'AI-template'-gevoel).

## Status
Eindcontrole van tasteskill (`gate.mjs`): **GATE: PASS** (ronde 2 van 3), met 2 waivers (zie `waivers.json`):
- `copy-headings`: de check kent alleen Engelse zelfstandige naamwoorden; de pagina is Nederlands.
- `hero-lines`: de stresstest vult de kop tot 45 tekens; de echte kop (32) is gemeten op max. 3 regels.
20 niet-blokkerende waarschuwingen (o.a. wat ruimere witruimte tussen enkele secties).

## Nog te doen
- Wachtlijst-formulier staat in de footer. Zet `waitlistEndpoint` en `supabaseAnonKey` in `config.js` na `npm run deploy:supabase` (SETUP.md). Tot die tijd zegt het formulier dat inschrijven nog niet aan staat.
- Canonical-URL toevoegen zodra je een domein hebt (staat als commentaar in de head). Zet dan ook `EXPO_PUBLIC_TERMS_URL` en `EXPO_PUBLIC_PRIVACY_URL` op `voorwaarden.html` en `privacy.html`.
- Voorwaarden en privacy zijn een concept. Laat ze nakijken en vul bedrijfsnaam, KvK en adres in.
- App-schermen zijn demo-data (bedragen, @demo): vervang later door schermen uit de echte app.
