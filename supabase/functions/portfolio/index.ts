// SOL-saldo + alle SPL-tokens met prijs in EUR en 24u-verandering.
import { assetsOf, imageOf } from '../_shared/helius.ts';
import { cached, colorFor, eurPerUsd, handler, looksLikeSpam, requireAddress } from '../_shared/http.ts';
import { multiPrice } from '../_shared/market.ts';
import { guard } from '../_shared/guard.ts';

const SOL_MINT = 'So11111111111111111111111111111111111111112';
const TOKEN_2022 = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';

type Token = {
  mint: string;
  symbol: string;
  name: string;
  decimals: number;
  balance: number;
  priceEur: number;
  change24h: number;
  logo: string | null;
  color: string;
  spam: boolean;
  isNative?: boolean;
  program: 'spl' | 'token2022' | 'native';
};

Deno.serve(
  handler(async (body, req) => {
    await guard(req, 'portfolio', 30);
    const address = requireAddress(body.address);
    const [das, fx] = await Promise.all([cached(`das:f:${address}`, 3_000, () => assetsOf(address, 'fungible')), eurPerUsd()]);

    const fungibles = das.items.filter(
      (a) => (a.interface === 'FungibleToken' || a.interface === 'FungibleAsset') && (a.token_info?.balance ?? 0) > 0,
    );
    const mints = [SOL_MINT, ...fungibles.map((a) => a.id)];
    const prices = await multiPrice(mints);

    const lamports = das.nativeBalance?.lamports ?? 0;
    const solUsd = das.nativeBalance?.price_per_sol ?? 0;
    const sol: Token = {
      mint: SOL_MINT,
      symbol: 'SOL',
      name: 'Solana',
      decimals: 9,
      balance: lamports / 1e9,
      priceEur: prices[SOL_MINT]?.priceEur ?? solUsd * fx,
      change24h: prices[SOL_MINT]?.change24h ?? 0,
      logo: null,
      color: '#9B8CFF',
      spam: false,
      isNative: true,
      program: 'native',
    };

    const tokens: Token[] = fungibles.map((a) => {
      const info = a.token_info!;
      const decimals = info.decimals ?? 0;
      const balance = (info.balance ?? 0) / 10 ** decimals;
      const dasUsd = info.price_info?.price_per_token ?? 0;
      const market = prices[a.id];
      const priceEur = market?.priceEur ?? dasUsd * fx;
      const name = a.content?.metadata?.name?.trim() || info.symbol || a.id.slice(0, 6);
      const symbol = (info.symbol || a.content?.metadata?.symbol || '').trim() || name.slice(0, 5).toUpperCase();
      return {
        mint: a.id,
        symbol,
        name,
        decimals,
        balance,
        priceEur,
        change24h: market?.change24h ?? 0,
        logo: imageOf(a),
        color: colorFor(a.id),
        // Spam: geen prijs én verdachte naam (URL, "claim", "airdrop", ...)
        spam: priceEur === 0 && looksLikeSpam(name, symbol),
        program: info.token_program === TOKEN_2022 ? 'token2022' : 'spl',
      };
    });

    const all = [sol, ...tokens.sort((a, b) => b.balance * b.priceEur - a.balance * a.priceEur)];
    const totalEur = all.reduce((s, t) => s + t.balance * t.priceEur, 0);
    const change24hEur = all.reduce((s, t) => {
      const now = t.balance * t.priceEur;
      return s + (t.change24h ? now - now / (1 + t.change24h / 100) : 0);
    }, 0);

    return { tokens: all, totalEur, change24hEur, usdPerEur: 1 / fx, updatedAt: Date.now() };
  }),
);
