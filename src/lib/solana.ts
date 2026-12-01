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
import { baseHeaders, functionsUrl } from './backend';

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
      // Geen websockets via de proxy; bevestigen gebeurt met polling (zie confirmSignature).
      wsEndpoint: 'wss://invalid.localhost',
      disableRetryOnRateLimit: false,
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
  const [whole, frac = ''] = str.split('.');
  const fracPadded = (frac + '0'.repeat(decimals)).slice(0, decimals);
  return BigInt(whole || '0') * 10n ** BigInt(decimals) + BigInt(fracPadded || '0');
}

export function fromRawAmount(raw: bigint | string | number, decimals: number): number {
  return Number(BigInt(raw)) / 10 ** decimals;
}

async function priorityFeeIx(connection: Connection): Promise<TransactionInstruction[]> {
  let microLamports = 10_000;
  try {
    const fees = await connection.getRecentPrioritizationFees();
    const sorted = fees.map((f) => f.prioritizationFee).filter((n) => n > 0).sort((a, b) => a - b);
    if (sorted.length) microLamports = Math.min(2_000_000, Math.max(5_000, sorted[Math.floor(sorted.length * 0.75)]));
  } catch {
    // standaardwaarde
  }
  return [
    ComputeBudgetProgram.setComputeUnitLimit({ units: 120_000 }),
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
  const instructions: TransactionInstruction[] = await priorityFeeIx(connection);

  if (!p.mint || p.mint === SOL_MINT) {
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
    instructions.push(
      createAssociatedTokenAccountIdempotentInstruction(from, dest, to, mint, programId),
      createTransferCheckedInstruction(source, mint, dest, from, toRawAmount(p.amount, p.decimals), p.decimals, [], programId),
    );
  }

  const { blockhash } = await connection.getLatestBlockhash('confirmed');
  const message = new TransactionMessage({ payerKey: from, recentBlockhash: blockhash, instructions }).compileToV0Message();
  return new VersionedTransaction(message);
}

/** Bevestigen via polling (geen websocket nodig). */
export async function confirmSignature(signature: string, timeoutMs = 75_000): Promise<void> {
  const connection = getConnection();
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const { value } = await connection.getSignatureStatuses([signature], { searchTransactionHistory: false });
    const status = value[0];
    if (status?.err) throw new Error('Transactie mislukt op het netwerk.');
    if (status?.confirmationStatus === 'confirmed' || status?.confirmationStatus === 'finalized') return;
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error('Geen bevestiging binnen de tijd. Check Solscan of hij toch is gelukt.');
}

export async function sendSigned(tx: VersionedTransaction): Promise<string> {
  const connection = getConnection();
  const signature = await connection.sendRawTransaction(tx.serialize(), { skipPreflight: false, maxRetries: 3 });
  await confirmSignature(signature);
  return signature;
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
