import { friendlyError, fromRawAmount, isValidPublicKey, toRawAmount } from '../solana';

describe('toRawAmount', () => {
  it('rekent exact om zonder float-afronding', () => {
    expect(toRawAmount('0.1', 9)).toBe(100_000_000n);
    expect(toRawAmount('1,5', 6)).toBe(1_500_000n);
    expect(toRawAmount('123456789.123456789', 9)).toBe(123456789123456789n);
    expect(toRawAmount(0.3, 9)).toBe(300_000_000n);
  });

  it('kapt extra decimalen af (stuurt nooit méér dan ingevoerd)', () => {
    expect(toRawAmount('1.999', 2)).toBe(199n);
  });

  it('accepteert ".5" en "5."', () => {
    expect(toRawAmount('.5', 1)).toBe(5n);
    expect(toRawAmount('5.', 1)).toBe(50n);
  });

  it.each(['', '.', '-1', '1.2.3', '1e9', 'abc', '1,2,3', ' - 5'])('weigert %p', (input) => {
    expect(() => toRawAmount(input, 9)).toThrow('Ongeldig bedrag.');
  });
});

describe('fromRawAmount', () => {
  it('rekent terug', () => {
    expect(fromRawAmount(1_500_000n, 6)).toBe(1.5);
    expect(fromRawAmount('100000000', 9)).toBe(0.1);
  });
});

describe('isValidPublicKey', () => {
  it('accepteert echte sleutels', () => {
    expect(isValidPublicKey('So11111111111111111111111111111111111111112')).toBe(true);
    expect(isValidPublicKey('  So11111111111111111111111111111111111111112  ')).toBe(true);
  });

  it('weigert ongeldige sleutels', () => {
    expect(isValidPublicKey('')).toBe(false);
    expect(isValidPublicKey('1111')).toBe(false);
    expect(isValidPublicKey('0xabc')).toBe(false);
  });
});

describe('friendlyError', () => {
  it.each([
    ['Attempt to debit an account but found no record of a prior credit. insufficient lamports', 'Onvoldoende saldo'],
    ['Blockhash not found', 'Transactie verlopen'],
    ['custom program error: 0x1771', 'Koers veranderde'],
    ['User rejected the request', 'Geannuleerd'],
  ])('%p → %p', (raw, expected) => {
    expect(friendlyError(new Error(raw)).message).toContain(expected);
  });

  it('laat onbekende fouten intact', () => {
    const e = new Error('iets anders');
    expect(friendlyError(e)).toBe(e);
    expect(friendlyError('tekst').message).toBe('tekst');
  });
});
