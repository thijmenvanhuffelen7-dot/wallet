# Orbit – Solana-wallet (Expo)

Lees ook `AGENTS.md` (Expo-regels: gebruik `npx expo install`, check de versioned docs voor SDK 58)
en `SETUP.md` (hoe je alle accounts koppelt).

## Wat dit is
Self-custody Solana-wallet voor iOS en Android. Werknaam **Orbit**. Login met Google/Apple/e-mail
via **Privy** (embedded Solana-wallet), data via **Helius**, prijzen via **Birdeye** (fallback DexScreener),
swaps via **Jupiter** met eigen platform-fee, backend **Supabase** (Edge Functions + Postgres).

## Status
Fase 1, 2 en het grootste deel van 3 zijn gebouwd. Zonder keys in `.env` draait alles in **demo-modus**
(mockdata uit `src/mock.ts`, demo-login). Met keys is het echt.
- `hasPrivy` (src/config.ts): echte login + ondertekenen, anders demo-login
- `hasBackend`: echte data via Supabase, anders mockdata
- `isDemo` = één van beide ontbreekt → transacties worden niet echt verstuurd

## Structuur
```
index.ts                 entry: polyfills (Buffer, Privy-crypto) → expo-router
metro.config.js          `jose` → browser-build (nodig voor Privy)
plugins/withLocalXcode.js  prebuild: Node-pad + Sentry-upload uit voor Xcode; ORBIT_APPLE_PERSONAL_TEAM / ORBIT_IOS_BUNDLE_ID
app/                     Expo Router routes
  index.tsx              1  Welkom (Google/Apple/e-mail)
  login.tsx              2  E-mailcode
  (main)/_layout.tsx        avatar + pills, zoekbalk + +-knop; wacht op wallet-aanmaak; registreert push
  (main)/home.tsx        3  Home (saldo, tokens, spam verborgen, staking-kaart)
  token/[mint].tsx       4  Tokendetail (formSheet, candles, marktdata)
  send.tsx               5  Versturen (adres/@naam/contact/QR, ook NFT via ?nft=)
  confirm.tsx            6  Bevestigen (bouwt tx, simuleert, ondertekent)
  success.tsx            7  Gelukt (gedeeld door versturen/swap/stake)
  receive.tsx            8  Ontvangen
  swap.tsx               9  Swap (Jupiter quote → review-sheet met simulatie → versturen)
  (main)/activity.tsx   10  Activiteit
  (main)/trade.tsx      11  Ontdekken
  nfts.tsx              12  NFT's
  nft/[id].tsx          13  NFT-detail
  settings.tsx          14  Instellingen
  search.tsx, stake.tsx, username.tsx, contacts.tsx
  terms.tsx                 voorwaarden + risico's accepteren (gate in (main)/_layout via termsKey(user.id))
  delete-account.tsx        account + Privy-gebruiker verwijderen (Apple 5.1.1(v)); waarschuwt bij saldo
src/
  auth.tsx / auth-privy.tsx   useAuth(): interface + demo- en Privy-implementatie
  api/hooks.ts                react-query hooks; kiezen zelf tussen backend en mock
  lib/backend.ts              callFn(name, body, {auth}) → Supabase Edge Function (+ Privy token)
  lib/solana.ts               Connection via RPC-proxy, buildTransfer, sendSigned, confirm (polling)
  lib/simulate.ts             simulateTransaction → balanswijzigingen, onbekende programma's, drain-check
  lib/jupiter.ts              quote + swap-tx + fee-account-check (via server-proxy als die een key heeft)
  lib/tx.ts                   useSendTransaction(): biometrie → Privy sign → versturen
  lib/push.ts                 Expo push token registreren
  components/OrbitLogo.tsx    het uil-logo (bron: assets/logo.svg)
  tokenLogos.ts               echte logo's van bekende tokens (assets/tokens/, alleen op exact mint-adres);
                              TokenIcon: gebundeld logo → metadata-logo → letter
  sentry.ts                   Sentry-init (alleen met DSN), scrubt adressen, reportError()
  query.ts                    QueryClient, cache op schijf (alleen publieke chain-data), AppState-pauze,
                              useManualRefresh, refreshAfterTx
  components/QrCode.tsx       eigen QR (qrcode-generator); géén react-native-qrcode-svg (trekt CSS-parser mee)
  settings.tsx                valuta, biometrie, spam verbergen, saldo verbergen (SecureStore)
  types.ts                    gedeelde types (zelfde vorm als backend-JSON)
  theme.ts                    ALLE kleuren/fonts. Nooit losse hex-codes in schermen.
supabase/
  migrations/                 profiles, contacts, push_tokens (RLS aan, alleen service role)
  functions/_shared/          http, helius, market (Birdeye/DexScreener), privy (JWT), db,
                              guard (Privy-login verplicht + rate limit via rate_limit_hit() in Postgres)
  functions/rpc               JSON-RPC proxy naar Helius (allowlist van methodes)
  functions/jupiter           proxy naar Jupiter Swap API v1 met JUPITER_API_KEY (503 NO_KEY → app gaat keyless direct)
  functions/portfolio|activity|nfts|market|profile|helius-webhook
  functions/_shared/staking   echte JupSOL-APY uit de stake pool (of Sanctum met SANCTUM_API_KEY)
```

## Designregels
- Achtergrond `#000000`, kaarten `#121214` met rand `#1F1F24`, hoeken 26 px
- Accent `#FF7A1A` (oranje, uit het uil-logo) (actieve tab, primaire knop, +-knop, links), tekst erop `#0A0A0A`
- Tekst `#FFFFFF`, secundair `#8F8F98`; winst `#5BD86A`, verlies `#FF5A4E`
- Inter: saldo 62 extrabold, koppen 26 extrabold, lijsten 18; knoppen = pills 56 px
- **Niet**: Phantom-logo's/teksten, gloed, sparkles, gradients, emoji's, verzonnen cijfers (zoals 'kijkers'),
  labels boven koppen en marketingclichés. Teksten nuchter en concreet.
- UI-tekst Nederlands; bedragen via `formatEur` / `formatAmount` (volgt valuta-instelling)

## Beveiliging – harde regels
- Nooit private keys of geheime API-keys in app-code of `EXPO_PUBLIC_*`. Helius/Birdeye/Privy-secret
  staan als Supabase-secret (`supabase/.env`, niet in git).
- Ondertekenen gaat altijd via Privy (`useAuth().signTransaction`), via `useSendTransaction()`.
- Elke transactie wordt eerst gesimuleerd en het resultaat getoond vóór ondertekenen.
- Edge Functions die gebruikersdata schrijven verifiëren het Privy access token (`x-privy-token`) en halen het
  wallet-adres bij Privy op; vertrouw nooit een adres dat de app meestuurt.
- Test op **devnet**; Jupiter (swap/stake) werkt alleen op mainnet.
- Elke Edge Function begint met `guard(req, naam, maxPerMinuut)` (behalve `helius-webhook`, die checkt zijn
  eigen secret). De app stuurt het Privy-token mee in `callFn` én in de RPC-`fetch` van `getConnection()`.
- `guard()` faalt dicht: zonder `PRIVY_APP_ID` → 503 (alleen `ALLOW_ANONYMOUS=true` lokaal zet login uit); DB weg →
  noodlimiet in geheugen. Niet terugdraaien naar fail-open.
- `simulate()` meldt ook eigenaarswissel van token-accounts (als verlies) en Approve/close-authority (`grantsAccess`).
- CI (`.github/workflows/ci.yml`) draait typecheck, lint, Jest, Deno-tests en `scripts/check-secrets.sh`.
- Voorwaarden inhoudelijk gewijzigd → `TERMS_VERSION` in `src/config.ts` verhogen.
- Docs voor livegang: `docs/STORE-REVIEW.md`, `docs/voorwaarden-concept.md`, `docs/privacy-concept.md` (concepten).

## Performance-regels
- Fonts per gewicht importeren (`@expo-google-fonts/inter/400Regular`), nooit het hoofdpakket (bundelt alle 18).
- Afbeeldingen via `expo-image` met `cachePolicy="memory-disk"`.
- Lange lijsten via `FlatList` met gememoiseerde rijen; pull-to-refresh via `useManualRefresh`.
- Na een transactie `refreshAfterTx()` aanroepen; server-cache voor saldo/activiteit is 3 s.
- Transacties: compute-limiet krap houden (SOL 5k, SPL 50k, Token-2022 200k), `sendSigned` zendt opnieuw uit
  tot bevestiging; transacties ouder dan `TX_MAX_AGE_MS` opnieuw bouwen vóór ondertekenen.

## Commando's
```
npm install && npm run setup     # .env aanmaken + check
npx expo start --go              # demo in Expo Go
npx expo start --dev-client      # met development build (Privy, camera, Face ID)
npm run typecheck
npm run lint                     # ESLint (expo), 0 waarschuwingen toegestaan
npm test                         # Jest (jest-expo): src/**/__tests__
npm run test:functions           # Deno-tests Edge Functions (deno nodig)
npm run check                    # typecheck + lint + test (zelfde als CI)
npm run build:dev                # EAS development build
npx expo prebuild -p ios --clean # ios/ + Orbit.xcworkspace voor Xcode (zie docs/XCODE.md)
npm run deploy:supabase -- <ref> # database + functies + secrets live
```
`@solana/web3.js` moet op **1.x** blijven (Privy en spl-token verwachten 1.x). `.npmrc` heeft
`legacy-peer-deps=true` vanwege Privy's peer-dependencies.
