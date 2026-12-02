// NFT's via Helius DAS, gegroepeerd per collectie, met spam-heuristiek.
import { assetsOf, imageOf } from '../_shared/helius.ts';
import { cached, colorFor, handler, looksLikeSpam, requireAddress } from '../_shared/http.ts';
import { guard } from '../_shared/guard.ts';

const NFT_INTERFACES = new Set(['V1_NFT', 'V2_NFT', 'LEGACY_NFT', 'ProgrammableNFT', 'MplCoreAsset']);
/** Deze kunnen we versturen met een gewone SPL-transfer. */
const SIMPLE_TRANSFER = new Set(['V1_NFT', 'LEGACY_NFT']);

Deno.serve(
  handler(async (body, req) => {
    await guard(req, 'nfts', 20);
    const address = requireAddress(body.address);
    const das = await cached(`das:nf:${address}`, 60_000, () => assetsOf(address, 'nonFungible'));

    const items = das.items
      .filter((a) => NFT_INTERFACES.has(a.interface) && !a.burnt)
      .map((a) => {
        const collection = a.grouping?.find((g) => g.group_key === 'collection');
        const name = a.content?.metadata?.name?.trim() || 'Naamloos';
        const compressed = !!a.compression?.compressed;
        return {
          id: a.id,
          name,
          collection: collection?.collection_metadata?.name?.trim() || (collection ? `${collection.group_value.slice(0, 4)}…` : 'Overig'),
          image: imageOf(a),
          color: colorFor(a.id),
          traits: (a.content?.metadata?.attributes ?? [])
            .filter((t) => t.trait_type && t.value !== undefined && t.value !== null)
            .map((t) => ({ type: String(t.trait_type), value: String(t.value) })),
          floorSol: null,
          compressed,
          transferable: !compressed && SIMPLE_TRANSFER.has(a.interface),
          // Spam: geen collectie + verdachte naam, of compressed zonder collectie met URL in naam
          spam: looksLikeSpam(name) && (!collection || compressed),
        };
      });

    return { items };
  }),
);
