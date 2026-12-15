// Echte staking-APY van een liquid staking token (standaard JupSOL), rechtstreeks uit de chain.
//
// JupSOL is een SPL stake pool (Sanctum-fork). Het pool-account bewaart de stand van nu én die van het
// vorige tijdvak: total_lamports / pool_token_supply en last_epoch_total_lamports / last_epoch_pool_token_supply.
// De groei van die wisselkoers over één tijdvak, opgerekend naar een jaar, is het netto rendement voor
// houders (na fees van de pool). Geen API-key nodig: alleen Helius-RPC.
//
// Heb je een Sanctum-key (secret SANCTUM_API_KEY), dan gebruiken we die eerst: Sanctum middelt over
// meerdere tijdvakken en is daardoor stabieler.
import { cluster, rpc } from './helius.ts';
import { cached, fetchJson } from './http.ts';

export const JUPSOL_MINT = 'jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v';

/** Programma's die het SPL-stake-pool-formaat gebruiken (origineel + Sanctum-forks). */
const STAKE_POOL_PROGRAMS = [
  'SPMBzsVUuoHA4Jm6KunbsotaahvVikZs1JyTW6iJvbn', // Sanctum SPL multi-validator (o.a. JupSOL)
  'SP12tWFxD9oJsVWNavTTBZvMbA6gkAmxtVgxdqvyvhY', // Sanctum SPL
  'SPoo1Ku8WFXoNDMHPsrGSTSG1Y47rzgn41SLUNakuHy', // SPL stake pool
];
const POOL_MINT_OFFSET = 1 + 32 + 32 + 32 + 1 + 32 + 32; // account_type, manager, staker, deposit auth, bump, validator_list, reserve

export type StakingApy = {
  mint: string;
  /** Rendement per jaar in procenten, bv. 7.4. */
  apy: number;
  source: 'sanctum' | 'onchain';
  epoch?: number;
  updatedAt: number;
};

type PoolState = {
  totalLamports: bigint;
  poolTokenSupply: bigint;
  lastUpdateEpoch: bigint;
  lastEpochTotalLamports: bigint;
  lastEpochPoolTokenSupply: bigint;
};

/** Leest de StakePool-struct (borsh). Variabele velden (Option/FutureEpoch) worden overgeslagen. */
export function parseStakePool(data: Uint8Array): PoolState {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  let o = 0;
  const u8 = () => view.getUint8(o++);
  const u64 = () => {
    const v = view.getBigUint64(o, true);
    o += 8;
    return v;
  };
  const skip = (n: number) => (o += n);
  const fee = () => skip(16);
  const optPubkey = () => (u8() ? skip(32) : 0);
  const futureFee = () => (u8() ? fee() : 0);

  skip(1 + 32 + 32 + 32 + 1 + 32 + 32 + 32 + 32 + 32); // t/m token_program_id
  const totalLamports = u64();
  const poolTokenSupply = u64();
  const lastUpdateEpoch = u64();
  skip(48); // lockup
  fee(); // epoch_fee
  futureFee(); // next_epoch_fee
  optPubkey(); // preferred_deposit_validator
  optPubkey(); // preferred_withdraw_validator
  fee(); // stake_deposit_fee
  fee(); // stake_withdrawal_fee
  futureFee(); // next_stake_withdrawal_fee
  skip(1); // stake_referral_fee
  optPubkey(); // sol_deposit_authority
  fee(); // sol_deposit_fee
  skip(1); // sol_referral_fee
  optPubkey(); // sol_withdraw_authority
  fee(); // sol_withdrawal_fee
  futureFee(); // next_sol_withdrawal_fee
  const lastEpochPoolTokenSupply = u64();
  const lastEpochTotalLamports = u64();
  return { totalLamports, poolTokenSupply, lastUpdateEpoch, lastEpochTotalLamports, lastEpochPoolTokenSupply };
}

const b64ToBytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Zoekt het stake-pool-account bij een LST-mint (1 dag gecached; dat adres verandert niet). */
function findPool(mint: string): Promise<string | null> {
  return cached(`stakepool:${mint}`, 24 * 3600_000, async () => {
    for (const program of STAKE_POOL_PROGRAMS) {
      const res = await rpc<{ pubkey: string }[]>('getProgramAccounts', [
        program,
        {
          encoding: 'base64',
          dataSlice: { offset: 0, length: 0 },
          filters: [{ memcmp: { offset: POOL_MINT_OFFSET, bytes: mint } }], // mint is al base58
        },
      ]).catch((e) => {
        console.warn('getProgramAccounts', program, e);
        return [];
      });
      if (res?.length) return res[0].pubkey;
    }
    return null;
  });
}

/** Gemiddelde duur van een tijdvak in seconden (uit recente slot-tijden). */
async function epochSeconds(): Promise<number> {
  return cached('epoch-seconds', 6 * 3600_000, async () => {
    try {
      const [schedule, samples] = await Promise.all([
        rpc<{ slotsPerEpoch: number }>('getEpochSchedule', []),
        rpc<{ numSlots: number; samplePeriodSecs: number }[]>('getRecentPerformanceSamples', [60]),
      ]);
      const slots = samples.reduce((s, x) => s + x.numSlots, 0);
      const secs = samples.reduce((s, x) => s + x.samplePeriodSecs, 0);
      const slotTime = slots > 0 ? secs / slots : 0.4;
      return schedule.slotsPerEpoch * Math.min(Math.max(slotTime, 0.35), 0.6);
    } catch {
      return 432_000 * 0.4; // ± 2 dagen
    }
  });
}

async function onchainApy(mint: string): Promise<StakingApy | null> {
  const pool = await findPool(mint);
  if (!pool) return null;
  const info = await rpc<{ value: { data: [string, string] } | null }>('getAccountInfo', [pool, { encoding: 'base64' }]);
  if (!info?.value) return null;
  const s = parseStakePool(b64ToBytes(info.value.data[0]));
  if (!s.poolTokenSupply || !s.lastEpochPoolTokenSupply || !s.lastEpochTotalLamports) return null;
  const now = Number(s.totalLamports) / Number(s.poolTokenSupply);
  const prev = Number(s.lastEpochTotalLamports) / Number(s.lastEpochPoolTokenSupply);
  const perEpoch = now / prev - 1;
  // Onzin (bv. pool net aangemaakt of slashing-correctie) niet laten zien.
  if (!Number.isFinite(perEpoch) || perEpoch < 0 || perEpoch > 0.01) return null;
  const epochsPerYear = (365.25 * 24 * 3600) / (await epochSeconds());
  const apy = (Math.pow(1 + perEpoch, epochsPerYear) - 1) * 100;
  return { mint, apy: Math.round(apy * 100) / 100, source: 'onchain', epoch: Number(s.lastUpdateEpoch), updatedAt: Date.now() };
}

async function sanctumApy(mint: string): Promise<StakingApy | null> {
  const key = Deno.env.get('SANCTUM_API_KEY') ?? '';
  if (!key) return null;
  try {
    const r = await fetchJson<{ apys?: { epoch: number; apy: number }[] }>(
      `https://sanctum-api.ironforge.network/lsts/${mint}/apys?apiKey=${encodeURIComponent(key)}&limit=5`,
    );
    const list = (r.apys ?? []).filter((a) => Number.isFinite(a.apy));
    if (!list.length) return null;
    // Sanctum geeft een fractie (0,074) of een percentage (7,4), afhankelijk van de versie.
    const avg = list.reduce((s, a) => s + a.apy, 0) / list.length;
    const pct = avg < 1 ? avg * 100 : avg;
    return { mint, apy: Math.round(pct * 100) / 100, source: 'sanctum', epoch: list[0].epoch, updatedAt: Date.now() };
  } catch (e) {
    console.warn('Sanctum APY', e);
    return null;
  }
}

/** APY van een LST; null als die niet te bepalen is (bv. op devnet, waar JupSOL niet bestaat). */
export function stakingApy(mint = JUPSOL_MINT): Promise<StakingApy | null> {
  return cached(`apy:${mint}`, 60 * 60_000, async () => {
    if (cluster() !== 'mainnet-beta') return null;
    return (await sanctumApy(mint)) ?? (await onchainApy(mint).catch((e) => (console.error('onchain APY', e), null)));
  });
}
