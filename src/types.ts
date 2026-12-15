// Gedeelde types tussen app, mockdata en de Supabase Edge Functions (zelfde vorm als de JSON-responses).

export type Token = {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  balance: number;
  priceEur: number;
  change24h: number; // procent
  logo?: string | null;
  /** Kleur voor het letter-icoon als er geen logo is */
  color: string;
  /** Heuristiek: waarschijnlijk spam/airdrop-scam */
  spam?: boolean;
  isNative?: boolean;
  /** Token-2022 of klassiek SPL */
  program?: 'spl' | 'token2022' | 'native';
};

export type Portfolio = {
  tokens: Token[];
  totalEur: number;
  change24hEur: number;
  usdPerEur: number;
  updatedAt: number;
};

export type Activity = {
  id: string;
  kind: 'sent' | 'received' | 'swap' | 'other';
  date: string; // ISO
  title: string;
  subtitle: string;
  amount: string;
  positive?: boolean;
  signature: string;
  failed?: boolean;
};

export type ActivityPage = { items: Activity[]; next: string | null };

export type StakingApy = {
  mint: string;
  /** Procent per jaar, bv. 7.4 */
  apy: number;
  source: 'sanctum' | 'onchain' | 'demo';
  epoch?: number;
  updatedAt: number;
};

export type Nft = {
  id: string; // asset id / mint
  name: string;
  collection: string;
  image?: string | null;
  color: string;
  traits: { type: string; value: string }[];
  floorSol?: number | null;
  compressed?: boolean;
  /** Alleen gewone (niet-programmable, niet-compressed) NFT's kunnen we nu versturen */
  transferable?: boolean;
  spam?: boolean;
};

export type MarketToken = {
  mint: string;
  symbol: string;
  name: string;
  decimals?: number | null;
  priceEur: number;
  change24h: number;
  marketCapEur?: number | null;
  liquidityEur?: number | null;
  volume24hEur?: number | null;
  holders?: number | null;
  viewers?: number | null;
  logo?: string | null;
  color: string;
};

export type Candle = { t: number; o: number; h: number; l: number; c: number };

export type Range = 'LIVE' | '1U' | '1D' | '1W' | '1M' | '1J' | 'ALLES';

export type Profile = {
  address: string;
  username: string | null;
};

export type Contact = { id: string; name: string; address: string };
