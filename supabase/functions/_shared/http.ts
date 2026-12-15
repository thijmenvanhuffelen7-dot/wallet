// Gedeelde helpers voor alle Orbit Edge Functions (Deno).

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-privy-token',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Wrapper: CORS, JSON-body parsen en fouten netjes teruggeven. */
export function handler(fn: (body: Record<string, unknown>, req: Request) => Promise<unknown>) {
  return async (req: Request): Promise<Response> => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return json({ error: 'Alleen POST' }, 405);
    try {
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      return json(await fn(body, req));
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Er ging iets mis op de server.' }, 500);
    }
  };
}

export function env(name: string, required = true): string {
  const v = Deno.env.get(name) ?? '';
  if (required && !v) throw new HttpError(500, `Server mist instelling ${name}`);
  return v;
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
export function requireAddress(v: unknown, field = 'address'): string {
  if (typeof v !== 'string' || !BASE58.test(v)) throw new HttpError(400, `Ongeldig ${field}`);
  return v;
}

/**
 * In-memory cache per function-instance (scheelt API-quota en tijd).
 * Gelijktijdige verzoeken voor dezelfde key delen één upstream-call.
 */
const cache = new Map<string, { at: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
export async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value as T;
  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const p = fn()
    .then((value) => {
      cache.set(key, { at: Date.now(), value });
      if (cache.size > 500) cache.delete(cache.keys().next().value!);
      return value;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

export async function fetchJson<T = unknown>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  if (!res.ok) {
    console.error(`Upstream ${res.status} ${url.replace(/api-key=[^&]+/, 'api-key=***')}: ${text.slice(0, 300)}`);
    throw new HttpError(502, `Externe dienst gaf fout ${res.status}`);
  }
  return JSON.parse(text) as T;
}

/** Deterministische kleur per mint voor het letter-icoon. */
export function colorFor(seed: string): string {
  const palette = ['#9B8CFF', '#3E7BFA', '#5BD86A', '#F5A524', '#D9A77A', '#FF7AB6', '#5AC8FA', '#7FE0A7', '#FFD166', '#B07CFF'];
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return palette[h % palette.length];
}

/** USD → EUR koers (ECB via frankfurter), 1 uur gecached. Geeft aantal EUR per 1 USD. */
export async function eurPerUsd(): Promise<number> {
  return cached('fx:usd-eur', 60 * 60 * 1000, async () => {
    try {
      const r = await fetchJson<{ rates?: { EUR?: number } }>('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR');
      return r.rates?.EUR ?? 0.92;
    } catch {
      return 0.92;
    }
  });
}

const SPAM_WORDS = /(https?:|www\.|\.com|\.io|\.xyz|\.net|\.org|claim|airdrop|reward|visit|voucher|free|gift|bonus|\$\d)/i;
export function looksLikeSpam(...texts: (string | undefined | null)[]): boolean {
  return texts.some((t) => !!t && SPAM_WORDS.test(t));
}

/** Vergelijking in constante tijd, zodat het secret niet via responstijden te raden is. */
export function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}
