import {
  amountToInput,
  formatEur,
  formatPct,
  isUsername,
  isValidSolanaAddress,
  normalizeAmount,
  parseAmount,
  sanitizeAmountInput,
  setFiatCurrency,
  setUsdPerEur,
  shortAddress,
} from '../format';

describe('sanitizeAmountInput', () => {
  it('laat alleen cijfers en één decimaalteken toe', () => {
    expect(sanitizeAmountInput('1,5,3')).toBe('1,53');
    expect(sanitizeAmountInput('1.2.3')).toBe('1,23');
    expect(sanitizeAmountInput('-12abc')).toBe('12');
    expect(sanitizeAmountInput('1e5')).toBe('15');
  });

  it('knipt af op het aantal decimalen van de token', () => {
    expect(sanitizeAmountInput('0,123456', 2)).toBe('0,12');
    expect(sanitizeAmountInput('5,9', 0)).toBe('5');
  });

  it('vult een kale komma aan met 0', () => {
    expect(sanitizeAmountInput(',5')).toBe('0,5');
  });
});

describe('amountToInput (MAX-knop)', () => {
  it('rondt altijd naar beneden af, nooit meer dan het saldo', () => {
    expect(amountToInput(1.23456789, 2)).toBe('1,23');
    expect(amountToInput(0.999999, 3)).toBe('0,999');
    expect(parseAmount(amountToInput(0.1 + 0.2, 9))).toBeLessThanOrEqual(0.1 + 0.2);
  });

  it('gebruikt hooguit 9 decimalen', () => {
    expect(amountToInput(1.123456789123, 12)).toBe('1,123456789');
  });
});

describe('parseAmount / normalizeAmount', () => {
  it('accepteert komma en punt', () => {
    expect(parseAmount('1,5')).toBe(1.5);
    expect(parseAmount('1.5')).toBe(1.5);
    expect(normalizeAmount(' 2,25 ')).toBe('2.25');
  });

  it('geeft 0 bij onzin', () => {
    expect(parseAmount('')).toBe(0);
    expect(parseAmount('abc')).toBe(0);
  });
});

describe('adres- en naamchecks', () => {
  it('herkent base58-adressen', () => {
    expect(isValidSolanaAddress('So11111111111111111111111111111111111111112')).toBe(true);
    expect(isValidSolanaAddress('0xdeadbeef')).toBe(false);
    expect(isValidSolanaAddress('O'.repeat(40))).toBe(false);
  });

  it('herkent @namen', () => {
    expect(isUsername('@thijmen_1')).toBe(true);
    expect(isUsername('thijmen')).toBe(false);
    expect(isUsername('@ab')).toBe(false);
    expect(isUsername('@naam-met-streep')).toBe(false);
  });

  it('kort adressen in', () => {
    expect(shortAddress('So11111111111111111111111111111111111111112')).toBe('So11…1112');
    expect(shortAddress('kort')).toBe('kort');
  });
});

describe('formatEur / formatPct', () => {
  afterEach(() => setFiatCurrency('EUR'));

  it('toont euro in Nederlandse notatie', () => {
    expect(formatEur(1234.5)).toMatch(/€\s?1\.234,50/);
  });

  it('rekent om naar dollar als de instelling USD is', () => {
    setUsdPerEur(2);
    setFiatCurrency('USD');
    expect(formatEur(10)).toMatch(/\$\s?20,00/);
    setUsdPerEur(1.08);
  });

  it('negeert een ongeldige wisselkoers', () => {
    setUsdPerEur(2);
    setUsdPerEur(NaN);
    setUsdPerEur(-1);
    setFiatCurrency('USD');
    expect(formatEur(1)).toMatch(/\$\s?2,00/);
    setUsdPerEur(1.08);
  });

  it('kleine bedragen worden niet €0,00', () => {
    expect(formatEur(0.000123)).toBe('€0,000123');
  });

  it('zet een plus voor winst', () => {
    expect(formatPct(1.5)).toBe('+1,50%');
    expect(formatPct(-2)).toBe('-2,00%');
  });
});
