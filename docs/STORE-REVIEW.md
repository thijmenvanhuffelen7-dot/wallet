# App Store- en Google Play-review

## 1. Testaccount voor reviewers (Privy)

Reviewers moeten kunnen inloggen zonder jouw mailbox. Privy heeft daar een ingebouwde functie voor:

1. Privy-dashboard → jouw app → zoek **"Test accounts"** (onder User management / Authentication).
2. Zet het aan. Privy geeft je een vast **test-e-mailadres** en een vaste **6-cijferige code**.
3. Log daar zelf één keer mee in op je telefoon, zodat de wallet bestaat. Zet er **± €5 aan SOL en wat USDC** op,
   zodat de reviewer kan zien dat versturen en swappen werken.

> Staat "Test accounts" niet (meer) in het dashboard? Zoek in de Privy-docs naar "test account" of "app store review".
> Bouw géén eigen nep-login in de app: Apple keurt apps af waarvan de review-versie anders werkt dan de echte.

## 2. Review-notitie (plakken in App Store Connect → App Review Information → Notes)

```
Orbit is a self-custody Solana wallet. Users sign in with Google, Apple or email; a non-custodial
wallet is created automatically by our wallet provider (Privy). We never hold user funds or keys.

Test login: tap "Doorgaan met e-mail", enter <TEST-EMAIL>, then code <TEST-CODE>.
The test wallet holds a small balance so you can try Send, Receive and Swap.
The app is in Dutch. Main actions: "Versturen" = Send, "Ontvangen" = Receive, "+" button = Swap.

- No NFT purchases or sales happen inside the app (NFTs can only be viewed and sent).
- Swaps are routed through Jupiter (a decentralized exchange aggregator); a 0.5% fee is shown before each swap.
- Account deletion: Settings (avatar top-left) → "Account verwijderen".
```

## 3. Checklist vóór indienen

**Apple**
- [ ] Developer-account als **organisatie** (D-U-N-S). Crypto-wallets van persoonlijke accounts worden afgewezen (richtlijn 3.1.5).
- [ ] Privacy-URL en "App Privacy"-vragenlijst: e-mail (login), gebruikersnaam, wallet-adres, crashdata (als Sentry aan staat). Niet gebruikt voor tracking.
- [ ] Account verwijderen werkt (Instellingen → Account verwijderen) ✓ zit in de app.
- [ ] Eigen app-icoon (1024×1024, geen transparantie) en screenshots (6,7" en 6,5").
- [ ] Leeftijdsclassificatie: kies 17+ of 18+ (financiële/crypto-functionaliteit).

**Google Play**
- [ ] Formulier "Cryptocurrency exchanges and software wallets" invullen (Policy → App content).
- [ ] Data safety-formulier (zelfde gegevens als bij Apple).
- [ ] Doelgroep 18+; landen beperken tot NL/EU als je nog geen juridisch advies voor andere landen hebt.
- [ ] Eerst intern testen (internal testing track), daarna productie.
