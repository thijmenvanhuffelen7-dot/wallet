// Solana-verbinding via de Supabase RPC-proxy (Helius-key blijft op de server).
import {
  ComputeBudgetProgram,
  Connection,
  PublicKey,
  SystemProgram,
  TransactionMessage,
  VersionedTransaction,
  type TransactionInstruction,
} from '@solana/web3.js';
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_2022_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import { baseHeaders, currentToken, fetchWithTimeout, functionsUrl } from './backend';

export const LAMPORTS_PER_SOL = 1_000_000_000;
export const SOL_MINT = 'So11111111111111111111111111111111111111112';

let _connection: Connection | null = null;

export function getConnection(): Connection {
  if (!_connection) {
    const headers = baseHeaders();
    delete headers['Content-Type'];
    _connection = new Connection(functionsUrl('rpc'), {
      commitment: 'confirmed',
      httpHeaders: headers,
      // Geen websockets via de proxy; bevestigen gebeurt met polling (zie sendSigned).
      wsEndpoint: 'wss://invalid.localhost',
      disableRetryOnRateLimit: false,
      // Login-token per verzoek meesturen (de RPC-proxy eist het).
      fetch: async (url, init) => {
        const token = await currentToken();
        const req = init as RequestInit;
        const headers = new Headers(req.headers as HeadersInit);
        if (token) headers.set('x-privy-token', token);
        return fetchWithTimeout(url, { ...req, headers }, 20_000);
      },
    });
  }
  return _connection;
}

export function isValidPublicKey(value: string): boolean {
  try {
    const key = new PublicKey(value.trim());
    return key.toBase58() === value.trim();
  } catch {
    return false;
  }
}

/** "1,5" / "1.5" → raw bigint met `decimals` decimalen, zonder float-afronding. */
export function toRawAmount(amount: string | number, decimals: number): bigint {
  const str = (typeof amount === 'number' ? amount.toFixed(Math.min(decimals, 12)) : amount).replace(',', '.').trim();
  // Strikt: alleen "123" of "123.45". Alles anders (meerdere punten, minteken, exponent) weigeren
  // in plaats van stilletjes een ander bedrag te versturen.
  if (!/^\d*(\.\d*)?$/.test(str) || str === '' || str === '.') throw new Error('Ongeldig bedrag.');
  const [whole, frac = ''] = str.split('.');
  const fracPadded = (frac + '0'.repeat(decimals)).slice(0, decimals);
  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt(fracPadded || '0');
}

export function fromRawAmount(raw: bigint | string | number, decimals: number): number {
  return Number(BigInt(raw)) / 10 ** decimals;
}

/**
 * Compute-budget: limiet zo krap mogelijk (de prioriteitsfee = limiet × prijs),
 * prijs op basis van recente fees voor déze accounts (75e percentiel).
 */
async function priorityFeeIx(connection: Connection, units: number, accounts: PublicKey[]): Promise<TransactionInstruction[]> {
  let microLamports = 10_000;
  try {
    const fees = await connection.getRecentPrioritizationFees({ lockedWritableAccounts: accounts });
    const sorted = fees.map((f) => f.prioritizationFee).filter((n) => n > 0).sort((a, b) => a - b);
    if (sorted.length) microLamports = Math.min(2_000_000, Math.max(5_000, sorted[Math.floor(sorted.length * 0.75)]));
  } catch {
    // standaardwaarde
  }
  return [
    ComputeBudgetProgram.setComputeUnitLimit({ units }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports }),
  ];
}

export type TransferParams = {
  from: string;
  to: string;
  /** null = native SOL */
  mint: string | null;
  amount: string | number;
  decimals: number;
};

/** Bouwt een (onondertekende) transfer van SOL of een SPL/Token-2022 token. */
export async function buildTransfer(p: TransferParams): Promise<VersionedTransaction> {
  const connection = getConnection();
  const from = new PublicKey(p.from);
  const to = new PublicKey(p.to);
  const instructions: TransactionInstruction[] = [];

  if (!p.mint || p.mint === SOL_MINT) {
    // SOL-transfer kost ±150 CU (+ compute-budget-instructies); ruime marge.
    instructions.push(...(await priorityFeeIx(connection, 5_000, [from, to])));
    instructions.push(
      SystemProgram.transfer({ fromPubkey: from, toPubkey: to, lamports: toRawAmount(p.amount, 9) }),
    );
  } else {
    const mint = new PublicKey(p.mint);
    const mintInfo = await connection.getAccountInfo(mint);
    if (!mintInfo) throw new Error('Token niet gevonden op het netwerk.');
    const programId = mintInfo.owner.equals(TOKEN_2022_PROGRAM_ID) ? TOKEN_2022_PROGRAM_ID : TOKEN_PROGRAM_ID;
    const source = getAssociatedTokenAddressSync(mint, from, false, programId);
    let dest: PublicKey;
    try {
      dest = getAssociatedTokenAddressSync(mint, to, false, programId);
    } catch {
      throw new Error('Dit adres kan geen tokens ontvangen (geen gewone wallet).');
    }
    // ATA aanmaken (±25k CU) + transferChecked (±6k CU), Token-2022 kan transfer-hooks hebben, dus ruimer.
    instructions.push(...(await priorityFeeIx(connection, programId.equals(TOKEN_2022_PROGRAM_ID) ? 200_000 : 50_000, [from, dest, source])));
    instructions.push(
      createAssociatedTokenAccountIdempotentInstruction(from, dest, to, mint, programId),
      createTransferCheckedInstruction(source, mint, dest, from, toRawAmount(p.amount, p.decimals), p.decimals, [], programId),
    );
  }

  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  const message = new TransactionMessage({ payerKey: from, recentBlockhash: blockhash, instructions }).compileToV0Message();
  return new VersionedTransaction(message);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Vertaalt RPC-fouten naar iets wat een gebruiker begrijpt. */
export function friendlyError(e: unknown): Error {
  const msg = e instanceof Error ? e.message : String(e);
  if (/insufficient (funds|lamports)|0x1\b|InsufficientFunds/i.test(msg)) {
    return new Error('Onvoldoende saldo voor deze transactie (incl. netwerkkosten).');
  }
  if (/blockhash not found|block height exceeded|expired/i.test(msg)) {
    return new Error('Transactie verlopen. Probeer het opnieuw.');
  }
  if (/slippage|0x1771|SlippageToleranceExceeded/i.test(msg)) {
    return new Error('Koers veranderde te veel tijdens de swap. Probeer opnieuw of verhoog de slippage.');
  }
  if (/User rejected|cancel/i.test(msg)) return new Error('Geannuleerd.');
  return e instanceof Error ? e : new Error(msg);
}

/**
 * Verstuurt een ondertekende transactie en blijft hem opnieuw uitzenden tot hij bevestigd is
 * of de blockhash verloopt. Dit voorkomt "zwevende" transacties bij drukte op het netwerk.
 */
export async function sendSigned(tx: VersionedTransaction): Promise<string> {
  const connection = getConnection();
  const raw = tx.serialize();
  const blockhash = tx.message.recentBlockhash;

  let signature: string;
  try {
    // Eerste keer mét preflight: fouten (te weinig saldo e.d.) komen dan direct terug.
    signature = await connection.sendRawTransaction(raw, { skipPreflight: false, preflightCommitment: 'confirmed', maxRetries: 0 });
  } catch (e) {
    throw friendlyError(e);
  }

  const started = Date.now();
  let lastSend = started;
  let lastBlockhashCheck = started;
  while (Date.now() - started < 90_000) {
    await sleep(1200);
    let status;
    try {
      status = (await connection.getSignatureStatuses([signature])).value[0];
    } catch {
      continue; // tijdelijke netwerkfout: gewoon opnieuw proberen
    }
    if (status?.err) throw friendlyError(new Error(JSON.stringify(status.err)));
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return signature;

    const now = Date.now();
    if (now - lastSend > 2500) {
      lastSend = now;
      connection.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }).catch(() => {});
    }
    if (now - lastBlockhashCheck > 8000) {
      lastBlockhashCheck = now;
      const valid = await connection.isBlockhashValid(blockhash, { commitment: 'processed' }).catch(() => null);
      if (valid && valid.value === false) {
        // Laatste check: misschien is hij nét geland.
        const final = (await connection.getSignatureStatuses([signature], { searchTransactionHistory: true }).catch(() => null))?.value[0];
        if (final && !final.err) return signature;
        if (final?.err) throw friendlyError(new Error(JSON.stringify(final.err)));
        throw new Error('Transactie verlopen voordat het netwerk hem oppakte. Er is niets afgeschreven, probeer het opnieuw.');
      }
    }
  }
  throw new Error(`Geen bevestiging binnen de tijd. Check Solscan of hij toch is gelukt (${signature.slice(0, 8)}…).`);
}

const decimalsCache = new Map<string, number>([[SOL_MINT, 9]]);

/** Decimalen van een mint (gecached). */
export async function getMintDecimals(mint: string): Promise<number> {
  const cached = decimalsCache.get(mint);
  if (cached !== undefined) return cached;
  const info = await getConnection().getParsedAccountInfo(new PublicKey(mint));
  const decimals = (info.value?.data as { parsed?: { info?: { decimals?: number } } } | undefined)?.parsed?.info?.decimals;
  if (decimals === undefined) throw new Error('Onbekende token.');
  decimalsCache.set(mint, decimals);
  return decimals;
}
