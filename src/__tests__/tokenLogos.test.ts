import { bundledLogo } from '../tokenLogos';

describe('bundledLogo', () => {
  it('geeft het meegebundelde logo voor bekende mints', () => {
    expect(bundledLogo('So11111111111111111111111111111111111111112')).toBeDefined();
    expect(bundledLogo('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')).toBeDefined();
  });
  it('geeft niets voor onbekende of lege mints (geen logo op naam of symbool)', () => {
    expect(bundledLogo('SpamMint1111111111111111111111111111111111')).toBeUndefined();
    expect(bundledLogo(null)).toBeUndefined();
    expect(bundledLogo(undefined)).toBeUndefined();
  });
});
