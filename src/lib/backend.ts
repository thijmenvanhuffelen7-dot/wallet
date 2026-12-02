// Aanroepen van Supabase Edge Functions. Alle geheime keys (Helius, Birdeye, Privy secret) zitten daar.
import { config } from '../config';

type TokenGetter = () => Promise<string | null>;
let getToken: TokenGetter = async () => null;

/** Wordt gezet vanuit de app-root zodat niet-React code het Privy access token kan ophalen. */
export function setAccessTokenGetter(fn: TokenGetter) {
  getToken = fn;
}

/** fetch met timeout: voorkomt eindeloos laden bij een hangende verbinding. */
export async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}, ms = 20_000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const outer = init.signal;
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener('abort', () => controller.abort(), { once: true });
  }
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (e) {
    if (controller.signal.aborted && !outer?.aborted) throw new Error('Geen verbinding (time-out). Probeer het opnieuw.');
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

export function functionsUrl(name: string): string {
  return `${config.supabaseUrl}/functions/v1/${name}`;
}

export function baseHeaders(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    apikey: config.supabaseAnonKey,
    Authorization: `Bearer ${config.supabaseAnonKey}`,
  };
}

export class BackendError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** Privy access token, of null (demo / niet ingelogd). Privy ververst het zelf als het bijna verloopt. */
export async function currentToken(): Promise<string | null> {
  try {
    return await getToken();
  } catch {
    return null;
  }
}

/**
 * Roept een Edge Function aan. Het login-token gaat altijd mee als het er is: de server
 * eist het voor elke functie (bescherming van je Helius-tegoed + rate limiting per gebruiker).
 * `auth: true` = zonder token niet eens proberen.
 */
export async function callFn<T>(name: string, body: Record<string, unknown>, opts: { auth?: boolean } = {}): Promise<T> {
  const headers = baseHeaders();
  const token = await currentToken();
  if (token) headers['x-privy-token'] = token;
  else if (opts.auth) throw new BackendError('Niet ingelogd', 401);
  const res = await fetchWithTimeout(functionsUrl(name), { method: 'POST', headers, body: JSON.stringify(body) });
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // geen JSON
  }
  if (!res.ok) {
    const msg =
      (json as { error?: string } | null)?.error ??
      (res.status === 429 ? 'Te veel verzoeken. Wacht even.' : `Serverfout (${res.status})`);
    throw new BackendError(msg, res.status);
  }
  return json as T;
}
