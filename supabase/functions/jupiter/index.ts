// Proxy naar de Jupiter Swap API (v1: quote + swap) met de server-key JUPITER_API_KEY.
// Jupiter bouwt de keyless lite-api af; met een key krijg je een eigen limiet en hoef je geen key in de app te zetten.
// Zonder key antwoordt deze functie 503 { code: 'NO_KEY' } en roept de app Jupiter zelf aan (keyless, per IP).
// Veilig: de app simuleert elke transactie die hieruit komt vóór ondertekenen.
import { fetchJson, handler, HttpError, requireAddress } from '../_shared/http.ts';
import { guard } from '../_shared/guard.ts';

const BASE = 'https://api.jup.ag/swap/v1';

function intParam(v: unknown, name: string, min: number, max: number): number {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw new HttpError(400, `Ongeldig ${name}`);
  return n;
}

Deno.serve(
  handler(async (body, req) => {
    await guard(req, 'jupiter', 60);
    const key = Deno.env.get('JUPITER_API_KEY') ?? '';
    if (!key) throw new HttpError(503, 'NO_KEY');
    const headers = { 'x-api-key': key, accept: 'application/json' };

    switch (body.action) {
      case 'quote': {
        const amount = String(body.amount ?? '');
        if (!/^\d{1,30}$/.test(amount) || amount === '0') throw new HttpError(400, 'Ongeldig bedrag');
        const qs = new URLSearchParams({
          inputMint: requireAddress(body.inputMint, 'inputMint'),
          outputMint: requireAddress(body.outputMint, 'outputMint'),
          amount,
          slippageBps: String(intParam(body.slippageBps, 'slippageBps', 1, 5000)),
          swapMode: 'ExactIn',
        });
        if (body.platformFeeBps !== undefined) qs.set('platformFeeBps', String(intParam(body.platformFeeBps, 'platformFeeBps', 0, 255)));
        const res = await fetch(`${BASE}/quote?${qs}`, { headers });
        const json = await res.json().catch(() => ({}));
        // Jupiter-fouten (bv. geen route) doorgeven zodat de app ze netjes kan tonen.
        if (!res.ok) return { error: json.error ?? json.errorCode ?? `Jupiter-fout (${res.status})`, status: res.status };
        return json;
      }
      case 'swap': {
        const q = body.quoteResponse as Record<string, unknown> | undefined;
        if (!q || typeof q !== 'object') throw new HttpError(400, 'quoteResponse ontbreekt');
        const payload: Record<string, unknown> = {
          quoteResponse: q,
          userPublicKey: requireAddress(body.userPublicKey, 'userPublicKey'),
          wrapAndUnwrapSol: true,
          dynamicComputeUnitLimit: true,
          dynamicSlippage: false,
          prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 2_000_000, priorityLevel: 'high' } },
        };
        if (body.feeAccount) payload.feeAccount = requireAddress(body.feeAccount, 'feeAccount');
        return await fetchJson(`${BASE}/swap`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }
      default:
        throw new HttpError(400, 'Onbekende actie');
    }
  }),
);
