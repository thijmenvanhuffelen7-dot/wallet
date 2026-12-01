// Gedeelde state voor de flow Versturen → Bevestigen → Gelukt.
import { createContext, useContext, useState, type ReactNode } from 'react';

export type SendDraft = {
  recipient: string;
  symbol: string;
  amount: number;
  signature?: string;
};

type Ctx = {
  draft: SendDraft | null;
  setDraft: (d: SendDraft | null) => void;
};

const SendContext = createContext<Ctx | null>(null);

export function SendProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<SendDraft | null>(null);
  return <SendContext.Provider value={{ draft, setDraft }}>{children}</SendContext.Provider>;
}

export function useSendDraft(): Ctx {
  const ctx = useContext(SendContext);
  if (!ctx) throw new Error('useSendDraft moet binnen <SendProvider> gebruikt worden');
  return ctx;
}
