// NEP-LOGIN. Wordt in de eerste fase-1-prompt vervangen door Privy (@privy-io/expo).
// De schermen gebruiken alleen `useAuth()`, zodat de wissel op één plek gebeurt.
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { WALLET } from './mock';

type AuthState = {
  user: { email?: string; address: string } | null;
  pendingEmail: string | null;
  loginWithProvider: (provider: 'google' | 'apple') => Promise<void>;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (code: string) => Promise<boolean>;
  logout: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthState['user']>(null);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);

  const value = useMemo<AuthState>(
    () => ({
      user,
      pendingEmail,
      async loginWithProvider() {
        setUser({ address: WALLET.address });
      },
      async sendEmailCode(email) {
        setPendingEmail(email);
      },
      async verifyEmailCode(code) {
        // Mock: elke 6-cijferige code is goed.
        if (!/^\d{6}$/.test(code)) return false;
        setUser({ email: pendingEmail ?? undefined, address: WALLET.address });
        return true;
      },
      logout() {
        setUser(null);
        setPendingEmail(null);
      },
    }),
    [user, pendingEmail],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth moet binnen <AuthProvider> gebruikt worden');
  return ctx;
}
