// Transactiesimulatie: laat zien wat er écht in/uit de wallet gaat vóór het ondertekenen.
import { Buffer } from 'buffer';
import { AccountLayout, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import {
  PublicKey,
  type AddressLookupTableAccount,
  type VersionedTransaction,
} from '@solana/web3.js';
import { getConnection, LAMPORTS_PER_SOL } from './solana';

/** Programma's die we vertrouwen als top-level instructie. */
const KNOWN_PROGRAMS: Record<string, string> = {
  '11111111111111111111111111111111': 'System',
  ComputeBudget111111111111111111111111111111: 'Compute Budget',
  TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA: 'Token',
  TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb: 'Token-2022',
  ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL: 'Associated Token',
  MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr: 'Memo',
  Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo: 'Memo',
  JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4: 'Jupiter',
  Stake11111111111111111111111111111111111111: 'Stake',
};

export type BalanceChange = { mint: string | null; delta: number; decimals: number };

export type SimulationResult = {
  ok: boolean;
  error?: string;
  changes: BalanceChange[];
  unknownPrograms: string[];
  /** true als (bijna) een volledig saldo de wallet verlaat */
  drains: boolean;
  /** true als iemand anders rechten krijgt op een token-account van jou (delegate of close authority) */
  grantsAccess: boolean;
  logs: string[];
};

type TokenAccount = { mint: string; owner: string; amount: bigint; delegate: string | null; closeAuthority: string | null };

function readTokenAccount(data: Buffer | Uint8Array | null | undefined): TokenAccount | null {
  if (!data || data.length < AccountLayout.span) return null;
  try {
    const decoded = AccountLayout.decode(Buffer.from(data).subarray(0, AccountLayout.span));
    return {
      mint: decoded.mint.toBase58(),
      owner: decoded.owner.toBase58(),
      amount: decoded.amount,
      delegate: decoded.delegateOption ? decoded.delegate.toBase58() : null,
      closeAuthority: decoded.closeAuthorityOption ? decoded.closeAuthority.toBase58() : null,
    };
  } catch {
    return null;
  }
}

export async function simulate(tx: VersionedTransaction, owner: string): Promise<SimulationResult> {
  const connection = getConnection();
  const message = tx.message;

  // Lookup tables resolven (Jupiter gebruikt ze) zodat we alle accounts kennen.
  const lookups: AddressLookupTableAccount[] = (
    await Promise.all(message.addressTableLookups.map((l) => connection.getAddressLookupTable(l.accountKey)))
  )
    .map((r) => r.value)
    .filter((v): v is AddressLookupTableAccount => !!v);
  const keys = message.getAccountKeys({ addressLookupTableAccounts: lookups });
  const allKeys: PublicKey[] = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys.get(i);
    if (k) allKeys.push(k);
  }

  const programs = Array.from(new Set(message.compiledInstructions.map((ix) => allKeys[ix.programIdIndex]?.toBase58())));
  const unknownPrograms = programs.filter((p): p is string => !!p && !KNOWN_PROGRAMS[p]);

  const writable = allKeys.filter((_, i) => message.isAccountWritable(i)).map((k) => k.toBase58());
  const watch = Array.from(new Set([owner, ...writable])).slice(0, 64);

  const pre = await connection.getMultipleAccountsInfo(watch.map((a) => new PublicKey(a)));
  const sim = await connection.simulateTransaction(tx, {
    sigVerify: false,
    replaceRecentBlockhash: true,
    commitment: 'confirmed',
    accounts: { encoding: 'base64', addresses: watch },
  });

  const logs = sim.value.logs ?? [];
  if (sim.value.err) {
    return {
      ok: false,
      error: typeof sim.value.err === 'string' ? sim.value.err : JSON.stringify(sim.value.err),
      changes: [],
      unknownPrograms,
      drains: false,
      grantsAccess: false,
      logs,
    };
  }

  const solPre = pre[0]?.lamports ?? 0;
  const postAccounts = sim.value.accounts ?? [];
  const solPost = postAccounts[0]?.lamports ?? solPre;

  const tokenDeltas = new Map<string, { pre: bigint; post: bigint }>();
  let grantsAccess = false;
  watch.forEach((addr, i) => {
    if (addr === owner) return;
    const before = pre[i];
    const after = postAccounts[i];
    const isTokenProgram = (o?: string | PublicKey | null) =>
      !!o && [TOKEN_PROGRAM_ID.toBase58(), TOKEN_2022_PROGRAM_ID.toBase58()].includes(o.toString());
    const preTok = before && isTokenProgram(before.owner) ? readTokenAccount(before.data) : null;
    const postData = after?.data?.[0] ? Buffer.from(after.data[0], 'base64') : null;
    const postTok = after && isTokenProgram(after.owner) ? readTokenAccount(postData) : null;
    // Telt als "van jou" als het vóór óf na de transactie van jou is. Een eigenaarswissel (SetAuthority)
    // laat het saldo staan maar maakt het van een ander: dat moet als verlies zichtbaar zijn.
    const preMine = preTok?.owner === owner ? preTok : null;
    const postMine = postTok?.owner === owner ? postTok : null;
    const ref = preMine ?? postMine;
    if (!ref) return;
    const entry = tokenDeltas.get(ref.mint) ?? { pre: 0n, post: 0n };
    entry.pre += preMine?.amount ?? 0n;
    entry.post += postMine && postMine.mint === ref.mint ? postMine.amount : 0n;
    tokenDeltas.set(ref.mint, entry);
    // Approve / SetAuthority(CloseAccount): saldo verandert niet, maar een ander mag er later aan komen.
    if (postMine) {
      const newDelegate = postMine.delegate && postMine.delegate !== preMine?.delegate;
      const newCloser = postMine.closeAuthority && postMine.closeAuthority !== owner && postMine.closeAuthority !== preMine?.closeAuthority;
      if (newDelegate || newCloser) grantsAccess = true;
    }
  });

  // Decimalen ophalen voor de gewijzigde mints.
  const mints = Array.from(tokenDeltas.keys());
  const decimals = new Map<string, number>();
  if (mints.length) {
    const infos = await connection.getMultipleParsedAccounts(mints.map((m) => new PublicKey(m)));
    infos.value.forEach((info, i) => {
      const parsed = (info?.data as { parsed?: { info?: { decimals?: number } } } | undefined)?.parsed;
      decimals.set(mints[i], parsed?.info?.decimals ?? 0);
    });
  }

  const changes: BalanceChange[] = [];
  let drains = false;
  const solDelta = (solPost - solPre) / LAMPORTS_PER_SOL;
  if (solDelta !== 0) changes.push({ mint: null, delta: solDelta, decimals: 9 });
  if (solPre > 0 && solPost < solPre * 0.1 && solPre - solPost > 0.01 * LAMPORTS_PER_SOL) drains = true;

  for (const [mint, { pre: a, post: b }] of tokenDeltas) {
    if (a === b) continue;
    const d = decimals.get(mint) ?? 0;
    changes.push({ mint, delta: Number(b - a) / 10 ** d, decimals: d });
    if (a > 0n && b * 10n < a) drains = true;
  }

  return { ok: true, changes, unknownPrograms, drains, grantsAccess, logs };
}
