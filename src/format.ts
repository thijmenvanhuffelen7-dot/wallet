// Alle bedragen worden intern in EUR bewaard. Weergave volgt de valuta-instelling.
let fiat: 'EUR' | 'USD' = 'EUR';
/** Aantal USD per 1 EUR. Wordt bijgewerkt vanuit de portfolio-response. */
let usdPerEur = 1.08;

export function setFiatCurrency(currency: 'EUR' | 'USD') {
  fiat = currency;
}
export function setUsdPerEur(rate: number) {
  if (Number.isFinite(rate) && rate > 0) usdPerEur = rate;
}
export function fiatCurrency() {
  return fiat;
}

function toFiat(eur: number) {
  return fiat === 'USD' ? eur * usdPerEur : eur;
}

// Formatters zijn duur om te maken; één per valuta hergebruiken.
const fiatFormatters = new Map<string, Intl.NumberFormat>();
function fiatFormatter(): Intl.NumberFormat {
  let f = fiatFormatters.get(fiat);
  if (!f) {
    f = new Intl.NumberFormat('nl-NL', { style: 'currency', currency: fiat, currencyDisplay: 'narrowSymbol' });
    fiatFormatters.set(fiat, f);
  }
  return f;
}

export function formatEur(valueEur: number): string {
  const value = toFiat(valueEur);
  const symbol = fiat === 'USD' ? '$' : '€';
  if (value !== 0 && Math.abs(value) < 0.01) {
    return symbol + value.toLocaleString('nl-NL', { maximumSignificantDigits: 3 });
  }
  return fiatFormatter().format(value);
}

export function formatAmount(value: number, maxDecimals = 4): string {
  if (value !== 0 && Math.abs(value) < 10 ** -maxDecimals) {
    return value.toLocaleString('nl-NL', { maximumSignificantDigits: 3 });
  }
  return value.toLocaleString('nl-NL', { maximumFractionDigits: maxDecimals });
}

export function formatPct(value: number): string {
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toLocaleString('nl-NL', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}%`;
}

/** Rendement per jaar: "7,4%" (één decimaal, geen plusteken). */
export function formatApy(pct: number): string {
  return `${pct.toLocaleString('nl-NL', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`;
}

export function formatCompact(valueEur: number): string {
  const symbol = fiat === 'USD' ? '$' : '€';
  return symbol + new Intl.NumberFormat('nl-NL', { notation: 'compact', maximumFractionDigits: 1 }).format(toFiat(valueEur));
}

export function shortAddress(address: string): string {
  return address.length > 10 ? `${address.slice(0, 4)}…${address.slice(-4)}` : address;
}

const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Snelle vormcheck. Echte check: isValidPublicKey() in src/lib/solana.ts */
export function isValidSolanaAddress(address: string): boolean {
  return BASE58.test(address.trim());
}

export function isUsername(value: string): boolean {
  return /^@[a-z0-9_]{3,20}$/i.test(value.trim());
}

export function parseAmount(input: string): number {
  const n = parseFloat(input.replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

/** Normaliseert invoer naar een string met punt, voor exacte raw-conversie. */
export function normalizeAmount(input: string): string {
  return input.replace(',', '.').trim();
}

/**
 * Schoont bedrag-invoer op terwijl de gebruiker typt: alleen cijfers, hooguit één decimaalteken
 * en niet meer decimalen dan de token heeft. Voorkomt dat "1,5,3" of "1.2.3" later als
 * een ander bedrag (of een crash) eindigt bij het bouwen van de transactie.
 */
export function sanitizeAmountInput(input: string, maxDecimals = 9): string {
  const cleaned = input.replace(/[^0-9.,]/g, '').replace('.', ',');
  const sep = cleaned.indexOf(',');
  if (sep === -1) return cleaned;
  const whole = cleaned.slice(0, sep) || '0';
  const frac = cleaned.slice(sep + 1).replace(/[.,]/g, '').slice(0, Math.max(0, maxDecimals));
  return maxDecimals > 0 ? `${whole},${frac}` : whole;
}

/** Rondt naar beneden af op `decimals` decimalen (MAX mag nooit méér zijn dan het saldo). */
export function amountToInput(value: number, decimals: number): string {
  const d = Math.min(decimals, 9);
  const floored = Math.floor(value * 10 ** d) / 10 ** d;
  return String(+floored.toFixed(d)).replace('.', ',');
}
