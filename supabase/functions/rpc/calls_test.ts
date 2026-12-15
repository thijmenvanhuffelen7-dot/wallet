import { assert, assertEquals } from 'jsr:@std/assert@1';
import { ALLOWED, MAX_BATCH, parseCalls } from './calls.ts';

const call = (method: string, id: unknown = 1) => ({ jsonrpc: '2.0', id, method });

Deno.test('allowlist: dure of gevaarlijke methodes staan er niet in', () => {
  for (const m of ['getProgramAccounts', 'requestAirdrop', 'getLargestAccounts', 'getBlock', 'getSupply']) {
    assert(!ALLOWED.has(m), m);
  }
});

Deno.test('parseCalls: enkel en batch', () => {
  assertEquals(parseCalls(call('getBalance')), { calls: [call('getBalance')] });
  assertEquals(parseCalls([call('getSlot', 1), call('getBalance', 2)]), { calls: [call('getSlot', 1), call('getBalance', 2)] });
});

Deno.test('parseCalls: ongeldige vormen', () => {
  for (const body of [undefined, null, [], [null], ['x'], [{ method: 5 }], { id: 1 }]) {
    assert('error' in parseCalls(body), JSON.stringify(body));
  }
});

Deno.test('parseCalls: te grote batch', () => {
  const batch = Array.from({ length: MAX_BATCH + 1 }, (_, i) => call('getSlot', i));
  assertEquals(parseCalls(batch), { error: 'Te veel calls' });
});

Deno.test('parseCalls: één verboden methode blokkeert de hele batch', () => {
  const r = parseCalls([call('getBalance', 1), call('getProgramAccounts', 7)]);
  assertEquals(r, { blocked: call('getProgramAccounts', 7) });
});
