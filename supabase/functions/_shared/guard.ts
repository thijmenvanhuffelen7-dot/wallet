// Toegangscontrole voor elke Edge Function:
// 1. Privy-login verplicht (zodra PRIVY_APP_ID als secret staat) → vreemden kunnen je Helius-tegoed niet opmaken.
// 2. Rate limit per gebruiker (of per IP als er geen login nodig is).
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

/** true = binnen de limiet. Faalt "open" als de database even niet bereikbaar is (app blijft werken). */
export async function rateLimit(key: string, max: number, windowSeconds = 60): Promise<boolean> {
  try {
    const { data, error } = await db().rpc('rate_limit_hit', { p_key: key, p_window_seconds: windowSeconds, p_max: max });
    if (error) throw error;
    return data !== false;
  } catch (e) {
    console.error('rateLimit', e);
    return true;
  }
}

export async function enforceRateLimit(key: string, max: number, windowSeconds = 60) {
  if (!(await rateLimit(key, max, windowSeconds))) {
    throw new HttpError(429, 'Te veel verzoeken. Wacht even en probeer het opnieuw.');
  }
}

/**
 * Login + rate limit. Geeft de Privy user id terug (of null als login uit staat).
 * @param name  naam van de functie/actie, voor de limiet-sleutel
 * @param max   max aantal verzoeken per minuut per gebruiker
 */
export async function guard(req: Request, name: string, max: number): Promise<string | null> {
  const authOn = !!Deno.env.get('PRIVY_APP_ID');
  const userId = authOn ? await requireUser(req) : null;
  await enforceRateLimit(`${name}:${userId ?? clientIp(req)}`, max);
  return userId;
}
