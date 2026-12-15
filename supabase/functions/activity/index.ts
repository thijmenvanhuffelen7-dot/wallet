// Transactiegeschiedenis via Helius Enhanced Transactions, vertaald naar simpele items.
import { apiBase, rpc, type DasAsset } from '../_shared/helius.ts';
import { cached, env, fetchJson, handler, HttpError, requireAddress } from '../_shared/http.ts';
import { guard } from '../_shared/guard.ts';

type EnhancedTx = {
  signature: string;
  timestamp: number;
  type: string;
  source?: string;
  description?: string;
  transactionError?: unknown;
  nativeTransfers?: { fromUserAccount: string; toUserAccount: string; amount: number }[];
  tokenTransfers?: { fromUserAccount: string; toUserAccount: string; mint: string; tokenAmount: number }[];
};

type Activity = {
  id: string;
  kind: 'sent' | 'received' | 'swap' | 'other';
  date: string;
  title: string;
  subtitle: string;
  amount: string;
  positive?: boolean;
  signature: string;
  failed?: boolean;
};

const PAGE = 50;
const SIGNATURE = /^[1-9A-HJ-NP-Za-km-z]{64,90}$/;

const nl = (n: number) => n.toLocaleString('nl-NL', { maximumFractionDigits: n < 1 ? 6 : 4 });
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

async function symbols(mints: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  const unique = Array.from(new Set(mints)).slice(0, 100);
  if (!unique.length) return out;
  const assets = await cached(`syms:${unique.sort().join(',')}`, 10 * 60_000, () =>
    rpc<DasAsset[]>('getAssetBatch', { ids: unique }).catch(() => [] as DasAsset[]),
  );
  for (const a of assets ?? []) {
    if (a?.id) out[a.id] = a.token_info?.symbol || a.content?.metadata?.symbol || short(a.id);
  }
  return out;
}

Deno.serve(
  handler(async (body, req) => {
    await guard(req, 'activity', 30);
    const address = requireAddress(body.address);
    const before = body.before === undefined || body.before === null ? null : String(body.before);
    if (before !== null && !SIGNATURE.test(before)) throw new HttpError(400, 'Ongeldige cursor');
    const key = env('HELIUS_API_KEY');
    const qs = new URLSearchParams({
      'api-key': key,
      limit: String(PAGE),
      commitment: 'confirmed', // nieuwe transacties direct zichtbaar
      // Ook transacties die alleen je token-accounts raken (bv. iemand stuurt je USDC naar je bestaande
      // token-account): zonder dit ontbreken veel binnenkomende token-overboekingen.
      'token-accounts': 'balanceChanged',
    });
    if (before) qs.set('before-signature', before);
    const txs = await cached(`act:${address}:${before ?? ''}`, before ? 60_000 : 3_000, () =>
      fetchJson<EnhancedTx[]>(`${apiBase()}/v0/addresses/${address}/transactions?${qs}`),
    );
    // Cursor voor de volgende pagina: laatste ruwe transactie (ook als we die als spam overslaan).
    const next = txs.length >= PAGE ? txs[txs.length - 1].signature : null;
    const sym = await symbols(txs.flatMap((t) => (t.tokenTransfers ?? []).map((x) => x.mint)));
    const symOf = (mint: string) => sym[mint] ?? short(mint);

    const items: Activity[] = [];
    for (const tx of txs) {
      const date = new Date(tx.timestamp * 1000).toISOString();
      const failed = !!tx.transactionError;
      const base = { id: tx.signature, signature: tx.signature, date, failed };

      // Netto-wijzigingen voor deze wallet
      const deltas = new Map<string, number>();
      for (const n of tx.nativeTransfers ?? []) {
        if (n.fromUserAccount === address) deltas.set('SOL', (deltas.get('SOL') ?? 0) - n.amount / 1e9);
        if (n.toUserAccount === address) deltas.set('SOL', (deltas.get('SOL') ?? 0) + n.amount / 1e9);
      }
      for (const t of tx.tokenTransfers ?? []) {
        const s = symOf(t.mint);
        if (t.fromUserAccount === address) deltas.set(s, (deltas.get(s) ?? 0) - t.tokenAmount);
        if (t.toUserAccount === address) deltas.set(s, (deltas.get(s) ?? 0) + t.tokenAmount);
      }
      const outs = [...deltas].filter(([, v]) => v < -1e-9);
      const ins = [...deltas].filter(([, v]) => v > 1e-9);

      if (tx.type === 'SWAP' || (outs.length && ins.length)) {
        const out = outs.sort((a, b) => a[1] - b[1])[0];
        const inn = ins.sort((a, b) => b[1] - a[1])[0];
        items.push({
          ...base,
          kind: 'swap',
          title: 'Geswapt',
          subtitle: out && inn ? `${nl(-out[1])} ${out[0]} → ${nl(inn[1])} ${inn[0]}` : tx.source ?? 'Swap',
          amount: inn ? `+${nl(inn[1])} ${inn[0]}` : '',
          positive: true,
        });
        continue;
      }

      // Dust-spam (minuscule SOL-bedragjes van onbekenden) overslaan
      if (ins.length === 1 && ins[0][0] === 'SOL' && ins[0][1] < 0.00001 && !outs.length) continue;

      if (ins.length && !outs.length) {
        const from = [...(tx.nativeTransfers ?? []), ...(tx.tokenTransfers ?? [])].find((x) => x.toUserAccount === address)?.fromUserAccount;
        items.push({
          ...base,
          kind: 'received',
          title: 'Ontvangen',
          subtitle: from ? `Van ${short(from)}` : 'Ontvangen',
          amount: ins.map(([s, v]) => `+${nl(v)} ${s}`).join(', '),
          positive: true,
        });
        continue;
      }

      if (outs.length) {
        // Grootste uitgaande post (zonder kleine SOL-fees als er ook een token uitging)
        const main = outs.filter(([s, v]) => !(s === 'SOL' && outs.length > 1 && v > -0.01)).sort((a, b) => a[1] - b[1]);
        const to = [...(tx.nativeTransfers ?? []), ...(tx.tokenTransfers ?? [])].find(
          (x) => x.fromUserAccount === address && x.toUserAccount && x.toUserAccount !== address,
        )?.toUserAccount;
        items.push({
          ...base,
          kind: 'sent',
          title: 'Verstuurd',
          subtitle: to ? `Naar ${short(to)}` : (tx.description || tx.type),
          amount: main.map(([s, v]) => `${nl(v)} ${s}`).join(', '),
        });
        continue;
      }

      items.push({
        ...base,
        kind: 'other',
        title: tx.type === 'UNKNOWN' ? 'Transactie' : tx.type.replaceAll('_', ' ').toLowerCase(),
        subtitle: tx.description || tx.source || '',
        amount: '',
      });
    }

    return { items, next };
  }),
);
