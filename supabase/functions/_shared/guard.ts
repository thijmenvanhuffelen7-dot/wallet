// Toegangscontrole voor elke Edge Function. Faalt "dicht": bij twijfel wordt een verzoek geweigerd.
// 1. Privy-login verplicht. Ontbreekt PRIVY_APP_ID, dan weigert de server alles (503), tenzij je lokaal
//    bewust ALLOW_ANONYMOUS=true zet. Zo kan een vergeten secret je Helius-tegoed niet openzetten.
// 2. Rate limit per gebruiker (of per IP als er geen login nodig is). Is de database onbereikbaar,
//    dan telt een strengere limiet in het geheugen van deze function-instance door.
import { db } from './db.ts';
import { HttpError } from './http.ts';
import { requireUser } from './privy.ts';

export function clientIp(req: Request): string {
  return (
    req.headers.get('cf-connecting-ip') ??
    req.headers.get('x-real-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'onbekend'
  );
}

/** Te vervangen in tests. `hit` telt één verzoek in Postgres en geeft true als het binnen de limiet valt. */
export const backend = {
  hit: async (key: string, max: number, windowSeconds: number): Promise<boolean> => {
    const { data, error } = await db().rpc('rate_limit_hit', { p_key: key, p_window_seconds: windowSeconds, p_max: max });
    if (error) throw error;
    if (typeof data !== 'boolean') throw new Error(`rate_limit_hit gaf ${JSON.stringify(data)}`);
    return data;
  },
  verifyUser: (req: Request): Promise<string> => requireUser(req),
};

// Noodlimiet als Postgres onbereikbaar is: per instance, de helft van de normale limiet.
const memory = new Map<string, { windowStart: number; count: number }>();
const MEMORY_MAX_KEYS = 5000;

export function memoryRateLimit(key: string, max: number, windowSeconds: number, now = Date.now()): boolean {
  const windowStart = Math.floor(now / (windowSeconds * 1000)) * windowSeconds * 1000;
  const entry = memory.get(key);
  if (!entry || entry.windowStart !== windowStart) {
    if (memory.size >= MEMORY_MAX_KEYS) {
      for (const [k, v] of memory) if (v.windowStart !== windowStart) memory.delete(k);
      // Nog steeds vol: alle sleutels zijn actief in dit venster. Weigeren is veiliger dan de map laten groeien.
      if (memory.size >= MEMORY_MAX_KEYS) return false;
    }
    memory.set(key, { windowStart, count: 1 });
    return 1 <= fallbackMax(max);
  }
  entry.count++;
  return entry.count <= fallbackMax(max);
}

function fallbackMax(max: number): number {
  return Math.max(1, Math.floor(max / 2));
}

export function _resetMemoryRateLimit() {
  memory.clear();
}

/** true = binnen de limiet. Database weg → noodlimiet in het geheugen (nooit onbeperkt doorlaten). */
export async function rateLimit(key: string, max: number, windowSeconds = 60): Promise<boolean> {
  try {
    return (await backend.hit(key, max, windowSeconds)) === true;
  } catch (e) {
    console.error('rateLimit: database onbereikbaar, noodlimiet actief', e instanceof Error ? e.message : e);
    return memoryRateLimit(key, max, windowSeconds);
  }
}

export async function enforceRateLimit(key: string, max: number, windowSeconds = 60) {
  if (!(await rateLimit(key, max, windowSeconds))) {
    throw new HttpError(429, 'Te veel verzoeken. Wacht even en probeer het opnieuw.');
  }
}

/** Is login verplicht? Gooit 503 als de server verkeerd is ingesteld (geen PRIVY_APP_ID en geen bewuste uitzondering). */
export function authRequired(): boolean {
  if (Deno.env.get('PRIVY_APP_ID')) return true;
  if (Deno.env.get('ALLOW_ANONYMOUS') === 'true') {
    console.warn('guard: ALLOW_ANONYMOUS=true, login staat UIT. Alleen voor lokaal testen.');
    return false;
  }
  console.error('guard: PRIVY_APP_ID ontbreekt, alle verzoeken worden geweigerd');
  throw new HttpError(503, 'Server is niet goed ingesteld (login ontbreekt).');
}

/**
 * Login + rate limit. Geeft de Privy user id terug (null alleen met ALLOW_ANONYMOUS=true en zonder PRIVY_APP_ID).
 * @param name  naam van de functie/actie, voor de limiet-sleutel
 * @param max   max aantal verzoeken per minuut per gebruiker
 */
export async function guard(req: Request, name: string, max: number): Promise<string | null> {
  const userId = authRequired() ? await backend.verifyUser(req) : null;
  await enforceRateLimit(`${name}:${userId ?? clientIp(req)}`, max);
  return userId;
}
