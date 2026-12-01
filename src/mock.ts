// MOCKDATA — gebruikt in demo-modus (geen Supabase in .env) en voor web-previews.
import type { Activity, Candle, Contact, MarketToken, Nft, Portfolio, Range, Token } from './types';

export const WALLET = {
  name: 'Wallet 1',
  address: '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU',
  username: '@demo',
};

export const SOL_MINT = 'So11111111111111111111111111111111111111112';

export const tokens: Token[] = [
  { symbol: 'SOL', name: 'Solana', mint: SOL_MINT, decimals: 9, balance: 12.4821, priceEur: 182.34, change24h: 3.42, color: '#9B8CFF', isNative: true, program: 'native' },
  { symbol: 'USDC', name: 'USD Coin', mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', decimals: 6, balance: 842.5, priceEur: 0.92, change24h: 0.01, color: '#3E7BFA', program: 'spl' },
  { symbol: 'JUP', name: 'Jupiter', mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', decimals: 6, balance: 1520, priceEur: 0.84, change24h: -4.18, color: '#5BD86A', program: 'spl' },
  { symbol: 'BONK', name: 'Bonk', mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263', decimals: 5, balance: 18_250_000, priceEur: 0.0000214, change24h: 11.9, color: '#F5A524', program: 'spl' },
  { symbol: 'WIF', name: 'dogwifhat', mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm', decimals: 6, balance: 210, priceEur: 1.62, change24h: -7.65, color: '#D9A77A', program: 'spl' },
  { symbol: 'FREE', name: 'Claim airdrop at fr33-sol.xyz', mint: 'SpamMint1111111111111111111111111111111111', decimals: 0, balance: 1000, priceEur: 0, change24h: 0, color: '#444', spam: true, program: 'spl' },
];

const marketExtra: Record<string, Partial<MarketToken>> = {
  SOL: { marketCapEur: 98_400_000_000, liquidityEur: 1_200_000_000, holders: 4_100_000, volume24hEur: 3_400_000_000 },
  USDC: { marketCapEur: 55_000_000_000, liquidityEur: 900_000_000, holders: 3_200_000, volume24hEur: 2_100_000_000 },
  JUP: { marketCapEur: 1_130_000_000, liquidityEur: 38_000_000, holders: 812_000, volume24hEur: 64_000_000 },
  BONK: { marketCapEur: 1_520_000_000, liquidityEur: 22_000_000, holders: 920_000, volume24hEur: 140_000_000 },
  WIF: { marketCapEur: 1_610_000_000, liquidityEur: 31_000_000, holders: 210_000, volume24hEur: 220_000_000 },
};

export const trending: MarketToken[] = [
  { mint: '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr', symbol: 'POPCAT', name: 'Popcat', priceEur: 0.41, change24h: 24.3, viewers: 1840, marketCapEur: 402_000_000, color: '#FF7AB6' },
  { mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3', symbol: 'PYTH', name: 'Pyth Network', priceEur: 0.27, change24h: 8.1, viewers: 960, marketCapEur: 980_000_000, color: '#B07CFF' },
  { mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R', symbol: 'RAY', name: 'Raydium', priceEur: 2.85, change24h: -2.4, viewers: 712, marketCapEur: 830_000_000, color: '#5AC8FA' },
  { mint: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL', symbol: 'JTO', name: 'Jito', priceEur: 2.1, change24h: 5.6, viewers: 530, marketCapEur: 640_000_000, color: '#7FE0A7' },
  { mint: 'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE', symbol: 'ORCA', name: 'Orca', priceEur: 1.9, change24h: -6.2, viewers: 288, marketCapEur: 110_000_000, color: '#FFD166' },
];

export function mockPortfolio(): Portfolio {
  const totalEur = tokens.reduce((s, t) => s + t.balance * t.priceEur, 0);
  const change24hEur = tokens.reduce((s, t) => {
    const now = t.balance * t.priceEur;
    return s + (now - now / (1 + t.change24h / 100));
  }, 0);
  return { tokens, totalEur, change24hEur, usdPerEur: 1.08, updatedAt: Date.now() };
}

export function mockMarketToken(mint: string): MarketToken | undefined {
  const own = tokens.find((t) => t.mint === mint);
  if (own) return { ...own, ...marketExtra[own.symbol] };
  return trending.find((t) => t.mint === mint);
}

const today = new Date();
const daysAgo = (n: number, h = 12) => {
  const d = new Date(today);
  d.setDate(d.getDate() - n);
  d.setHours(h, 14, 0, 0);
  return d.toISOString();
};

export const activity: Activity[] = [
  { id: '1', kind: 'swap', date: daysAgo(0, 14), title: 'Geswapt', subtitle: '2 SOL → 396,1 USDC', amount: '+396,1 USDC', positive: true, signature: 'demo1' },
  { id: '2', kind: 'received', date: daysAgo(0, 9), title: 'Ontvangen', subtitle: 'Van 9WzD…AWWM', amount: '+1,5 SOL', positive: true, signature: 'demo2' },
  { id: '3', kind: 'sent', date: daysAgo(1, 18), title: 'Verstuurd', subtitle: 'Naar @lisa', amount: '-50 USDC', signature: 'demo3' },
  { id: '4', kind: 'swap', date: daysAgo(1, 11), title: 'Geswapt', subtitle: '100 USDC → 119 JUP', amount: '+119 JUP', positive: true, signature: 'demo4' },
  { id: '5', kind: 'sent', date: daysAgo(3, 16), title: 'Verstuurd', subtitle: 'Naar 4Nd1…mBnE', amount: '-0,25 SOL', signature: 'demo5' },
  { id: '6', kind: 'received', date: daysAgo(5, 10), title: 'Ontvangen', subtitle: 'Van @mark', amount: '+18.250.000 BONK', positive: true, signature: 'demo6' },
];

export const nfts: Nft[] = [
  { id: 'n1', name: 'Drift #2041', collection: 'Driftwood', color: '#2B3A55', floorSol: 4.2, transferable: true, traits: [{ type: 'Achtergrond', value: 'Nacht' }, { type: 'Ogen', value: 'Laser' }, { type: 'Hoed', value: 'Geen' }] },
  { id: 'n2', name: 'Drift #377', collection: 'Driftwood', color: '#55402B', floorSol: 4.2, transferable: true, traits: [{ type: 'Achtergrond', value: 'Zand' }, { type: 'Ogen', value: 'Moe' }, { type: 'Hoed', value: 'Pet' }] },
  { id: 'n3', name: 'Tidal 88', collection: 'Tidal Forms', color: '#1F4D4A', floorSol: 0.8, transferable: true, traits: [{ type: 'Vorm', value: 'Golf' }, { type: 'Kleur', value: 'Groen' }] },
  { id: 'n4', name: 'Tidal 12', collection: 'Tidal Forms', color: '#3D2B55', floorSol: 0.8, compressed: true, transferable: false, traits: [{ type: 'Vorm', value: 'Spiraal' }, { type: 'Kleur', value: 'Paars' }] },
  { id: 'n5', name: 'Pixel Pal 9', collection: 'Pixel Pals', color: '#552B33', floorSol: 0.15, transferable: true, traits: [{ type: 'Soort', value: 'Kat' }] },
  { id: 'n6', name: 'You won 5000 USDC', collection: 'Onbekend', color: '#333', spam: true, traits: [] },
];

export const contacts: Contact[] = [
  { id: 'c1', name: 'Lisa', address: '9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM' },
];

export const staking = { apy: 7.1 };

const RANGE_COUNTS: Record<Range, number> = { LIVE: 30, '1U': 40, '1D': 48, '1W': 42, '1M': 30, '1J': 52, ALLES: 60 };

/** Deterministische nep-candles zodat de chart per token hetzelfde blijft. */
export function mockCandles(seedText: string, range: Range, endPrice: number): Candle[] {
  let seed = 0;
  for (const ch of seedText + range) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
  const count = RANGE_COUNTS[range];
  const out: Candle[] = [];
  let price = endPrice;
  for (let i = 0; i < count; i++) {
    const o = price;
    const c = o * (1 + (rand() - 0.48) * 0.06);
    const h = Math.max(o, c) * (1 + rand() * 0.02);
    const l = Math.min(o, c) * (1 - rand() * 0.02);
    out.push({ t: i, o, h, l, c });
    price = c;
  }
  const f = endPrice / out[out.length - 1].c;
  return out.map((k) => ({ ...k, o: k.o * f, h: k.h * f, l: k.l * f, c: k.c * f }));
}
