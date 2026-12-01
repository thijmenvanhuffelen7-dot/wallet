// Gedeelde state voor Versturen → Bevestigen → Gelukt (en Swap/Staken → Gelukt).
import { createContext, useContext, useState, type ReactNode } from 'react';

export type SendDraft = {
  /** Wat de gebruiker intypte: adres, @naam of contactnaam */
  recipientLabel: string;
  /** Opgelost wallet-adres */
  address: string;
  /** null = native SOL */
  mint: string | null;
  symbol: string;
  decimals: number;
  /** Bedrag als string met punt (exact) */
  amount: string;
  priceEur: number;
  logo?: string | null;
  color: string;
  /** Gevuld als het een NFT is */
  nftName?: string;
};

export type TxResult = {
  title: string;
  subtitle: string;
  signature: string;
};

type Ctx = {
  draft: SendDraft | null;
  setDraft: (d: SendDraft | null) => void;
  result: TxResult | null;
  setResult: (r: TxResult | null) => void;
};

const SendContext = createContext<Ctx | null>(null);

export function SendProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<SendDraft | null>(null);
  const [result, setResult] = useState<TxResult | null>(null);
  return <SendContext.Provider value={{ draft, setDraft, result, setResult }}>{children}</SendContext.Provider>;
}

export function useSendDraft(): Ctx {
  const ctx = useContext(SendContext);
  if (!ctx) throw new Error('useSendDraft moet binnen <SendProvider> gebruikt worden');
  return ctx;
}
