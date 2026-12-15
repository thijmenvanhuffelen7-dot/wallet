// Publieke config. GEEN geheime API-keys hier: Helius/Birdeye lopen via Supabase Edge Functions.
export const config = {
  privyAppId: process.env.EXPO_PUBLIC_PRIVY_APP_ID?.trim() ?? '',
  privyClientId: process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID?.trim() ?? '',
  supabaseUrl: (process.env.EXPO_PUBLIC_SUPABASE_URL?.trim() ?? '').replace(/\/$/, ''),
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? '',
  /** Wallet-adres (owner) dat de swap-fee ontvangt. Leeg = geen fee. */
  feeWallet: process.env.EXPO_PUBLIC_JUPITER_FEE_WALLET?.trim() ?? '',
  /** 50 bps = 0,5% platform-fee op swaps. */
  platformFeeBps: Number(process.env.EXPO_PUBLIC_PLATFORM_FEE_BPS?.trim() || 50),
  cluster: ((process.env.EXPO_PUBLIC_SOLANA_CLUSTER?.trim() || 'devnet') as 'devnet' | 'mainnet-beta'),
  /**
   * Jupiter keyless (fallback als de server geen JUPITER_API_KEY heeft). lite-api wordt afgebouwd;
   * api.jup.ag werkt zonder key met een lage limiet per IP. Zet de key als Supabase-secret, niet hier.
   */
  jupiterBaseUrl: process.env.EXPO_PUBLIC_JUPITER_BASE_URL?.trim() || 'https://api.jup.ag/swap/v1',
  /** Publieke URL's van je voorwaarden en privacyverklaring (verplicht voor de stores). */
  termsUrl: process.env.EXPO_PUBLIC_TERMS_URL?.trim() ?? '',
  privacyUrl: process.env.EXPO_PUBLIC_PRIVACY_URL?.trim() ?? '',
  supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() ?? '',
  /** Sentry DSN (foutmonitoring). Leeg = uit. Een DSN is niet geheim. */
  sentryDsn: process.env.EXPO_PUBLIC_SENTRY_DSN?.trim() ?? '',
};

/** Verhoog dit als je de voorwaarden inhoudelijk wijzigt: iedereen moet dan opnieuw akkoord geven. */
export const TERMS_VERSION = '2026-12-1';
export const termsKey = (userId: string) => `${userId}:${TERMS_VERSION}`;

/** Echte login als er een Privy App ID is, anders demo-login. */
export const hasPrivy = config.privyAppId.length > 0;
/** Echte data als Supabase is ingesteld, anders mockdata. */
export const hasBackend = config.supabaseUrl.length > 0 && config.supabaseAnonKey.length > 0;
/** Demo-modus: geen echte transacties mogelijk. */
export const isDemo = !hasPrivy || !hasBackend;

export const explorerTx = (sig: string) =>
  `https://solscan.io/tx/${sig}${config.cluster === 'devnet' ? '?cluster=devnet' : ''}`;
export const explorerAccount = (addr: string) =>
  `https://solscan.io/account/${addr}${config.cluster === 'devnet' ? '?cluster=devnet' : ''}`;
