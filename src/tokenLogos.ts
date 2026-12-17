// Echte logo's van bekende tokens, meegebundeld zodat ze altijd kloppen (ook offline en in demo-modus).
// Alleen op exact mint-adres: een nep-token met dezelfde naam of hetzelfde plaatje krijgt dit logo niet.
// Bron: github.com/trustwallet/assets (blockchains/solana), verkleind naar 144×144.
const LOGOS: Record<string, number> = {
  So11111111111111111111111111111111111111112: require('../assets/tokens/sol.png'),
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: require('../assets/tokens/usdc.png'),
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: require('../assets/tokens/usdt.png'),
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: require('../assets/tokens/jup.png'),
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: require('../assets/tokens/bonk.png'),
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: require('../assets/tokens/wif.png'),
  '7GCihgDB8fe6KNjn2MYtkzZcRjQy3t9GHdC8uHYmW2hr': require('../assets/tokens/popcat.png'),
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: require('../assets/tokens/pyth.png'),
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': require('../assets/tokens/ray.png'),
  jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL: require('../assets/tokens/jto.png'),
  orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE: require('../assets/tokens/orca.png'),
};

export function bundledLogo(mint?: string | null): number | undefined {
  return mint ? LOGOS[mint] : undefined;
}
