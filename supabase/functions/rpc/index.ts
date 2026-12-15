// JSON-RPC proxy naar Helius. De app praat via @solana/web3.js met deze URL; de Helius-key blijft hier.
// Alleen methodes die een wallet nodig heeft zijn toegestaan. Bewust NIET getProgramAccounts:
// de app gebruikt hem niet en het is de duurste call bij Helius (misbruik = tegoed op).
import { guard, enforceRateLimit } from '../_shared/guard.ts';
import { corsHeaders, HttpError } from '../_shared/http.ts';
import { rpcUrl } from '../_shared/helius.ts';

const ALLOWED = new Set([
  'getAccountInfo',
  'getBalance',
  'getBlockHeight',
  'getFeeForMessage',
  'getLatestBlockhash',
  'getMinimumBalanceForRentExemption',
  'getMultipleAccounts',
  'getParsedAccountInfo',
  'getRecentPrioritizationFees',
  'getSignatureStatuses',
  'getSignaturesForAddress',
  'getSlot',
  'getTokenAccountBalance',
  'getTokenAccountsByOwner',
  'getTransaction',
  'isBlockhashValid',
  'sendTransaction',
  'simulateTransaction',
  'getEpochInfo',
  'getVersion',
  'getGenesisHash',
]);

type RpcReq = { jsonrpc: string; id: unknown; method: string; params?: unknown };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return new Response('Alleen POST', { status: 405, headers: corsHeaders });

  // Login + limiet: zonder dit kan iedereen met je (publieke) Supabase-key je Helius-tegoed opmaken.
  let userKey: string;
  try {
    userKey = (await guard(req, 'rpc', 300)) ?? 'anon';
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500;
    return Response.json({ error: e instanceof Error ? e.message : 'Fout' }, { status, headers: corsHeaders });
  }

  let body: RpcReq | RpcReq[];
  try {
    body = await req.json();
  } catch {
    return new Response('Ongeldige JSON', { status: 400, headers: corsHeaders });
  }
  const calls = Array.isArray(body) ? body : [body];
  if (!calls.length || calls.some((c) => !c || typeof c !== 'object' || typeof c.method !== 'string')) {
    return new Response('Ongeldig JSON-RPC verzoek', { status: 400, headers: corsHeaders });
  }
  if (calls.length > 50) return new Response('Te veel calls', { status: 400, headers: corsHeaders });
  const blocked = calls.find((c) => !ALLOWED.has(c.method));
  if (blocked) {
    return Response.json(
      { jsonrpc: '2.0', id: blocked.id, error: { code: -32601, message: `Methode niet toegestaan: ${blocked.method}` } },
      { headers: corsHeaders },
    );
  }

  // Extra limiet op versturen: 120 per minuut: de app zendt een tx bij drukte elke 2,5 s opnieuw uit, dat moet passen.
  const sends = calls.filter((c) => c.method === 'sendTransaction').length;
  if (sends) {
    try {
      for (let i = 0; i < sends; i++) await enforceRateLimit(`send:${userKey}`, 120);
    } catch {
      return Response.json(
        { jsonrpc: '2.0', id: calls[0].id, error: { code: -32005, message: 'Te veel transacties, wacht even.' } },
        { headers: corsHeaders },
      );
    }
  }

  const upstream = await fetch(rpcUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
});
