import { assert, assertEquals, assertThrows } from 'jsr:@std/assert@1';
import { cached, colorFor, handler, HttpError, looksLikeSpam, requireAddress, safeEqual } from './http.ts';

Deno.test('requireAddress: geldig base58-adres', () => {
  const a = 'So11111111111111111111111111111111111111112';
  assertEquals(requireAddress(a), a);
});

Deno.test('requireAddress: weigert rommel, 0/O/I/l en verkeerde lengte', () => {
  for (const bad of [undefined, 42, '', 'abc', '0'.repeat(40), 'O'.repeat(40), 'l'.repeat(40), 'A'.repeat(45), 'A'.repeat(31)]) {
    const err = assertThrows(() => requireAddress(bad), HttpError);
    assertEquals(err.status, 400);
  }
});

Deno.test('safeEqual', () => {
  assert(safeEqual('geheim', 'geheim'));
  assert(!safeEqual('geheim', 'geheiM'));
  assert(!safeEqual('geheim', 'geheim2'));
  assert(!safeEqual('', 'x'));
  assert(safeEqual('', ''));
});

Deno.test('looksLikeSpam', () => {
  assert(looksLikeSpam('Claim your AIRDROP at x.com'));
  assert(looksLikeSpam(undefined, 'visit www.scam.io'));
  assert(!looksLikeSpam('Bonk', 'BONK'));
  assert(!looksLikeSpam(null, undefined));
});

Deno.test('colorFor is deterministisch', () => {
  assertEquals(colorFor('abc'), colorFor('abc'));
  assert(colorFor('abc').startsWith('#'));
});

Deno.test('cached: gelijktijdige aanroepen delen één upstream-call', async () => {
  let calls = 0;
  const fn = async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 5));
    return calls;
  };
  const key = `t:${crypto.randomUUID()}`;
  const [a, b] = await Promise.all([cached(key, 60_000, fn), cached(key, 60_000, fn)]);
  assertEquals([a, b, calls], [1, 1, 1]);
  assertEquals(await cached(key, 60_000, fn), 1);
});

Deno.test('cached: fouten worden niet gecached', async () => {
  const key = `t:${crypto.randomUUID()}`;
  let n = 0;
  const fn = () => (++n === 1 ? Promise.reject(new Error('stuk')) : Promise.resolve('ok'));
  await cached(key, 60_000, fn).catch(() => {});
  assertEquals(await cached(key, 60_000, fn), 'ok');
});

const post = (body: unknown) => new Request('http://x', { method: 'POST', body: JSON.stringify(body) });

Deno.test('handler: OPTIONS, alleen POST, JSON-antwoord', async () => {
  const h = handler((body) => Promise.resolve({ echo: body.a }));
  assertEquals((await h(new Request('http://x', { method: 'OPTIONS' }))).status, 200);
  assertEquals((await h(new Request('http://x', { method: 'GET' }))).status, 405);
  const res = await h(post({ a: 1 }));
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { echo: 1 });
});

Deno.test('handler: HttpError behoudt status, andere fouten lekken niets', async () => {
  const h1 = handler(() => Promise.reject(new HttpError(429, 'Te veel')));
  const r1 = await h1(post({}));
  assertEquals([r1.status, (await r1.json()).error], [429, 'Te veel']);

  const log = console.error;
  console.error = () => {};
  try {
    const h2 = handler(() => Promise.reject(new Error('geheime stacktrace met key=abc')));
    const r2 = await h2(post({}));
    const body = await r2.json();
    assertEquals(r2.status, 500);
    assert(!JSON.stringify(body).includes('abc'));
  } finally {
    console.error = log;
  }
});

Deno.test('handler: kapotte JSON-body wordt een leeg object', async () => {
  const h = handler((body) => Promise.resolve({ keys: Object.keys(body).length }));
  const res = await h(new Request('http://x', { method: 'POST', body: '{kapot' }));
  assertEquals(await res.json(), { keys: 0 });
});
