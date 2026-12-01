# Orbit – Solana-wallet (Expo)

Lees ook `AGENTS.md` (Expo-regels: gebruik `npx expo install`, check de versioned docs voor SDK 58).

## Wat dit is
Self-custody Solana-wallet voor iOS en Android. Werknaam **Orbit**. Login met Google/Apple/e-mail
via **Privy** (embedded Solana-wallet), data via **Helius**, prijzen via **Birdeye/DexScreener**,
swaps via **Jupiter** met eigen platform-fee, backend **Supabase**.

## Status
Starter met alle 14 schermen op **mockdata** (`src/mock.ts`) en **nep-login** (`src/auth.tsx`).
Volgende stap: de fase-1-prompts uit het bouwplan (Privy → Helius-proxy → versturen → swaps).

## Structuur
```
app/                    Expo Router routes (elk bestand = scherm)
  index.tsx             1  Welkom
  login.tsx             2  E-mailcode
  (main)/_layout.tsx       avatar + pills Home/Trade/Activiteit, zoekbalk + +-knop (→ Swap)
  (main)/home.tsx       3  Home
  token/[symbol].tsx    4  Tokendetail (formSheet)
  send.tsx              5  Versturen
  confirm.tsx           6  Bevestigen
  success.tsx           7  Gelukt
  receive.tsx           8  Ontvangen
  swap.tsx              9  Swap (modal)
  (main)/activity.tsx  10  Activiteit
  (main)/trade.tsx     11  Ontdekken
  nfts.tsx             12  NFT's
  nft/[id].tsx         13  NFT-detail
  settings.tsx         14  Instellingen
  search.tsx               Zoeken (onderbalk)
src/
  theme.ts              ALLE kleuren, radii, fonts. Nooit losse hex-codes in schermen.
  components/ui.tsx     Button (pill 56px), Card, Pill, Header, Row, TokenIcon, CircleButton
  components/Icon.tsx   Eigen SVG-iconen
  mock.ts               Mockdata + types (Token, Activity, Nft). Houd types stabiel bij vervangen.
  auth.tsx              useAuth() – vervang implementatie door Privy, houd de interface
  send.tsx              State voor Versturen → Bevestigen → Gelukt
  config.ts             Publieke config uit EXPO_PUBLIC_* env (feeBps = 50 → 0,5%)
  format.ts             Euro/NL-getalnotatie, adresvalidatie
```

## Designregels (uit het bouwplan)
- Achtergrond `#000000`, kaarten `#121214` met rand `#1F1F24`, hoeken 26 px
- Accent `#89CFF0` (actieve tab, primaire knop, +-knop, links), tekst erop `#0A0A0A`
- Tekst `#FFFFFF`, secundair `#8F8F98`; winst `#5BD86A`, verlies `#FF5A4E`
- Inter: saldo 62 extrabold, koppen 26 extrabold, lijsten 18
- Knoppen: pills 56 px hoog, volledig rond
- **Niet**: Phantom-logo's/teksten, gloed, sparkles, verlopen/gradients
- Alle UI-tekst in het Nederlands, bedragen in `nl-NL` notatie (`formatEur`, `formatAmount`)

## Beveiliging – harde regels
- Nooit private keys of geheime API-keys in app-code of `EXPO_PUBLIC_*`. Helius/Birdeye-keys
  staan als secret in een **Supabase Edge Function** die als proxy werkt.
- Privy beheert de sleutels. Ondertekenen gaat altijd via de Privy embedded wallet.
- Test eerst op **devnet** (`EXPO_PUBLIC_SOLANA_CLUSTER=devnet`), daarna mainnet met kleine bedragen.
- Bevestigscherm toont altijd wat er uit de wallet gaat voordat er ondertekend wordt.

## Commando's
```
npm install && npm run setup   # .env aanmaken
npx expo start                 # Expo Go / dev build
npm run typecheck              # tsc --noEmit
```
Let op: Privy en expo-camera-scannen vereisen een **development build** (`npx expo run:ios|android`
of `eas build --profile development`); Expo Go is genoeg voor de mock-starter.
