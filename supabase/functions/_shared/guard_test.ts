import { assert, assertEquals, assertRejects, assertThrows } from 'jsr:@std/assert@1';
import { HttpError } from './http.ts';
import { _resetMemoryRateLimit, authRequired, backend, enforceRateLimit, guard, memoryRateLimit, rateLimit } from './guard.ts';

const realHit = backend.hit;
const realVerify = backend.verifyUser;

function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void> | void) {
  return async () => {
    const before: Record<string, string | undefined> = {};
    for (const [k, v] of Object.entries(vars)) {
      before[k] = Deno.env.get(k);
      if (v === undefined) Deno.env.delete(k);
      else Deno.env.set(k, v);
    }
    _resetMemoryRateLimit();
    try {
      await fn();
    } finally {
      for (const [k, v] of Object.entries(before)) {
        if (v === undefined) Deno.env.delete(k);
        else Deno.env.set(k, v);
      }
      backend.hit = realHit;
      backend.verifyUser = realVerify;
      _resetMemoryRateLimit();
    }
  };
}

const req = (headers: Record<string, string> = {}) => new Request('http://x/fn', { method: 'POST', headers });

Deno.test(
  'authRequired: zonder PRIVY_APP_ID en zonder uitzondering → 503 (fail closed)',
  withEnv({ PRIVY_APP_ID: undefined, ALLOW_ANONYMOUS: undefined }, () => {
    const err = assertThrows(() => authRequired(), HttpError);
    assertEquals(err.status, 503);
  }),
);

Deno.test(
  'authRequired: ALLOW_ANONYMOUS moet exact "true" zijn',
  withEnv({ PRIVY_APP_ID: undefined, ALLOW_ANONYMOUS: '1' }, () => {
    assertThrows(() => authRequired(), HttpError);
  }),
);

Deno.test(
  'authRequired: ALLOW_ANONYMOUS=true zet login bewust uit',
  withEnv({ PRIVY_APP_ID: undefined, ALLOW_ANONYMOUS: 'true' }, () => {
    assertEquals(authRequired(), false);
  }),
);

Deno.test(
  'authRequired: PRIVY_APP_ID wint altijd van ALLOW_ANONYMOUS',
  withEnv({ PRIVY_APP_ID: 'app', ALLOW_ANONYMOUS: 'true' }, () => {
    assertEquals(authRequired(), true);
  }),
);

Deno.test(
  'guard: zonder PRIVY_APP_ID wordt er niets geteld en niets doorgelaten',
  withEnv({ PRIVY_APP_ID: undefined, ALLOW_ANONYMOUS: undefined }, async () => {
    let hits = 0;
    backend.hit = () => {
      hits++;
      return Promise.resolve(true);
    };
    const err = await assertRejects(() => guard(req(), 'rpc', 10), HttpError);
    assertEquals(err.status, 503);
    assertEquals(hits, 0);
  }),
);

Deno.test(
  'guard: ongeldige login → 401 en geen limiet-hit',
  withEnv({ PRIVY_APP_ID: 'app' }, async () => {
    let hits = 0;
    backend.hit = () => {
      hits++;
      return Promise.resolve(true);
    };
    backend.verifyUser = () => Promise.reject(new HttpError(401, 'Niet ingelogd'));
    const err = await assertRejects(() => guard(req(), 'rpc', 10), HttpError);
    assertEquals(err.status, 401);
    assertEquals(hits, 0);
  }),
);

Deno.test(
  'guard: geldige login → limiet per gebruiker, user id terug',
  withEnv({ PRIVY_APP_ID: 'app' }, async () => {
    const keys: string[] = [];
    backend.hit = (key) => {
      keys.push(key);
      return Promise.resolve(true);
    };
    backend.verifyUser = () => Promise.resolve('did:privy:abc');
    assertEquals(await guard(req(), 'portfolio', 30), 'did:privy:abc');
    assertEquals(keys, ['portfolio:did:privy:abc']);
  }),
);

Deno.test(
  'guard: anoniem (bewust) → limiet per IP',
  withEnv({ PRIVY_APP_ID: undefined, ALLOW_ANONYMOUS: 'true' }, async () => {
    const keys: string[] = [];
    backend.hit = (key) => {
      keys.push(key);
      return Promise.resolve(true);
    };
    assertEquals(await guard(req({ 'cf-connecting-ip': '1.2.3.4' }), 'market', 90), null);
    assertEquals(keys, ['market:1.2.3.4']);
  }),
);

Deno.test(
  'enforceRateLimit: database zegt nee → 429',
  withEnv({}, async () => {
    backend.hit = () => Promise.resolve(false);
    const err = await assertRejects(() => enforceRateLimit('k', 5), HttpError);
    assertEquals(err.status, 429);
  }),
);

Deno.test(
  'rateLimit: database onbereikbaar → noodlimiet (helft), niet onbeperkt',
  withEnv({}, async () => {
    backend.hit = () => Promise.reject(new Error('connection refused'));
    const results: boolean[] = [];
    for (let i = 0; i < 8; i++) results.push(await rateLimit('rpc:u1', 10));
    assertEquals(results, [true, true, true, true, true, false, false, false]);
    // Andere gebruiker heeft een eigen teller.
    assert(await rateLimit('rpc:u2', 10));
  }),
);

Deno.test(
  'rateLimit: alleen een echte true laat door',
  withEnv({}, async () => {
    backend.hit = () => Promise.resolve(null as unknown as boolean);
    assertEquals(await rateLimit('k', 100), false);
  }),
);

Deno.test('memoryRateLimit: nieuw venster reset de teller', () => {
  _resetMemoryRateLimit();
  const t0 = 1_000_000_000_000;
  assert(memoryRateLimit('a', 2, 60, t0));
  assert(!memoryRateLimit('a', 2, 60, t0 + 1));
  assert(memoryRateLimit('a', 2, 60, t0 + 60_000));
  _resetMemoryRateLimit();
});

Deno.test('memoryRateLimit: max 1 blijft minstens 1 verzoek toelaten', () => {
  _resetMemoryRateLimit();
  assert(memoryRateLimit('b', 1, 60, 0));
  assert(!memoryRateLimit('b', 1, 60, 1));
  _resetMemoryRateLimit();
});
