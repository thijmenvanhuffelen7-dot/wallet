const eur = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: 'EUR' });

export function formatEur(value: number): string {
  if (Math.abs(value) > 0 && Math.abs(value) < 0.01) {
    return '€' + value.toLocaleString('nl-NL', { maximumSignificantDigits: 3 });
  }
  return eur.format(value);
}

export function formatAmount(value: number, maxDecimals = 4): string {
  return value.toLocaleString('nl-NL', { maximumFractionDigits: maxDecimals });
}

export function formatPct(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toLocaleString('nl-NL', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}%`;
}

export function formatCompact(value: number): string {
  return '€' + new Intl.NumberFormat('nl-NL', { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

export function shortAddress(address: string): string {
  return address.length > 10 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Snelle check op vorm. Vervang in fase 1 door `new PublicKey(addr)` uit @solana/web3.js. */
export function isValidSolanaAddress(address: string): boolean {
  return BASE58.test(address.trim());
}

/** @naam (fase 3, via Supabase) */
export function isUsername(value: string): boolean {
  return /^@[a-z0-9_]{3,20}$/i.test(value.trim());
}

/** Parse "1,5" en "1.5" allebei als 1.5 */
export function parseAmount(input: string): number {
  const n = parseFloat(input.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}
