# Orbit-landingspagina

Statische site (geen build-stap), gebouwd met tasteskill 2.5 (`assets/` komt uit die kit, MIT-licentie in `assets/LICENSE-tasteskill`).
App-schermen in `img/` zijn echte screenshots van de Orbit-app in demo-modus.

Lokaal bekijken: `cd website && python3 -m http.server 8000` en open http://localhost:8000

Deal (door de skill geloot): hero split, nav-centre, close-type, footer-dark, ritme space, knoppen arrow,
eigen merkkleuren (#0a0a0b, accent #89cff0), lettertype Host Grotesk, effect grain-gradient, moment iris-opens.

## Nog open
- Controle ronde 2 (na fixes): desktop 13 → 5 fouten. Nog open:
  - sectiehoogtes: #functies, #stappen, #faq passen niet exact in 1 of 2 schermen (desktop, tablet, telefoon)
  - #app: de drie telefoons staan niet op de rasterlijnen (row-lines); op 1024 telt het als "geen visual"
  - #faq: op tablet/telefoon te veel lege ruimte en "alleen tekst"
  - knop "Bekijk de app" valt naast het raster op 1024; menuknop steekt uit op 320px breed
  - swap.webp leeg op telefoon (wordt verborgen bij 1 kolom: check de .trio-regels)
- `waivers.json`: koppen-check kent alleen Engelse naamwoorden (pagina is Nederlands).
- Wachtlijst-knop is een mailto naar `wachtlijst@orbit.example`: vervang door je echte formulier/e-mail.
- `share.jpg` (og:image) en canonical-URL ontbreken nog.
