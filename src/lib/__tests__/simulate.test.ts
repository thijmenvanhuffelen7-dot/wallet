// De simulatie is de laatste verdediging vóór ondertekenen: deze tests bewaken dat
// leegtrekken en onbekende programma's echt gemeld worden.
import { AccountLayout, TOKEN_PROGRAM_ID } from '@solana/spl-token';
import {
  Keypair,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from '@solana/web3.js';
import { Buffer } from 'buffer';
import { simulate } from '../simulate';

const LAMPORTS = 1_000_000_000;

type FakeAccount = { lamports: number; owner: PublicKey; data: Buffer };
type State = Record<string, FakeAccount | null>;

let pre: State = {};
let post: State = {};
let simErr: unknown = null;
const decimalsByMint: Record<string, number> = {};

const mockConnection = {
  getAddressLookupTable: jest.fn(),
  getMultipleAccountsInfo: jest.fn(async (keys: PublicKey[]) => keys.map((k) => pre[k.toBase58()] ?? null)),
  simulateTransaction: jest.fn(async (_tx: VersionedTransaction, opts: { accounts: { addresses: string[] } }) => ({
    value: {
      err: simErr,
      logs: ['log'],
      accounts: opts.accounts.addresses.map((a) => {
        const acc = post[a];
        return acc ? { lamports: acc.lamports, owner: acc.owner.toBase58(), data: [acc.data.toString('base64'), 'base64'] } : null;
      }),
    },
  })),
  getMultipleParsedAccounts: jest.fn(async (keys: PublicKey[]) => ({
    value: keys.map((k) => ({ data: { parsed: { info: { decimals: decimalsByMint[k.toBase58()] ?? 0 } } } })),
  })),
};

jest.mock('../solana', () => ({
  LAMPORTS_PER_SOL: 1_000_000_000,
  getConnection: () => mockConnection,
}));

const owner = Keypair.generate().publicKey;
const other = Keypair.generate().publicKey;
const blockhash = Keypair.generate().publicKey.toBase58();

function tx(...instructions: TransactionInstruction[]): VersionedTransaction {
  const message = new TransactionMessage({ payerKey: owner, recentBlockhash: blockhash, instructions }).compileToV0Message();
  return new VersionedTransaction(message);
}

const sol = (lamports: number): FakeAccount => ({ lamports, owner: SystemProgram.programId, data: Buffer.alloc(0) });

function tokenAccount(mint: PublicKey, tokenOwner: PublicKey, amount: bigint, delegate?: PublicKey): FakeAccount {
  const data = Buffer.alloc(AccountLayout.span);
  AccountLayout.encode(
    {
      mint,
      owner: tokenOwner,
      amount,
      delegateOption: delegate ? 1 : 0,
      delegate: delegate ?? PublicKey.default,
      state: 1,
      isNativeOption: 0,
      isNative: 0n,
      delegatedAmount: delegate ? amount : 0n,
      closeAuthorityOption: 0,
      closeAuthority: PublicKey.default,
    },
    data,
  );
  return { lamports: 2_039_280, owner: TOKEN_PROGRAM_ID, data };
}

beforeEach(() => {
  pre = {};
  post = {};
  simErr = null;
  jest.clearAllMocks();
});

describe('simulate', () => {
  it('toont een gewone SOL-transfer zonder alarm', async () => {
    pre = { [owner.toBase58()]: sol(10 * LAMPORTS), [other.toBase58()]: sol(0) };
    post = { [owner.toBase58()]: sol(9 * LAMPORTS - 5000), [other.toBase58()]: sol(LAMPORTS) };
    const r = await simulate(tx(SystemProgram.transfer({ fromPubkey: owner, toPubkey: other, lamports: LAMPORTS })), owner.toBase58());
    expect(r.ok).toBe(true);
    expect(r.drains).toBe(false);
    expect(r.unknownPrograms).toEqual([]);
    expect(r.changes).toEqual([{ mint: null, delta: -(LAMPORTS + 5000) / LAMPORTS, decimals: 9 }]);
  });

  it('slaat alarm als (bijna) alle SOL de wallet verlaat', async () => {
    pre = { [owner.toBase58()]: sol(10 * LAMPORTS) };
    post = { [owner.toBase58()]: sol(0.05 * LAMPORTS) };
    const r = await simulate(
      tx(SystemProgram.transfer({ fromPubkey: owner, toPubkey: other, lamports: 9.95 * LAMPORTS })),
      owner.toBase58(),
    );
    expect(r.drains).toBe(true);
  });

  it('geen alarm bij stof (minder dan 0,01 SOL)', async () => {
    pre = { [owner.toBase58()]: sol(0.005 * LAMPORTS) };
    post = { [owner.toBase58()]: sol(0) };
    const r = await simulate(tx(SystemProgram.transfer({ fromPubkey: owner, toPubkey: other, lamports: 1 })), owner.toBase58());
    expect(r.drains).toBe(false);
  });

  it('meldt onbekende programma\'s', async () => {
    const evil = Keypair.generate().publicKey;
    pre = { [owner.toBase58()]: sol(LAMPORTS) };
    post = { [owner.toBase58()]: sol(LAMPORTS) };
    const ix = new TransactionInstruction({ programId: evil, keys: [{ pubkey: owner, isSigner: true, isWritable: true }], data: Buffer.alloc(0) });
    const r = await simulate(tx(ix), owner.toBase58());
    expect(r.unknownPrograms).toEqual([evil.toBase58()]);
  });

  it('detecteert het leegtrekken van een token-account', async () => {
    const mint = Keypair.generate().publicKey;
    const ata = Keypair.generate().publicKey;
    decimalsByMint[mint.toBase58()] = 6;
    pre = { [owner.toBase58()]: sol(LAMPORTS), [ata.toBase58()]: tokenAccount(mint, owner, 1_000_000_000n) };
    post = { [owner.toBase58()]: sol(LAMPORTS), [ata.toBase58()]: tokenAccount(mint, owner, 0n) };
    const ix = new TransactionInstruction({
      programId: TOKEN_PROGRAM_ID,
      keys: [
        { pubkey: ata, isSigner: false, isWritable: true },
        { pubkey: owner, isSigner: true, isWritable: true },
      ],
      data: Buffer.alloc(0),
    });
    const r = await simulate(tx(ix), owner.toBase58());
    expect(r.drains).toBe(true);
    expect(r.changes).toEqual([{ mint: mint.toBase58(), delta: -1000, decimals: 6 }]);
  });

  it('ziet een eigenaarswissel van een token-account als volledig verlies', async () => {
    const mint = Keypair.generate().publicKey;
    const ata = Keypair.generate().publicKey;
    decimalsByMint[mint.toBase58()] = 0;
    pre = { [owner.toBase58()]: sol(LAMPORTS), [ata.toBase58()]: tokenAccount(mint, owner, 50n) };
    // Aanvaller zet zichzelf als eigenaar (SetAuthority): saldo blijft staan, maar is niet meer van jou.
    post = { [owner.toBase58()]: sol(LAMPORTS), [ata.toBase58()]: tokenAccount(mint, other, 50n) };
    const ix = new TransactionInstruction({
      programId: TOKEN_PROGRAM_ID,
      keys: [
        { pubkey: ata, isSigner: false, isWritable: true },
        { pubkey: owner, isSigner: true, isWritable: true },
      ],
      data: Buffer.alloc(0),
    });
    const r = await simulate(tx(ix), owner.toBase58());
    expect(r.changes).toEqual([{ mint: mint.toBase58(), delta: -50, decimals: 0 }]);
    expect(r.drains).toBe(true);
  });

  it('meldt een Approve (delegate) ook al verandert het saldo niet', async () => {
    const mint = Keypair.generate().publicKey;
    const ata = Keypair.generate().publicKey;
    pre = { [owner.toBase58()]: sol(LAMPORTS), [ata.toBase58()]: tokenAccount(mint, owner, 50n) };
    post = { [owner.toBase58()]: sol(LAMPORTS), [ata.toBase58()]: tokenAccount(mint, owner, 50n, other) };
    const ix = new TransactionInstruction({
      programId: TOKEN_PROGRAM_ID,
      keys: [
        { pubkey: ata, isSigner: false, isWritable: true },
        { pubkey: owner, isSigner: true, isWritable: true },
      ],
      data: Buffer.alloc(0),
    });
    const r = await simulate(tx(ix), owner.toBase58());
    expect(r.changes).toEqual([]);
    expect(r.grantsAccess).toBe(true);
  });

  it('gewone transfer geeft geen toegang-waarschuwing', async () => {
    pre = { [owner.toBase58()]: sol(LAMPORTS) };
    post = { [owner.toBase58()]: sol(LAMPORTS - 5000) };
    const r = await simulate(tx(SystemProgram.transfer({ fromPubkey: owner, toPubkey: other, lamports: 1 })), owner.toBase58());
    expect(r.grantsAccess).toBe(false);
  });

  it('geeft de fout door als de simulatie faalt', async () => {
    pre = { [owner.toBase58()]: sol(LAMPORTS) };
    post = { [owner.toBase58()]: sol(LAMPORTS) };
    simErr = { InstructionError: [0, { Custom: 1 }] };
    const r = await simulate(tx(SystemProgram.transfer({ fromPubkey: owner, toPubkey: other, lamports: 1 })), owner.toBase58());
    expect(r.ok).toBe(false);
    expect(r.error).toContain('InstructionError');
    expect(r.changes).toEqual([]);
  });

  it('simuleert zonder handtekening-check en met een vers blockhash', async () => {
    pre = { [owner.toBase58()]: sol(LAMPORTS) };
    post = { [owner.toBase58()]: sol(LAMPORTS) };
    await simulate(tx(SystemProgram.transfer({ fromPubkey: owner, toPubkey: other, lamports: 1 })), owner.toBase58());
    expect(mockConnection.simulateTransaction).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ sigVerify: false, replaceRecentBlockhash: true }),
    );
  });
});
