// Marktdata voor tokenpagina, Trade en zoeken (Birdeye, of DexScreener als er geen Birdeye-key is).
import { handler, HttpError, requireAddress } from '../_shared/http.ts';
import { candles, overview, search, trending } from '../_shared/market.ts';
import { guard } from '../_shared/guard.ts';

Deno.serve(
  handler(async (body, req) => {
    await guard(req, 'market', 90);
    switch (body.action) {
      case 'overview':
        return await overview(requireAddress(body.mint, 'mint'));
      case 'candles':
        return { items: await candles(requireAddress(body.mint, 'mint'), String(body.range ?? '1D')) };
      case 'trending':
        return { items: await trending() };
      case 'search': {
        const q = String(body.query ?? '').trim().slice(0, 64);
        if (q.length < 2) return { items: [] };
        return { items: await search(q) };
      }
      default:
        throw new HttpError(400, 'Onbekende actie');
    }
  }),
);
