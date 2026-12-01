// Profiel (@username), adresboek en push-registratie. Alles behalve 'resolve' vereist een geldig Privy-token.
import { db } from '../_shared/db.ts';
import { env, fetchJson, handler, HttpError, requireAddress } from '../_shared/http.ts';
import { apiBase } from '../_shared/helius.ts';
import { requireUser, solanaAddressOf } from '../_shared/privy.ts';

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

Deno.serve(
  handler(async (body, req) => {
    const action = String(body.action ?? '');

    if (action === 'resolve') {
      const username = String(body.username ?? '').replace(/^@/, '').toLowerCase();
      if (!/^[a-z0-9_]{3,20}$/.test(username)) return { address: null };
      const { data } = await db().from('profiles').select('address').eq('username', username).maybeSingle();
      return { address: (data as { address?: string } | null)?.address ?? null };
    }

    const userId = await requireUser(req);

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

      default:
        throw new HttpError(400, 'Onbekende actie');
    }
  }),
);
