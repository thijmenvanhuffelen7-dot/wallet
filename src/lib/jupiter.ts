// Jupiter Swap API (quote + swap-transactie) met eigen platform-fee.
// Controleer bij livegang de actuele docs op dev.jup.ag (URL's en fee-regels veranderen soms).
import { getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { PublicKey, VersionedTransaction } from '@solana/web3.js';
import { Buffer } from 'buffer';
import { config } from '../config';
import { fetchWithTimeout } from './backend';
import { getConnection } from './solana';

export type JupiterQuote = {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  priceImpactPct: string;
  platformFee?: { amount: string; feeBps: number } | null;
  routePlan: { swapInfo: { label?: string; ammKey: string }; percent: number }[];
  [k: string]: unknown;
};

/**
 * Fee-account = token-account van jouw fee-wallet voor de output-mint (of input-mint).
 * Bestaat dat account niet, dan rekenen we geen fee (anders faalt de swap).
 * Maak de token-accounts eenmalig aan voor veelgebruikte mints (wSOL, USDC, USDT) — zie SETUP.md.
 */
const feeAccountCache = new Map<string, string | null>();

async function findFeeAccount(mint: string): Promise<string | null> {
  if (!config.feeWallet || config.platformFeeBps <= 0) return null;
  if (feeAccountCache.has(mint)) return feeAccountCache.get(mint)!;
  const connection = getConnection();
  let result: string | null = null;
  try {
    const mintKey = new PublicKey(mint);
    const mintInfo = await connection.getAccountInfo(mintKey);
    const programId = mintInfo?.owner.equals(TOKEN_2022_PROGRAM_ID) ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;
    const ata = getAssociatedTokenAddressSync(mintKey, new PublicKey(config.feeWallet), true, programId);
    const info = await connection.getAccountInfo(ata);
    result = info ? ata.toBase58() : null;
  } catch {
    result = null;
  }
  feeAccountCache.set(mint, result);
  return result;
}

export type QuoteResult = { quote: JupiterQuote; feeAccount: string | null };

export async function getQuote(params: {
  inputMint: string;
  outputMint: string;
  amountRaw: bigint;
  slippageBps: number;
  signal?: AbortSignal;
}): Promise<QuoteResult> {
  const feeAccount = await findFeeAccount(params.outputMint);
  const qs = new URLSearchParams({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.amountRaw.toString(),
    slippageBps: String(params.slippageBps),
    swapMode: 'ExactIn',
  });
  if (feeAccount) qs.set('platformFeeBps', String(config.platformFeeBps));
  const res = await fetchWithTimeout(`${config.jupiterBaseUrl}/quote?${qs}`, { signal: params.signal }, 15_000);
  const json = await res.json();
  if (!res.ok || json.error) {
    const msg = String(json.error ?? json.errorCode ?? `Jupiter-fout (${res.status})`);
    if (/no route|COULD_NOT_FIND_ANY_ROUTE/i.test(msg)) throw new Error('Geen route gevonden voor deze swap.');
    throw new Error(msg);
  }
  return { quote: json as JupiterQuote, feeAccount };
}

export async function buildSwapTransaction(q: QuoteResult, userPublicKey: string): Promise<VersionedTransaction> {
  const res = await fetchWithTimeout(`${config.jupiterBaseUrl}/swap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quoteResponse: q.quote,
      userPublicKey,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      dynamicSlippage: false,
      prioritizationFeeLamports: { priorityLevelWithMaxLamports: { maxLamports: 2_000_000, priorityLevel: 'high' } },
      ...(q.feeAccount ? { feeAccount: q.feeAccount } : {}),
    }),
  });
  const json = await res.json();
  if (!res.ok || !json.swapTransaction) throw new Error(String(json.error ?? `Jupiter-fout (${res.status})`));
  return VersionedTransaction.deserialize(Buffer.from(json.swapTransaction, 'base64'));
}

export function routeLabel(quote: JupiterQuote): string {
  const labels = quote.routePlan.map((r) => r.swapInfo.label).filter(Boolean) as string[];
  return Array.from(new Set(labels)).join(' → ') || 'Jupiter';
}
