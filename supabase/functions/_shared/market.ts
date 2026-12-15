// Marktdata: Birdeye (als BIRDEYE_API_KEY gezet is), anders Jupiter Price API (als JUPITER_API_KEY gezet is)
// en DexScreener (gratis, geen key). Grafieken zonder Birdeye via GeckoTerminal (gratis OHLCV).
// Veldnamen van Birdeye verschillen per endpoint/versie; daarom lezen we defensief met pick().
import { cached, colorFor, eurPerUsd, fetchJson } from './http.ts';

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

type Obj = Record<string, unknown>;
function pick(o: Obj | undefined | null, ...keys: string[]): number | null {
  if (!o) return null;
  for (const k of keys) {
    const v = o[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string' && v !== '' && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}
function pickStr(o: Obj | undefined | null, ...keys: string[]): string | null {
  if (!o) return null;
  for (const k of keys) if (typeof o[k] === 'string' && o[k]) return o[k] as string;
  return null;
}

const birdeyeKey = () => Deno.env.get('BIRDEYE_API_KEY') ?? '';
export const hasBirdeye = () => birdeyeKey().length > 0;

async function birdeye<T = Obj>(path: string): Promise<T> {
  const res = await fetchJson<{ success?: boolean; data?: T }>(`https://public-api.birdeye.so${path}`, {
    headers: { 'X-API-KEY': birdeyeKey(), 'x-chain': 'solana', accept: 'application/json' },
  });
  return res.data as T;
}

async function fromBirdeyeObj(o: Obj, mintFallback?: string): Promise<MarketToken> {
  const fx = await eurPerUsd();
  const mint = pickStr(o, 'address', 'mint') ?? mintFallback ?? '';
  const usd = (k: number | null) => (k === null ? null : k * fx);
  return {
    mint,
    symbol: pickStr(o, 'symbol') ?? '?',
    name: pickStr(o, 'name') ?? pickStr(o, 'symbol') ?? mint.slice(0, 6),
    decimals: pick(o, 'decimals'),
    priceEur: usd(pick(o, 'price', 'value')) ?? 0,
    change24h: pick(o, 'priceChange24hPercent', 'price24hChangePercent', 'price_change_24h_percent', 'priceChange24h') ?? 0,
    marketCapEur: usd(pick(o, 'marketCap', 'marketcap', 'mc', 'market_cap', 'fdv')),
    liquidityEur: usd(pick(o, 'liquidity')),
    volume24hEur: usd(pick(o, 'v24hUSD', 'volume24hUSD', 'volume_24h_usd')),
    holders: pick(o, 'holder', 'holders'),
    viewers: pick(o, 'uniqueWallet24h', 'unique_wallet_24h'),
    logo: pickStr(o, 'logoURI', 'logoUri', 'logo_uri', 'logo'),
    color: colorFor(mint),
  };
}

// ---------- DexScreener fallback ----------
type DexPair = {
  chainId: string;
  pairAddress?: string;
  baseToken: { address: string; name: string; symbol: string };
  priceUsd?: string;
  priceChange?: { h24?: number };
  liquidity?: { usd?: number };
  volume?: { h24?: number };
  marketCap?: number;
  fdv?: number;
  info?: { imageUrl?: string };
};

async function fromDexPair(p: DexPair): Promise<MarketToken> {
  const fx = await eurPerUsd();
  return {
    mint: p.baseToken.address,
    symbol: p.baseToken.symbol,
    name: p.baseToken.name,
    priceEur: Number(p.priceUsd ?? 0) * fx,
    change24h: p.priceChange?.h24 ?? 0,
    marketCapEur: (p.marketCap ?? p.fdv ?? 0) * fx || null,
    liquidityEur: (p.liquidity?.usd ?? 0) * fx || null,
    volume24hEur: (p.volume?.h24 ?? 0) * fx || null,
    holders: null,
    logo: p.info?.imageUrl ?? null,
    color: colorFor(p.baseToken.address),
  };
}

/** Beste (meest liquide) Solana-pair per base-token. */
function bestPairs(pairs: DexPair[]): DexPair[] {
  const map = new Map<string, DexPair>();
  for (const p of pairs) {
    if (p.chainId !== 'solana') continue;
    const cur = map.get(p.baseToken.address);
    if (!cur || (p.liquidity?.usd ?? 0) > (cur.liquidity?.usd ?? 0)) map.set(p.baseToken.address, p);
  }
  return Array.from(map.values());
}

// ---------- Publieke functies ----------

export function overview(mint: string): Promise<MarketToken | null> {
  return cached(`ov:${mint}`, 30_000, async () => {
    if (hasBirdeye()) {
      const d = await birdeye<Obj>(`/defi/token_overview?address=${mint}`);
      return d ? fromBirdeyeObj(d, mint) : null;
    }
    const r = await fetchJson<{ pairs?: DexPair[] }>(`https://api.dexscreener.com/latest/dex/tokens/${mint}`);
    const best = bestPairs(r.pairs ?? []).find((p) => p.baseToken.address === mint);
    return best ? fromDexPair(best) : null;
  });
}

type Price = { priceEur: number; change24h: number };

const jupiterKey = () => Deno.env.get('JUPITER_API_KEY') ?? '';

/** Jupiter Price API v3: max 50 mints per verzoek. Alleen met key (zonder key max 0,5 verzoek/s per IP). */
async function jupiterPrices(mints: string[], fx: number, out: Record<string, Price>) {
  for (let i = 0; i < mints.length; i += 50) {
    const chunk = mints.slice(i, i + 50);
    const d = await fetchJson<Record<string, { usdPrice?: number; priceChange24h?: number } | null>>(
      `https://api.jup.ag/price/v3?ids=${chunk.join(',')}`,
      { headers: { 'x-api-key': jupiterKey() } },
    );
    for (const [mint, o] of Object.entries(d ?? {})) {
      if (o && typeof o.usdPrice === 'number' && Number.isFinite(o.usdPrice)) {
        out[mint] = { priceEur: o.usdPrice * fx, change24h: o.priceChange24h ?? 0 };
      }
    }
  }
}

async function birdeyePrices(mints: string[], fx: number, out: Record<string, Price>) {
  for (let i = 0; i < mints.length; i += 100) {
    const chunk = mints.slice(i, i + 100);
    const d = await birdeye<Record<string, Obj | null>>(`/defi/multi_price?list_address=${chunk.join(',')}`);
    for (const [mint, o] of Object.entries(d ?? {})) {
      const price = pick(o, 'value', 'price');
      if (price !== null) out[mint] = { priceEur: price * fx, change24h: pick(o, 'priceChange24h', 'priceChange24hPercent') ?? 0 };
    }
  }
}

async function dexPrices(mints: string[], fx: number, out: Record<string, Price>) {
  for (let i = 0; i < mints.length; i += 30) {
    const chunk = mints.slice(i, i + 30);
    const r = await fetchJson<{ pairs?: DexPair[] }>(`https://api.dexscreener.com/latest/dex/tokens/${chunk.join(',')}`);
    for (const p of bestPairs(r.pairs ?? [])) {
      out[p.baseToken.address] = { priceEur: Number(p.priceUsd ?? 0) * fx, change24h: p.priceChange?.h24 ?? 0 };
    }
  }
}

/**
 * Prijs + 24u-verandering voor veel mints tegelijk (voor de portfolio).
 * Bronnen na elkaar: wat de eerste bron mist, vult de volgende aan. Zo krijgen ook kleine tokens een prijs.
 */
export function multiPrice(mints: string[]): Promise<Record<string, Price>> {
  const key = `mp:${mints.slice().sort().join(',')}`;
  return cached(key, 20_000, async () => {
    const out: Record<string, Price> = {};
    if (!mints.length) return out;
    const fx = await eurPerUsd();
    const sources: ((m: string[], fx: number, out: Record<string, Price>) => Promise<void>)[] = [];
    if (hasBirdeye()) sources.push(birdeyePrices);
    if (jupiterKey()) sources.push(jupiterPrices);
    sources.push(dexPrices);
    for (const source of sources) {
      const missing = mints.filter((m) => !out[m]);
      if (!missing.length) break;
      try {
        await source(missing, fx, out);
      } catch (e) {
        console.error('multiPrice', source.name, e);
      }
    }
    return out;
  });
}

const RANGES: Record<string, { type: string; seconds: number }> = {
  LIVE: { type: '1m', seconds: 30 * 60 },
  '1U': { type: '1m', seconds: 60 * 60 },
  '1D': { type: '15m', seconds: 24 * 3600 },
  '1W': { type: '2H', seconds: 7 * 24 * 3600 },
  '1M': { type: '12H', seconds: 30 * 24 * 3600 },
  '1J': { type: '1W', seconds: 365 * 24 * 3600 },
  ALLES: { type: '1M', seconds: 6 * 365 * 24 * 3600 },
};

export type Candle = { t: number; o: number; h: number; l: number; c: number };

/** GeckoTerminal-timeframes per bereik (gratis, geen key; max 1000 candles per verzoek). */
const GECKO: Record<string, { tf: 'minute' | 'hour' | 'day'; agg: number; limit: number }> = {
  LIVE: { tf: 'minute', agg: 1, limit: 30 },
  '1U': { tf: 'minute', agg: 1, limit: 60 },
  '1D': { tf: 'minute', agg: 15, limit: 96 },
  '1W': { tf: 'hour', agg: 4, limit: 42 },
  '1M': { tf: 'hour', agg: 12, limit: 60 },
  '1J': { tf: 'day', agg: 1, limit: 365 },
  ALLES: { tf: 'day', agg: 1, limit: 1000 },
};

/** Meest liquide pool van een token (DexScreener), nodig voor GeckoTerminal. */
function bestPool(mint: string): Promise<string | null> {
  return cached(`dexpool:${mint}`, 6 * 3600_000, async () => {
    const r = await fetchJson<{ pairs?: DexPair[] }>(`https://api.dexscreener.com/latest/dex/tokens/${mint}`);
    const pairs = (r.pairs ?? []).filter((p) => p.chainId === 'solana' && p.baseToken.address === mint && p.pairAddress);
    pairs.sort((a, b) => (b.liquidity?.usd ?? 0) - (a.liquidity?.usd ?? 0));
    return pairs[0]?.pairAddress ?? null;
  });
}

async function geckoCandles(mint: string, range: string): Promise<Candle[]> {
  const g = GECKO[range] ?? GECKO['1D'];
  const pool = await bestPool(mint);
  if (!pool) return [];
  const fx = await eurPerUsd();
  const d = await fetchJson<{ data?: { attributes?: { ohlcv_list?: number[][] } } }>(
    `https://api.geckoterminal.com/api/v2/networks/solana/pools/${pool}/ohlcv/${g.tf}` +
      `?aggregate=${g.agg}&limit=${g.limit}&currency=usd&token=${mint}`,
    { headers: { accept: 'application/json' } },
  );
  return (d.data?.attributes?.ohlcv_list ?? [])
    .map(([t, o, h, l, c]) => ({ t, o: o * fx, h: h * fx, l: l * fx, c: c * fx }))
    .sort((a, b) => a.t - b.t); // GeckoTerminal levert nieuwste eerst
}

export function candles(mint: string, range: string): Promise<Candle[]> {
  const r = RANGES[range] ?? RANGES['1D'];
  return cached(`c:${mint}:${range}`, range === 'LIVE' ? 10_000 : 60_000, async () => {
    if (!hasBirdeye()) {
      return geckoCandles(mint, range).catch((e) => {
        console.error('geckoCandles', e);
        return [];
      });
    }
    const now = Math.floor(Date.now() / 1000);
    const d = await birdeye<{ items?: Obj[] }>(
      `/defi/ohlcv?address=${mint}&type=${r.type}&time_from=${now - r.seconds}&time_to=${now}`,
    );
    const fx = await eurPerUsd();
    return (d?.items ?? []).map((k) => ({
      t: pick(k, 'unixTime', 'unix_time') ?? 0,
      o: (pick(k, 'o') ?? 0) * fx,
      h: (pick(k, 'h') ?? 0) * fx,
      l: (pick(k, 'l') ?? 0) * fx,
      c: (pick(k, 'c') ?? 0) * fx,
    }));
  });
}

export function trending(): Promise<MarketToken[]> {
  return cached('trending', 60_000, async () => {
    if (hasBirdeye()) {
      const d = await birdeye<{ tokens?: Obj[]; items?: Obj[] }>('/defi/token_trending?sort_by=rank&sort_type=asc&offset=0&limit=20');
      return Promise.all((d?.tokens ?? d?.items ?? []).map((o) => fromBirdeyeObj(o)));
    }
    // DexScreener: tokens met de meeste boosts als "trending"-benadering.
    const boosts = await fetchJson<{ chainId: string; tokenAddress: string }[]>('https://api.dexscreener.com/token-boosts/top/v1');
    const mints = Array.from(new Set(boosts.filter((b) => b.chainId === 'solana').map((b) => b.tokenAddress))).slice(0, 20);
    if (!mints.length) return [];
    const r = await fetchJson<{ pairs?: DexPair[] }>(`https://api.dexscreener.com/latest/dex/tokens/${mints.slice(0, 30).join(',')}`);
    const pairs = bestPairs(r.pairs ?? []);
    const ordered = mints.map((m) => pairs.find((p) => p.baseToken.address === m)).filter(Boolean) as DexPair[];
    return Promise.all(ordered.map(fromDexPair));
  });
}

export function search(query: string): Promise<MarketToken[]> {
  return cached(`s:${query.toLowerCase()}`, 60_000, async () => {
    if (hasBirdeye()) {
      const d = await birdeye<{ items?: { type?: string; result?: Obj[] }[] }>(
        `/defi/v3/search?keyword=${encodeURIComponent(query)}&chain=solana&target=token&sort_by=volume_24h_usd&sort_type=desc&limit=20`,
      );
      const results = (d?.items ?? []).flatMap((i) => i.result ?? []);
      return Promise.all(results.map((o) => fromBirdeyeObj(o)));
    }
    const r = await fetchJson<{ pairs?: DexPair[] }>(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(query)}`);
    return Promise.all(bestPairs(r.pairs ?? []).slice(0, 20).map(fromDexPair));
  });
}
