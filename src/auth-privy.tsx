// Privy-implementatie van useAuth(). Wordt alleen geladen als EXPO_PUBLIC_PRIVY_APP_ID gezet is.
import {
  PrivyProvider,
  useEmbeddedSolanaWallet,
  useLoginWithEmail,
  useLoginWithOAuth,
  usePrivy,
} from '@privy-io/expo';
import type { Transaction, VersionedTransaction } from '@solana/web3.js';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AuthContext, type AuthState } from './auth';
import { config } from './config';
import { clearQueryCache } from './query';

export function PrivyAuthProvider({ children }: { children: ReactNode }) {
  return (
    <PrivyProvider
      appId={config.privyAppId}
      clientId={config.privyClientId || undefined}
      config={{ embedded: { solana: { createOnLogin: 'users-without-wallets' } } }}
    >
      <Bridge>{children}</Bridge>
    </PrivyProvider>
  );
}

type LinkedAccount = { type: string; address?: string; email?: string; chain_type?: string; wallet_client_type?: string };

function emailOf(user: { linked_accounts?: LinkedAccount[] } | null): string | undefined {
  const accounts = user?.linked_accounts ?? [];
  const mail = accounts.find((a) => a.type === 'email');
  if (mail?.address) return mail.address;
  const oauth = accounts.find((a) => a.type === 'google_oauth' || a.type === 'apple_oauth');
  return oauth?.email ?? undefined;
}

function Bridge({ children }: { children: ReactNode }) {
  const { user, isReady, logout, getAccessToken } = usePrivy();
  const solana = useEmbeddedSolanaWallet();
  const oauth = useLoginWithOAuth();
  const email = useLoginWithEmail();
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [walletError, setWalletError] = useState<string | undefined>();
  const creating = useRef(false);

  const wallet = solana.status === 'connected' ? solana.wallets?.[0] : undefined;

  const createWallet = useCallback(async () => {
    if (creating.current || !solana.create) return;
    creating.current = true;
    setWalletError(undefined);
    try {
      await solana.create();
    } catch (e) {
      setWalletError(e instanceof Error ? e.message : String(e));
    } finally {
      creating.current = false;
    }
  }, [solana]);

  // Vangnet: als createOnLogin niets deed, maak zelf de wallet aan.
  useEffect(() => {
    // Start een async actie; de setState in createWallet is bedoeld (foutstatus resetten).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user && solana.status === 'not-created') void createWallet();
  }, [user, solana.status, createWallet]);

  const walletStatus: AuthState['walletStatus'] = !user
    ? 'none'
    : wallet
      ? 'ready'
      : solana.status === 'error' || walletError
        ? 'error'
        : 'creating';

  const userEmail = user ? emailOf(user as unknown as { linked_accounts?: LinkedAccount[] }) : undefined;
  const walletAddress = wallet?.address ?? null;
  const solanaError = solana.status === 'error' ? solana.error : undefined;

  // Privy-hooks geven elke render nieuwe objecten terug. Via refs gebruiken we altijd de nieuwste versie,
  // zonder dat de context (en dus de hele app) bij elke render opnieuw rendert.
  // Bijwerken in een layout-effect (vóór andere effects en vóór elke gebruikersactie), niet tijdens render.
  const latest = useRef({ oauth, email, logout, getAccessToken, wallet, createWallet });
  useLayoutEffect(() => {
    latest.current = { oauth, email, logout, getAccessToken, wallet, createWallet };
  });

  const value = useMemo<AuthState>(
    () => ({
      ready: isReady,
      user: user ? { id: user.id, email: userEmail, address: walletAddress } : null,
      walletStatus,
      walletError: walletError ?? solanaError,
      pendingEmail,
      async loginWithProvider(provider) {
        await latest.current.oauth.login({ provider });
      },
      async sendEmailCode(addr) {
        await latest.current.email.sendCode({ email: addr });
        setPendingEmail(addr);
      },
      async verifyEmailCode(code) {
        try {
          const u = await latest.current.email.loginWithCode({ code, email: pendingEmail ?? undefined });
          return !!u;
        } catch {
          return false;
        }
      },
      async logout() {
        await latest.current.logout();
        await clearQueryCache();
        setPendingEmail(null);
      },
      getAccessToken: () => latest.current.getAccessToken(),
      async signTransaction<T extends Transaction | VersionedTransaction>(tx: T): Promise<T> {
        const w = latest.current.wallet;
        if (!w) throw new Error('Je wallet is nog niet klaar. Probeer het zo opnieuw.');
        const provider = await w.getProvider();
        const { signedTransaction } = await provider.request({ method: 'signTransaction', params: { transaction: tx } });
        return signedTransaction as T;
      },
      retryWallet: () => latest.current.createWallet(),
    }),
    // Bewust user?.id i.p.v. user: Privy geeft elke render een nieuw user-object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isReady, user?.id, userEmail, walletAddress, walletStatus, walletError, solanaError, pendingEmail],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
