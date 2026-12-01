// MOCKDATA — alles hier wordt in fase 1/2 vervangen door Helius, Birdeye en Jupiter.
// Houd de types stabiel, dan hoeven de schermen niet te veranderen.

export type Token = {
  symbol: string;
  name: string;
  mint: string;
  balance: number;
  priceEur: number;
  change24h: number; // procent
  color: string; // kleur van het letter-icoon (geen echte logo's in de mockups)
  avgBuyEur?: number;
  marketCapEur?: number;
  liquidityEur?: number;
  holders?: number;
  volume24hEur?: number;
};

export type Activity = {
  id: string;
  kind: 'sent' | 'received' | 'swap';
  date: string; // ISO
  title: string;
  subtitle: string;
  amount: string;
  positive?: boolean;
  signature: string;
};

export type Nft = {
  id: string;
  name: string;
  collection: string;
  color: string;
  traits: { type: string; value: string }[];
  floorSol: number;
};

export type Trending = {
  symbol: string;
  name: string;
  priceEur: number;
  change24h: number;
  viewers: number;
  marketCapEur: number;
  color: string;
};

export const WALLET = {
  name: 'Wallet 1',
  address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
  username: '@thijmen',
};

export const SOL_MINT = 'So11111111111111111111111111111111111111112';

export const tokens: Token[] = [
  { symbol: 'SOL', name: 'Solana', mint: SOL_MINT, balance: 12.4821, priceEur: 182.34, change24h: 3.42, color: '#9B8CFF', avgBuyEur: 141.2, marketCapEur: 98_400_000_000, liquidityEur: 1_200_000_000, holders: 4_100_000, volume24hEur: 3_400_000_000 },
  { symbol: 'USDC', name: 'USD Coin', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', balance: 842.5, priceEur: 0.92, change24h: 0.01, color: '#3E7BFA', avgBuyEur: 0.92, marketCapEur: 55_000_000_000, liquidityEur: 900_000_000, holders: 3_200_000, volume24hEur: 2_100_000_000 },
  { symbol: 'JUP', name: 'Jupiter', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', balance: 1520, priceEur: 0.84, change24h: -4.18, color: '#5BD86A', avgBuyEur: 0.97, marketCapEur: 1_130_000_000, liquidityEur: 38_000_000, holders: 812_000, volume24hEur: 64_000_000 },
  { symbol: 'BONK', name: 'Bonk', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', balance: 18_250_000, priceEur: 0.0000214, change24h: 11.9, color: '#F5A524', avgBuyEur: 0.000018, marketCapEur: 1_520_000_000, liquidityEur: 22_000_000, holders: 920_000, volume24hEur: 140_000_000 },
  { symbol: 'WIF', name: 'dogwifhat', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', balance: 210, priceEur: 1.62, change24h: -7.65, color: '#D9A77A', avgBuyEur: 2.1, marketCapEur: 1_610_000_000, liquidityEur: 31_000_000, holders: 210_000, volume24hEur: 220_000_000 },
];

export const trending: Trending[] = [
  { symbol: 'POPCAT', name: 'Popcat', priceEur: 0.41, change24h: 24.3, viewers: 1840, marketCapEur: 402_000_000, color: '#FF7AB6' },
  { symbol: 'PYTH', name: 'Pyth Network', priceEur: 0.27, change24h: 8.1, viewers: 960, marketCapEur: 980_000_000, color: '#B07CFF' },
  { symbol: 'RAY', name: 'Raydium', priceEur: 2.85, change24h: -2.4, viewers: 712, marketCapEur: 830_000_000, color: '#5AC8FA' },
  { symbol: 'JTO', name: 'Jito', priceEur: 2.1, change24h: 5.6, viewers: 530, marketCapEur: 640_000_000, color: '#7FE0A7' },
  { symbol: 'ORCA', name: 'Orca', priceEur: 1.9, change24h: -6.2, viewers: 288, marketCapEur: 110_000_000, color: '#FFD166' },
];

const today = new Date();
const daysAgo = (n: number, h = 12) => {
  const d = new Date(today);
  d.setDate(d.getDate() - n);
  d.setHours(h, 14, 0, 0);
  return d.toISOString();
};

export const activity: Activity[] = [
  { id: '1', kind: 'swap', date: daysAgo(0, 14), title: 'Geswapt', subtitle: '2 SOL → 396,1 USDC', amount: '+396,1 USDC', positive: true, signature: '5h3k…' },
  { id: '2', kind: 'received', date: daysAgo(0, 9), title: 'Ontvangen', subtitle: 'Van 9WzD…AWWM', amount: '+1,5 SOL', positive: true, signature: '3jQe…' },
  { id: '3', kind: 'sent', date: daysAgo(1, 18), title: 'Verstuurd', subtitle: 'Naar @lisa', amount: '-50 USDC', signature: '2pLm…' },
  { id: '4', kind: 'swap', date: daysAgo(1, 11), title: 'Geswapt', subtitle: '100 USDC → 119 JUP', amount: '+119 JUP', positive: true, signature: '4xRt…' },
  { id: '5', kind: 'sent', date: daysAgo(3, 16), title: 'Verstuurd', subtitle: 'Naar 4Nd1…mBnE', amount: '-0,25 SOL', signature: '1aBc…' },
  { id: '6', kind: 'received', date: daysAgo(5, 10), title: 'Ontvangen', subtitle: 'Van @mark', amount: '+18.250.000 BONK', positive: true, signature: '6tYu…' },
];

export const nfts: Nft[] = [
  { id: 'n1', name: 'Drift #2041', collection: 'Driftwood', color: '#2B3A55', floorSol: 4.2, traits: [{ type: 'Achtergrond', value: 'Nacht' }, { type: 'Ogen', value: 'Laser' }, { type: 'Hoed', value: 'Geen' }] },
  { id: 'n2', name: 'Drift #377', collection: 'Driftwood', color: '#55402B', floorSol: 4.2, traits: [{ type: 'Achtergrond', value: 'Zand' }, { type: 'Ogen', value: 'Moe' }, { type: 'Hoed', value: 'Pet' }] },
  { id: 'n3', name: 'Tidal 88', collection: 'Tidal Forms', color: '#1F4D4A', floorSol: 0.8, traits: [{ type: 'Vorm', value: 'Golf' }, { type: 'Kleur', value: 'Groen' }] },
  { id: 'n4', name: 'Tidal 12', collection: 'Tidal Forms', color: '#3D2B55', floorSol: 0.8, traits: [{ type: 'Vorm', value: 'Spiraal' }, { type: 'Kleur', value: 'Paars' }] },
  { id: 'n5', name: 'Pixel Pal 9', collection: 'Pixel Pals', color: '#552B33', floorSol: 0.15, traits: [{ type: 'Soort', value: 'Kat' }] },
];

export const staking = { apy: 7.1, stakedSol: 0, rewardsEur: 0 };

export function findToken(symbol: string): Token | Trending | undefined {
  return tokens.find((t) => t.symbol === symbol) ?? trending.find((t) => t.symbol === symbol);
}

export function totalBalanceEur(list: Token[] = tokens): number {
  return list.reduce((sum, t) => sum + t.balance * t.priceEur, 0);
}

/** Winst over 24u in euro, op basis van 24u-verandering per token. */
export function change24hEur(list: Token[] = tokens): number {
  return list.reduce((sum, t) => {
    const now = t.balance * t.priceEur;
    const before = now / (1 + t.change24h / 100);
    return sum + (now - before);
  }, 0);
}

export type Candle = { o: number; h: number; l: number; c: number };

/** Deterministische nep-candles zodat de chart per token hetzelfde blijft. */
export function mockCandles(seedText: string, count: number, start: number): Candle[] {
  let seed = 0;
  for (const ch of seedText) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const out: Candle[] = [];
  let price = start;
  for (let i = 0; i < count; i++) {
    const o = price;
    const c = o * (1 + (rand() - 0.48) * 0.06);
    const h = Math.max(o, c) * (1 + rand() * 0.02);
    const l = Math.min(o, c) * (1 - rand() * 0.02);
    out.push({ o, h, l, c });
    price = c;
  }
  return out;
}
