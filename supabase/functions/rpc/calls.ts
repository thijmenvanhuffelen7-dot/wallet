// Validatie van JSON-RPC-verzoeken voor de proxy (los bestand zodat het testbaar is).
// Alleen methodes die een wallet nodig heeft. Bewust NIET getProgramAccounts (duurste call bij Helius).

export type RpcReq = { jsonrpc: string; id: unknown; method: string; params?: unknown };

export const ALLOWED = new Set([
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

export const MAX_BATCH = 50;

export type Parsed = { calls: RpcReq[] } | { error: string } | { blocked: RpcReq };

export function parseCalls(body: unknown): Parsed {
  if (body === undefined || body === null) return { error: 'Ongeldige JSON' };
  const calls = (Array.isArray(body) ? body : [body]) as RpcReq[];
  if (!calls.length || calls.some((c) => !c || typeof c !== 'object' || typeof c.method !== 'string')) {
    return { error: 'Ongeldig JSON-RPC verzoek' };
  }
  if (calls.length > MAX_BATCH) return { error: 'Te veel calls' };
  const blocked = calls.find((c) => !ALLOWED.has(c.method));
  if (blocked) return { blocked };
  return { calls };
}
