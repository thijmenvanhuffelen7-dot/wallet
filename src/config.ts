// Publieke config. GEEN API-keys hier: Helius/Birdeye lopen via een Supabase Edge Function.
export const config = {
  privyAppId: process.env.EXPO_PUBLIC_PRIVY_APP_ID ?? '',
  privyClientId: process.env.EXPO_PUBLIC_PRIVY_CLIENT_ID ?? '',
  supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
  supabaseAnonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  /** Wallet-adres dat de swap-fee ontvangt (Jupiter referral / fee account). */
  feeAccount: process.env.EXPO_PUBLIC_JUPITER_FEE_ACCOUNT ?? '',
  /** 50 bps = 0,5% platform-fee op swaps. */
  platformFeeBps: 50,
  cluster: (process.env.EXPO_PUBLIC_SOLANA_CLUSTER ?? 'devnet') as 'devnet' | 'mainnet-beta',
};
