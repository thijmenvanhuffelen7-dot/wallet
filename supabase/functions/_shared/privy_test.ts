import { assertEquals, assertRejects } from 'jsr:@std/assert@1';
import { HttpError } from './http.ts';
import { requireUser } from './privy.ts';

Deno.test('requireUser: zonder token → 401 (zonder netwerk)', async () => {
  const err = await assertRejects(() => requireUser(new Request('http://x', { method: 'POST' })), HttpError);
  assertEquals(err.status, 401);
});
