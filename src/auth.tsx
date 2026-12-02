// Eén auth-interface voor de hele app.
// - Met EXPO_PUBLIC_PRIVY_APP_ID → echte Privy-login + embedded Solana-wallet (src/auth-privy.tsx)
// - Zonder → demo-login met mockdata, zodat de app altijd start.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { Transaction, VersionedTransaction } from '@solana/web3.js';
import { hasPrivy } from './config';
import { WALLET } from './mock';
import { clearQueryCache } from './query';

export type AuthUser = { id: string; email?: string; address: string | null };

export type AuthState = {
  ready: boolean;
  user: AuthUser | null;
  walletStatus: 'none' | 'creating' | 'ready' | 'error';
  walletError?: string;
  pendingEmail: string | null;
  loginWithProvider: (provider: 'google' | 'apple') => Promise<void>;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (code: string) => Promise<boolean>;
  logout: () => Promise<void>;
  getAccessToken: () => Promise<string | null>;
  /** Ondertekent met de embedded wallet. Versturen gebeurt in src/lib/tx.ts. */
  signTransaction: <T extends Transaction | VersionedTransaction>(tx: T) => Promise<T>;
  retryWallet: () => Promise<void>;
};

export const AuthContext = createContext<AuthState | null>(null);

function DemoAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const value = useMemo<AuthState>(
    () => ({
      ready: true,
      user,
      walletStatus: user ? 'ready' : 'none',
      pendingEmail,
      async loginWithProvider() {
        setUser({ id: 'demo', address: WALLET.address });
      },
      async sendEmailCode(email) {
        setPendingEmail(email);
      },
      async verifyEmailCode(code) {
        if (!/^\d{6}$/.test(code)) return false;
        setUser({ id: 'demo', email: pendingEmail ?? undefined, address: WALLET.address });
        return true;
      },
      async logout() {
        await clearQueryCache();
        setUser(null);
        setPendingEmail(null);
      },
      async getAccessToken() {
        return null;
      },
      async signTransaction() {
        throw new Error('Demo-modus: vul je Privy App ID en Supabase in .env in om echt te ondertekenen.');
      },
      async retryWallet() {},
    }),
    [user, pendingEmail],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  if (hasPrivy) {
    // Lazy require: Privy laadt native modules die in Expo Go/web niet bestaan.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { PrivyAuthProvider } = require('./auth-privy') as typeof import('./auth-privy');
    return <PrivyAuthProvider>{children}</PrivyAuthProvider>;
  }
  return <DemoAuthProvider>{children}</DemoAuthProvider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth moet binnen <AuthProvider> gebruikt worden');
  return ctx;
}

/** Wallet-adres van de ingelogde gebruiker (of het demo-adres). */
export function useAddress(): string | null {
  return useAuth().user?.address ?? null;
}
