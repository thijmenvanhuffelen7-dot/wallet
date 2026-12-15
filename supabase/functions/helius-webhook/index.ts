// Ontvangt Helius-webhooks (enhanced) en stuurt een pushmelding bij ontvangen geld.
// Beveiligd met de Authorization-header die je in Helius instelt (= secret HELIUS_WEBHOOK_SECRET).
import { db } from '../_shared/db.ts';
import { rpc, type DasAsset } from '../_shared/helius.ts';

type EnhancedTx = {
  signature: string;
  transactionError?: unknown;
  nativeTransfers?: { fromUserAccount: string; toUserAccount: string; amount: number }[];
  tokenTransfers?: { fromUserAccount: string; toUserAccount: string; mint: string; tokenAmount: number }[];
};

const nl = (n: number) => n.toLocaleString('nl-NL', { maximumFractionDigits: n < 1 ? 6 : 4 });

async function symbolOf(mint: string): Promise<string> {
  try {
    const a = await rpc<DasAsset>('getAsset', { id: mint });
    return a.token_info?.symbol || a.content?.metadata?.symbol || 'tokens';
  } catch {
    return 'tokens';
  }
}

/** Vergelijking in constante tijd, zodat het secret niet via responstijden te raden is. */
function safeEqual(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

Deno.serve(async (req) => {
  const secret = Deno.env.get('HELIUS_WEBHOOK_SECRET') ?? '';
  if (!secret || !safeEqual(req.headers.get('authorization') ?? '', secret)) return new Response('unauthorized', { status: 401 });

  const txs = (await req.json().catch(() => [])) as EnhancedTx[];
  if (!Array.isArray(txs) || !txs.length) return new Response('ok');

  // Alle ontvangers in deze batch
  const received: { to: string; text: string; signature: string }[] = [];
  for (const tx of txs) {
    if (tx.transactionError) continue;
    for (const n of tx.nativeTransfers ?? []) {
      if (n.toUserAccount && n.fromUserAccount !== n.toUserAccount && n.amount >= 10_000) {
        received.push({ to: n.toUserAccount, text: `+${nl(n.amount / 1e9)} SOL`, signature: tx.signature });
      }
    }
    for (const t of tx.tokenTransfers ?? []) {
      if (t.toUserAccount && t.fromUserAccount !== t.toUserAccount && t.tokenAmount > 0) {
        received.push({ to: t.toUserAccount, text: `+${nl(t.tokenAmount)} ${await symbolOf(t.mint)}`, signature: tx.signature });
      }
    }
  }
  if (!received.length) return new Response('ok');

  const addresses = Array.from(new Set(received.map((r) => r.to)));
  const { data: tokens } = await db().from('push_tokens').select('token, address').in('address', addresses);
  if (!tokens?.length) return new Response('ok');

  const messages = received.flatMap((r) =>
    (tokens as { token: string; address: string }[])
      .filter((t) => t.address === r.to)
      .map((t) => ({
        to: t.token,
        title: 'Geld ontvangen',
        body: `${r.text} is binnen in je Orbit-wallet`,
        data: { signature: r.signature },
        sound: 'default',
      })),
  );

  for (let i = 0; i < messages.length; i += 100) {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages.slice(i, i + 100)),
    });
    // Ongeldige tokens opruimen
    const json = (await res.json().catch(() => null)) as { data?: { status: string; details?: { error?: string } }[] } | null;
    const dead = (json?.data ?? [])
      .map((d, j) => (d.details?.error === 'DeviceNotRegistered' ? messages[i + j].to : null))
      .filter(Boolean) as string[];
    if (dead.length) await db().from('push_tokens').delete().in('token', dead);
  }

  return new Response('ok');
});
