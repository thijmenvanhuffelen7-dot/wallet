// Publieke inschrijving vanaf de landingspagina. Geen Privy-login: alleen een e-mailadres.
import { db } from '../_shared/db.ts';
import { clientIp, enforceRateLimit } from '../_shared/guard.ts';
import { corsHeaders, HttpError, json } from '../_shared/http.ts';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Alleen POST' }, 405);
  try {
    await enforceRateLimit(`waitlist:${clientIp(req)}`, 8);
    const email = (await readEmail(req)).trim().toLowerCase();
    if (!EMAIL.test(email) || email.length > 254) throw new HttpError(400, 'Ongeldig e-mailadres');
    const { error } = await db().from('waitlist').upsert({ email }, { onConflict: 'email', ignoreDuplicates: true });
    if (error) throw new HttpError(500, 'Inschrijven lukt nu niet.');
    return json({ ok: true });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error(e);
    return json({ error: 'Er ging iets mis op de server.' }, 500);
  }
});

async function readEmail(req: Request): Promise<string> {
  const type = req.headers.get('content-type') ?? '';
  if (type.includes('application/json')) {
    const body = (await req.json().catch(() => ({}))) as { email?: unknown };
    return String(body.email ?? '');
  }
  const form = await req.formData();
  return String(form.get('email') ?? '');
}
