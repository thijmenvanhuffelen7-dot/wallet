# Orbit op je iPhone via Xcode

Kort stappenplan. Je hebt nodig: een Mac met Xcode (laatste versie), Node 20+, CocoaPods (`brew install cocoapods`),
je iPhone met kabel, en een Apple ID in Xcode (Xcode → Settings → Accounts).

## 1. Code en keys
```
git clone https://github.com/thijmenvanhuffelen7-dot/wallet.git && cd wallet
git checkout <branch van de integratie-PR, of de default branch na de merge>
npm install
npm run setup        # maakt .env en checkt wat ontbreekt
```
Vul in `.env` minimaal `EXPO_PUBLIC_PRIVY_APP_ID`, `EXPO_PUBLIC_PRIVY_CLIENT_ID`, `EXPO_PUBLIC_SUPABASE_URL` en
`EXPO_PUBLIC_SUPABASE_ANON_KEY` in. Zonder die keys draait de app in demo-modus (werkt ook, maar nep-data).

## 2. Secrets in Supabase (eenmalig)
In `supabase/.env` (niet in git):
```
PRIVY_APP_ID=...        # zelfde App ID als in Privy, anders weigert elke functie (503)
PRIVY_APP_SECRET=...
JUPITER_API_KEY=...     # portal.jup.ag; zonder key loop je snel tegen de limiet bij swappen
```
Uploaden: `npx supabase secrets set --env-file supabase/.env` en daarna `npm run deploy:supabase -- <project-ref>`.

## 3. Heb je een betaald Apple Developer-account ($99/jaar)?
- **Ja**: niets extra's doen.
- **Nee (gratis Apple ID = "Personal Team")**: Sign in with Apple en push kunnen dan niet ondertekend worden.
  Zet dan vóór stap 4: `export ORBIT_APPLE_PERSONAL_TEAM=1`. Inloggen met Google of e-mail werkt gewoon.
  Een gratis account heeft ook een vaste bundle ID nodig die nog niemand gebruikt. Krijg je in Xcode
  "app.orbit.wallet is not available", kies dan je eigen: `export ORBIT_IOS_BUNDLE_ID=nl.<jouwnaam>.orbit`.
  Zet diezelfde bundle ID ook in Privy (App settings → Clients), anders mislukt het inloggen.

## 4. Xcode-project maken
```
npx expo prebuild --platform ios --clean   # maakt ios/ en draait pod install
```
Mislukt de pod install? `cd ios && pod install --repo-update && cd ..`.

## 5. Openen en ondertekenen
```
open ios/Orbit.xcworkspace      # altijd .xcworkspace, nooit .xcodeproj
```
In Xcode: klik links op **Orbit** → target **Orbit** → **Signing & Capabilities** → vink
"Automatically manage signing" aan en kies je **Team**.

## 6. Op je iPhone draaien
1. iPhone met kabel aan de Mac, vertrouw de computer. Zet op de iPhone **Ontwikkelaarsmodus** aan
   (Instellingen → Privacy en beveiliging → Ontwikkelaarsmodus, iPhone herstart).
2. Start in de projectmap de bundler: `npx expo start --dev-client` (laat dit draaien; Mac en iPhone op hetzelfde wifi).
3. Kies bovenin Xcode je iPhone als doel en druk op ▶ (Run).
4. Gratis account: de eerste keer op de iPhone naar Instellingen → Algemeen → VPN en apparaatbeheer → je Apple ID → Vertrouw.

Een build die zonder Mac/Metro werkt: in Xcode Product → Scheme → Edit Scheme → Run → Build Configuration = Release.

## Goed om te weten
- `ios/` staat niet in git; na wijzigingen in `app.json` of nieuwe native pakketten opnieuw `npx expo prebuild --clean`.
- `plugins/withLocalXcode.js` zet bij prebuild het pad naar Node vast (Xcode vindt Homebrew/nvm-Node anders niet)
  en zet Sentry-uploads uit zolang er geen `SENTRY_AUTH_TOKEN` is.
- Testen op devnet. Swappen en staken (Jupiter) werken alleen op mainnet.
- "Command PhaseScriptExecution failed": kijk in `ios/.xcode.env.local` of `NODE_BINARY` naar een bestaand pad wijst
  (`which node`), of draai prebuild opnieuw.
