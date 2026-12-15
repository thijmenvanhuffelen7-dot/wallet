# Orbit live zetten – stap voor stap

Reken op ongeveer 1 à 1,5 uur. Werk de stappen in volgorde af. Na elke stap staat wat je moet zien.

> **Zonder keys draait alles in demo-modus.** Laat je iets leeg, dan gebruikt dat deel voorbeelddata en kan de app
> niets echt versturen. Zo kun je eerst kijken voordat je accounts aanmaakt.

---

## 0. Eerst even kijken (5 min, geen accounts nodig)

```bash
npm install
npm run setup
npx expo start --go     # scan de QR met de Expo Go-app
```
Je ziet alle schermen met voorbeelddata en een balk "Demo-modus" bovenaan Home.

---

## 1. Privy (login + wallet) – 10 min

1. Maak een account op **dashboard.privy.io** en maak een app aan.
2. **Login methods**: zet **Email**, **Google** en **Apple** aan.
3. **Embedded wallets → Solana**: aanzetten. "Create on login" mag aan of uit (de app regelt het zelf).
4. **App settings → Clients** (soms "App clients"): voeg een client toe voor iOS/Android met:
   - Bundle ID / package name: `app.orbit.wallet`
   - URL scheme: `orbit`
5. Kopieer de **App ID** en de **Client ID** naar `.env`:
   ```
   EXPO_PUBLIC_PRIVY_APP_ID=...
   EXPO_PUBLIC_PRIVY_CLIENT_ID=...
   ```
6. Kopieer ook het **App secret** (Settings → Basics). Dat gaat NIET in `.env` maar in stap 4.

---

## 2. Helius (blockchain-data) – 5 min

1. Account op **dashboard.helius.dev**. De gratis tier is genoeg om te beginnen.
2. Kopieer je **API key**. Die gaat in stap 4, niet in de app.

## 3. Birdeye (charts en marktdata, optioneel) – 5 min

1. Account op **bds.birdeye.so** en kopieer de API key.
2. Sla je dit over? Dan gebruikt de app automatisch **Jupiter Price API** (met Jupiter-key, zie hieronder) en
   **DexScreener** voor prijzen, en **GeckoTerminal** voor de grafieken. Alles werkt dan, alleen met wat lagere limieten.

### Jupiter-key (aanbevolen, gratis) – 3 min

1. Maak een key op **portal.jup.ag** (de gratis tier is genoeg om te beginnen).
2. Zet hem in `supabase/.env` als `JUPITER_API_KEY`. Niet in de app-`.env`.
3. Swaps lopen dan via je eigen Supabase-functie `jupiter` met jouw limiet, en prijzen van kleine tokens komen van Jupiter.
   Zonder key roept de app Jupiter zelf keyless aan; dat werkt, maar met een lage limiet (ongeveer 1 verzoek per 2 s per toestel).

### Staking-rendement

Het rendement op het stake-scherm is echt: de server rekent het uit de JupSOL-stake-pool op de chain (groei van de
wisselkoers JupSOL→SOL over het laatste tijdvak). Heb je een Sanctum-key, zet die dan als `SANCTUM_API_KEY`; dan
gebruikt de server Sanctums gemiddelde over meerdere tijdvakken. Op devnet bestaat JupSOL niet en toont de app geen percentage.

---

## 4. Supabase (backend) – 15 min

1. Maak een project aan op **supabase.com** (regio Frankfurt is prima).
2. **Settings → API**: kopieer de **Project URL** en de **anon / publishable key** naar `.env`:
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=...
   ```
3. Maak de geheime instellingen aan:
   ```bash
   cp supabase/.env.example supabase/.env
   ```
   Vul in `supabase/.env` in: `HELIUS_API_KEY`, `BIRDEYE_API_KEY` (mag leeg), `PRIVY_APP_ID`, `PRIVY_APP_SECRET`, en
   `SOLANA_CLUSTER=devnet`.
4. Zet alles live (database, functies, secrets) met één commando. `xxxx` is het stuk uit je Supabase-URL:
   ```bash
   npm run deploy:supabase -- xxxx
   ```
   Je browser vraagt één keer om in te loggen bij Supabase.

**Check:** in Supabase → Edge Functions staan 8 functies (`rpc`, `portfolio`, `activity`, `nfts`, `market`,
`profile`, `helius-webhook`, `waitlist`) en in Table Editor staan `profiles`, `contacts`, `push_tokens` en `waitlist`.

Zet daarna de wachtlijst van de landingspagina aan. In `website/config.js`:
   ```
   window.ORBIT = {
     waitlistEndpoint: "https://xxxx.supabase.co/functions/v1/waitlist",
     supabaseAnonKey: "...",
   };
   ```
   De anon key is dezelfde als `EXPO_PUBLIC_SUPABASE_ANON_KEY`. Daarna staat een inschrijving in de tabel `waitlist`.

---

## 5. Development build op je telefoon – 20 min (wachten op de build)

Privy, de QR-scanner en Face ID gebruiken native code. Die zit **niet** in Expo Go, dus je hebt één keer een eigen
"development build" nodig.

```bash
npx eas-cli@latest login
npx eas-cli@latest init          # koppelt het project aan je Expo-account
npm run build:dev                # kies iOS of Android
```
- **Android**: download de .apk via de link en installeer hem.
- **iPhone**: je hebt een Apple Developer-account nodig (€99 per jaar). EAS vraagt je om je toestel te registreren.

Daarna start je de app altijd zo:
```bash
npx expo start --dev-client
```
en open je de **Orbit**-app op je telefoon (dus niet Expo Go).

**Check:** inloggen met e-mail werkt, er verschijnt "Je wallet wordt aangemaakt…" en daarna Home met € 0,00 en
"DEVNET" naast je adres.

---

## 6. Testen op devnet (gratis nepgeld)

1. Tik op je adres bovenaan Home, dan staat het gekopieerd.
2. Ga naar **faucet.solana.com**, kies Devnet, plak je adres en vraag 1 SOL aan.
3. Trek Home omlaag om te verversen. Je ziet nu 1 SOL (de koers is op devnet niet echt).
4. Test **Versturen** naar een tweede account (log in met een ander e-mailadres op een ander toestel, of gebruik een
   devnet-adres van iemand anders). Op Bevestigen zie je de simulatie: "SOL eruit (incl. kosten)".
5. Test **Ontvangen**, **Activiteit**, **@username** (Instellingen) en **Adresboek**.

> **Swappen en staken werken niet op devnet**, want Jupiter bestaat alleen op mainnet. De app laat dat zelf zien.

---

## 7. Pushmeldingen bij ontvangen geld (optioneel)

1. Helius-dashboard → **Webhooks** → New webhook:
   - Type: **Enhanced**, transaction types: **Any** (of TRANSFER + SWAP)
   - Network: hetzelfde als `SOLANA_CLUSTER`
   - URL: `https://xxxx.supabase.co/functions/v1/helius-webhook`
   - Auth header: verzin een lange willekeurige tekst
   - Account addresses: vul voorlopig je eigen wallet-adres in (de app voegt nieuwe gebruikers automatisch toe)
2. Zet in `supabase/.env` `HELIUS_WEBHOOK_ID` (staat in de webhook-URL in Helius) en `HELIUS_WEBHOOK_SECRET`
   (je verzonnen auth header). Upload ze opnieuw: `npx supabase secrets set --env-file supabase/.env`
3. Pushmeldingen werken alleen in een build na `eas init` (stap 5). Sta meldingen toe als de app erom vraagt.

---

## 8. Naar mainnet (echt geld)

1. `.env`: `EXPO_PUBLIC_SOLANA_CLUSTER=mainnet-beta`
2. `supabase/.env`: `SOLANA_CLUSTER=mainnet-beta` en upload opnieuw met `npx supabase secrets set --env-file supabase/.env`
3. Pas de Helius-webhook aan naar mainnet (als je die gebruikt).
4. **Swap-fee instellen:**
   - Zet je eigen wallet-adres in `EXPO_PUBLIC_JUPITER_FEE_WALLET`.
   - Een fee wordt alleen gerekend als die wallet een **token-account** heeft voor de token die de gebruiker ontvangt.
     Anders slaat de app de fee over, zodat de swap niet faalt. Zorg dus dat je fee-wallet wat USDC, USDT en JUP heeft
     gehad (dan bestaan die accounts) en een **wSOL**-account (wrap eenmalig een klein beetje SOL in bijvoorbeeld
     Phantom of Jupiter).
   - Check in de Jupiter-docs (dev.jup.ag) welk deel van de fee Jupiter zelf inhoudt.
5. Test eerst met **kleine bedragen**: €5 swappen, €5 versturen.

---

## 9. Klaar maken voor de stores

1. **Voorwaarden en privacyverklaring:** maak ze af vanuit `docs/voorwaarden-concept.md` en `docs/privacy-concept.md`
   (laat ze nakijken), publiceer ze op een vaste URL (bijvoorbeeld een Notion- of GitHub Pages-pagina) en vul in `.env`:
   `EXPO_PUBLIC_TERMS_URL`, `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_SUPPORT_EMAIL`.
   Gebruikers moeten na de eerste login akkoord geven. Wijzig je de voorwaarden, verhoog dan `TERMS_VERSION` in
   `src/config.ts`: dan vraagt de app iedereen opnieuw akkoord.
2. **Foutmonitoring:** maak een gratis project aan op **sentry.io** (platform React Native) en zet de DSN in
   `EXPO_PUBLIC_SENTRY_DSN`. Leeg laten = uit.
3. **Testaccount en review-tekst:** zie `docs/STORE-REVIEW.md`.

**Beveiliging die al aan staat:** elke backend-functie eist een geldige Privy-login en heeft een limiet per gebruiker
per minuut (RPC 300, versturen 120, saldo/activiteit 30, NFT's 20, markt 90, profiel 40). Vreemden kunnen zo je
Helius-tegoed niet opmaken. De limieten staan in `supabase/functions/*/index.ts` (`guard(req, naam, max)`).
De controle faalt dicht: ontbreekt `PRIVY_APP_ID` in de Supabase-secrets, dan weigert elke functie (503). Is de
database even weg, dan geldt een strengere noodlimiet per function-instance in plaats van géén limiet.

---

## Wat als het niet werkt?

| Probleem | Oorzaak / oplossing |
|---|---|
| App crasht direct in Expo Go met Privy-key in `.env` | Privy heeft een development build nodig (stap 5). Expo Go werkt alleen in demo. |
| "Inloggen mislukt" bij Google/Apple | Check in Privy of de client met bundle ID `app.orbit.wallet` en scheme `orbit` bestaat (stap 1.4). |
| Home blijft laden / "Externe dienst gaf fout" | Check `HELIUS_API_KEY` in Supabase-secrets en de logs: Supabase → Edge Functions → portfolio → Logs. |
| "Server mist instelling X" | Die secret staat niet in Supabase. Vul `supabase/.env` aan en upload opnieuw. |
| "Server is niet goed ingesteld (login ontbreekt)" | `PRIVY_APP_ID` staat niet als Supabase-secret. Zet hem en upload opnieuw. |
| "Sessie verlopen" bij username of adresboek | `PRIVY_APP_ID` of `PRIVY_APP_SECRET` in Supabase klopt niet. |
| Chart leeg | Token heeft geen pool op GeckoTerminal (heel nieuw of illiquide), of GeckoTerminal-limiet (30/min) geraakt. Met een Birdeye-key is dit stabieler. |
| "Jupiter is even druk" bij swappen | Keyless limiet geraakt. Zet `JUPITER_API_KEY` in Supabase en deploy de functie `jupiter`. |
| "Te veel verzoeken" | Rate limit geraakt. Normaal gebruik haalt dit niet; verhoog anders de limiet in `guard(...)`. |
| Alles "Niet ingelogd" terwijl je Supabase wel invulde | De backend eist een Privy-login. Zonder Privy App ID in `.env` werkt de backend dus niet (laat dan Supabase leeg voor demo). Vul beide in. |
| Saldo op devnet € 0 terwijl je SOL hebt | Klopt, devnet-SOL heeft geen prijs. Het aantal SOL moet wel kloppen. |

## Wat (nog) niet kan
- **Account verwijderen = wallet weg**: de app waarschuwt en stuurt eerst naar Versturen als er nog saldo is.
- **Privésleutel exporteren**: de Privy Expo-SDK biedt dat (nog) niet in de app. De sleutel is herstelbaar door
  opnieuw in te loggen.
- **Compressed of programmable NFT's versturen**: alleen gewone NFT's. De app zegt het als iets niet kan.
- **Winst/verlies (PnL) en gemiddelde aankoopprijs**: staan in het plan voor fase 4.
- **Fase 4 en 5** (Ethereum/Base, whale alerts, browserextensie, perps, audit) zijn niet gebouwd.
