// Profiel (@username), adresboek en push-registratie. Alles behalve 'resolve' vereist een geldig Privy-token.
import { db } from '../_shared/db.ts';
import { env, fetchJson, handler, HttpError, requireAddress } from '../_shared/http.ts';
import { apiBase } from '../_shared/helius.ts';
import { enforceRateLimit, guard } from '../_shared/guard.ts';
import { solanaAddressOf } from '../_shared/privy.ts';

const RESERVED = new Set(['orbit', 'admin', 'support', 'help', 'phantom', 'solana', 'official', 'team', 'wallet']);

/** Zorgt dat er een profielrij bestaat met het (door Privy bevestigde) adres. */
async function ensureProfile(userId: string) {
  const address = await solanaAddressOf(userId);
  const { data, error } = await db()
    .from('profiles')
    .upsert({ privy_user_id: userId, address, updated_at: new Date().toISOString() }, { onConflict: 'privy_user_id' })
    .select('privy_user_id, address, username')
    .single();
  if (error) throw new HttpError(500, error.message);
  return data as { privy_user_id: string; address: string; username: string | null };
}

/** Voegt een adres toe aan de Helius-webhook zodat we meldingen krijgen bij ontvangen geld. */
async function watchAddress(address: string) {
  const id = Deno.env.get('HELIUS_WEBHOOK_ID');
  if (!id) return;
  const key = env('HELIUS_API_KEY');
  const url = `${apiBase()}/v0/webhooks/${id}?api-key=${key}`;
  const hook = await fetchJson<{
    webhookURL: string;
    transactionTypes: string[];
    accountAddresses: string[];
    webhookType: string;
    authHeader?: string;
  }>(url);
  if (hook.accountAddresses.includes(address)) return;
  await fetchJson(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      webhookURL: hook.webhookURL,
      transactionTypes: hook.transactionTypes,
      accountAddresses: [...hook.accountAddresses, address],
      webhookType: hook.webhookType,
      authHeader: hook.authHeader,
    }),
  });
}

/** Haalt een adres weer uit de Helius-webhook (bij account verwijderen). */
async function unwatchAddress(address: string) {
  const id = Deno.env.get('HELIUS_WEBHOOK_ID');
  if (!id) return;
  const url = `${apiBase()}/v0/webhooks/${id}?api-key=${env('HELIUS_API_KEY')}`;
  const hook = await fetchJson<{ webhookURL: string; transactionTypes: string[]; accountAddresses: string[]; webhookType: string; authHeader?: string }>(url);
  if (!hook.accountAddresses.includes(address)) return;
  await fetchJson(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...hook, accountAddresses: hook.accountAddresses.filter((a) => a !== address) }),
  });
}

Deno.serve(
  handler(async (body, req) => {
    const action = String(body.action ?? '');
    // Login verplicht voor alles (ook @naam opzoeken: alleen ingelogde gebruikers versturen geld).
    const guardedUser = await guard(req, 'profile', 40);

    if (action === 'resolve') {
      const username = String(body.username ?? '').replace(/^@/, '').toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return { address: null };
      const { data } = await db().from('profiles').select('address').eq('username', username).maybeSingle();
      return { address: (data as { address?: string } | null)?.address ?? null };
    }

    if (!guardedUser) throw new HttpError(401, 'Niet ingelogd');
    const userId = guardedUser;

    switch (action) {
      case 'me': {
        const p = await ensureProfile(userId);
        return { address: p.address, username: p.username };
      }

      case 'setUsername': {
        const username = String(body.username ?? '').replace(/^@/, '').toLowerCase();
        if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new HttpError(400, '3–20 tekens: letters, cijfers en _');
        if (RESERVED.has(username)) throw new HttpError(400, 'Deze naam is gereserveerd');
        await ensureProfile(userId);
        const { error } = await db().from('profiles').update({ username, updated_at: new Date().toISOString() }).eq('privy_user_id', userId);
        if (error) {
          if (error.code === '23505') throw new HttpError(409, 'Deze naam is al bezet');
          throw new HttpError(500, error.message);
        }
        return { ok: true };
      }

      case 'contacts': {
        const { data, error } = await db()
          .from('contacts')
          .select('id, name, address')
          .eq('owner_id', userId)
          .order('name');
        if (error) throw new HttpError(500, error.message);
        return { items: data ?? [] };
      }

      case 'addContact': {
        const name = String(body.name ?? '').trim().slice(0, 40);
        const address = requireAddress(body.address);
        if (!name) throw new HttpError(400, 'Naam is verplicht');
        await ensureProfile(userId);
        const { error } = await db().from('contacts').insert({ owner_id: userId, name, address });
        if (error) {
          if (error.code === '23505') throw new HttpError(409, 'Dit adres staat al in je adresboek');
          throw new HttpError(500, error.message);
        }
        return { ok: true };
      }

      case 'deleteContact': {
        const id = String(body.id ?? '');
        const { error } = await db().from('contacts').delete().eq('id', id).eq('owner_id', userId);
        if (error) throw new HttpError(500, error.message);
        return { ok: true };
      }

      case 'registerPush': {
        const token = String(body.token ?? '');
        if (!/^Expo(nent)?PushToken\[.+\]$/.test(token)) throw new HttpError(400, 'Ongeldig push-token');
        const address = await solanaAddressOf(userId);
        const { error } = await db()
          .from('push_tokens')
          .upsert({ token, privy_user_id: userId, address, updated_at: new Date().toISOString() });
        if (error) throw new HttpError(500, error.message);
        await watchAddress(address).catch((e) => console.error('watchAddress', e));
        return { ok: true };
      }

      case 'acceptTerms': {
        const version = String(body.version ?? '').slice(0, 20);
        if (!version) throw new HttpError(400, 'Versie ontbreekt');
        await ensureProfile(userId);
        const { error } = await db()
          .from('profiles')
          .update({ terms_version: version, terms_accepted_at: new Date().toISOString() })
          .eq('privy_user_id', userId);
        if (error) throw new HttpError(500, error.message);
        return { ok: true };
      }

      case 'deleteAccount': {
        // Verplicht door Apple (5.1.1(v)). Verwijdert al onze data én het Privy-account.
        // LET OP: daarmee is ook de embedded wallet weg. De app waarschuwt hier dubbel voor.
        if (body.confirm !== 'VERWIJDER') throw new HttpError(400, 'Bevestiging ontbreekt');
        await enforceRateLimit(`delete:${userId}`, 3, 3600);
        const address = await solanaAddressOf(userId).catch(() => null);
        await db().from('push_tokens').delete().eq('privy_user_id', userId);
        await db().from('contacts').delete().eq('owner_id', userId);
        await db().from('profiles').delete().eq('privy_user_id', userId);
        if (address) await unwatchAddress(address).catch((e) => console.error('unwatchAddress', e));

        // Privy server-API: gebruiker verwijderen. (Controleer bij livegang de actuele endpoint in de Privy-docs.)
        const appId = env('PRIVY_APP_ID');
        const res = await fetch(`https://auth.privy.io/api/v1/users/${encodeURIComponent(userId)}`, {
          method: 'DELETE',
          headers: { Authorization: `Basic ${btoa(`${appId}:${env('PRIVY_APP_SECRET')}`)}`, 'privy-app-id': appId },
        });
        if (!res.ok && res.status !== 404) {
          console.error('Privy delete', res.status, await res.text());
          throw new HttpError(502, 'Je gegevens zijn verwijderd, maar het login-account niet. Mail support.');
        }
        return { ok: true };
      }

      default:
        throw new HttpError(400, 'Onbekende actie');
    }
  }),
);
