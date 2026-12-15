// Jupiter Swap API v1 (quote + swap-transactie) met eigen platform-fee.
// Met JUPITER_API_KEY op de server lopen quote en swap via de Edge Function `jupiter`; anders direct en keyless.
// Controleer bij livegang de actuele docs op dev.jup.ag (URL's en fee-regels veranderen soms).
import { getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import { PublicKey, VersionedTransaction } from '@solana/web3.js';
import { Buffer } from 'buffer';
import { config, hasBackend } from '../config';
import { BackendError, callFn, fetchWithTimeout } from './backend';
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

/**
 * Via de server (Supabase-functie `jupiter`, met JUPITER_API_KEY) of rechtstreeks (keyless).
 * null = nog onbekend; na het eerste NO_KEY-antwoord gaan we deze sessie direct.
 */
let useProxy: boolean | null = hasBackend ? null : false;

async function viaProxy<T>(body: Record<string, unknown>): Promise<T | undefined> {
  if (useProxy === false) return undefined;
  try {
    const res = await callFn<T>('jupiter', body);
    useProxy = true;
    return res;
  } catch (e) {
    if (e instanceof BackendError && (e.status === 503 || e.status === 404)) {
      useProxy = false; // server heeft geen key (of functie niet gedeployed)
      return undefined;
    }
    throw e;
  }
}

function friendlyJupiterError(msg: string, status?: number): Error {
  if (/no route|COULD_NOT_FIND_ANY_ROUTE|NO_ROUTES_FOUND/i.test(msg)) return new Error('Geen route gevonden voor deze swap.');
  if (status === 429 || /rate limit|too many/i.test(msg)) return new Error('Jupiter is even druk. Probeer het over een paar seconden opnieuw.');
  if (/TOKEN_NOT_TRADABLE|not tradable/i.test(msg)) return new Error('Deze token is niet verhandelbaar via Jupiter.');
  return new Error(msg);
}

export async function getQuote(params: {
  inputMint: string;
  outputMint: string;
  amountRaw: bigint;
  slippageBps: number;
  signal?: AbortSignal;
}): Promise<QuoteResult> {
  const feeAccount = await findFeeAccount(params.outputMint);
  const proxied = await viaProxy<JupiterQuote & { error?: string; status?: number }>({
    action: 'quote',
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.amountRaw.toString(),
    slippageBps: params.slippageBps,
    ...(feeAccount ? { platformFeeBps: config.platformFeeBps } : {}),
  });
  if (params.signal?.aborted) throw Object.assign(new Error('Aborted'), { name: 'AbortError' });
  if (proxied) {
    if (proxied.error) throw friendlyJupiterError(String(proxied.error), proxied.status);
    return { quote: proxied, feeAccount };
  }
  const qs = new URLSearchParams({
    inputMint: params.inputMint,
    outputMint: params.outputMint,
    amount: params.amountRaw.toString(),
    slippageBps: String(params.slippageBps),
    swapMode: 'ExactIn',
  });
  if (feeAccount) qs.set('platformFeeBps', String(config.platformFeeBps));
  const res = await fetchWithTimeout(`${config.jupiterBaseUrl}/quote?${qs}`, { signal: params.signal }, 15_000);
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    throw friendlyJupiterError(String(json.error ?? json.errorCode ?? `Jupiter-fout (${res.status})`), res.status);
  }
  return { quote: json as JupiterQuote, feeAccount };
}

export async function buildSwapTransaction(q: QuoteResult, userPublicKey: string): Promise<VersionedTransaction> {
  const proxied = await viaProxy<{ swapTransaction?: string; error?: string }>({
    action: 'swap',
    quoteResponse: q.quote,
    userPublicKey,
    ...(q.feeAccount ? { feeAccount: q.feeAccount } : {}),
  });
  if (proxied) {
    if (!proxied.swapTransaction) throw friendlyJupiterError(String(proxied.error ?? 'Jupiter gaf geen transactie terug.'));
    return VersionedTransaction.deserialize(Buffer.from(proxied.swapTransaction, 'base64'));
  }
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
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.swapTransaction) throw friendlyJupiterError(String(json.error ?? `Jupiter-fout (${res.status})`), res.status);
  return VersionedTransaction.deserialize(Buffer.from(json.swapTransaction, 'base64'));
}

export function routeLabel(quote: JupiterQuote): string {
  const labels = quote.routePlan.map((r) => r.swapInfo.label).filter(Boolean) as string[];
  return Array.from(new Set(labels)).join(' → ') || 'Jupiter';
}
