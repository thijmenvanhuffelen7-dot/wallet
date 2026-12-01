// Privy access token verifiëren (server-side) en het Solana-adres van de gebruiker opzoeken.
// Secrets: PRIVY_APP_ID, PRIVY_APP_SECRET
import { createRemoteJWKSet, jwtVerify } from 'npm:jose@5';
import { cached, env, fetchJson, HttpError } from './http.ts';

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

/** Geeft de Privy user id (did:privy:...) terug, of gooit 401. */
export async function requireUser(req: Request): Promise<string> {
  const token = req.headers.get('x-privy-token');
  if (!token) throw new HttpError(401, 'Niet ingelogd');
  const appId = env('PRIVY_APP_ID');
  jwks ??= createRemoteJWKSet(new URL(`https://auth.privy.io/api/v1/apps/${appId}/jwks.json`));
  try {
    const { payload } = await jwtVerify(token, jwks, { issuer: 'privy.io', audience: appId });
    if (!payload.sub) throw new Error('geen sub');
    return payload.sub;
  } catch {
    throw new HttpError(401, 'Sessie verlopen, log opnieuw in');
  }
}

type PrivyUser = {
  linked_accounts?: { type: string; address?: string; chain_type?: string; wallet_client_type?: string; wallet_index?: number }[];
};

/** Het embedded Solana-adres van deze gebruiker volgens Privy (dus niet wat de app zegt). */
export function solanaAddressOf(userId: string): Promise<string> {
  return cached(`privy:${userId}`, 10 * 60_000, async () => {
    const appId = env('PRIVY_APP_ID');
    const secret = env('PRIVY_APP_SECRET');
    const user = await fetchJson<PrivyUser>(`https://auth.privy.io/api/v1/users/${encodeURIComponent(userId)}`, {
      headers: { Authorization: `Basic ${btoa(`${appId}:${secret}`)}`, 'privy-app-id': appId },
    });
    const wallets = (user.linked_accounts ?? []).filter(
      (a) => a.type === 'wallet' && a.chain_type === 'solana' && a.wallet_client_type === 'privy' && a.address,
    );
    wallets.sort((a, b) => (a.wallet_index ?? 0) - (b.wallet_index ?? 0));
    if (!wallets[0]?.address) throw new HttpError(400, 'Geen Solana-wallet gevonden voor dit account');
    return wallets[0].address;
  });
}
