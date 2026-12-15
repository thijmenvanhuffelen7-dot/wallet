// JSON-RPC proxy naar Helius. De app praat via @solana/web3.js met deze URL; de Helius-key blijft hier.
// Welke methodes mogen staat in calls.ts (allowlist, bewust zonder getProgramAccounts).
import { guard, enforceRateLimit } from '../_shared/guard.ts';
import { corsHeaders, HttpError } from '../_shared/http.ts';
import { rpcUrl } from '../_shared/helius.ts';
import { parseCalls } from './calls.ts';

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

  const body: unknown = await req.json().catch(() => undefined);
  const parsed = parseCalls(body);
  if ('error' in parsed) return new Response(parsed.error, { status: 400, headers: corsHeaders });
  if ('blocked' in parsed) {
    return Response.json(
      { jsonrpc: '2.0', id: parsed.blocked.id, error: { code: -32601, message: `Methode niet toegestaan: ${parsed.blocked.method}` } },
      { headers: corsHeaders },
    );
  }
  const { calls } = parsed;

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
