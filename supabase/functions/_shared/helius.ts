// Helius: RPC, DAS en Enhanced Transactions. Key staat in de secret HELIUS_API_KEY.
import { env, fetchJson, HttpError } from './http.ts';

export function cluster(): 'devnet' | 'mainnet-beta' {
  return (Deno.env.get('SOLANA_CLUSTER') ?? 'devnet') === 'mainnet-beta' ? 'mainnet-beta' : 'devnet';
}

export function rpcUrl(): string {
  const key = env('HELIUS_API_KEY');
  return cluster() === 'mainnet-beta'
    ? `https://mainnet.helius-rpc.com/?api-key=${key}`
    : `https://devnet.helius-rpc.com/?api-key=${key}`;
}

export function apiBase(): string {
  return cluster() === 'mainnet-beta' ? 'https://api.helius.xyz' : 'https://api-devnet.helius.xyz';
}

export async function rpc<T = unknown>(method: string, params: unknown): Promise<T> {
  const res = await fetchJson<{ result?: T; error?: { message: string } }>(rpcUrl(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 'orbit', method, params }),
  });
  if (res.error) throw new HttpError(502, `Helius: ${res.error.message}`);
  return res.result as T;
}

// ---- DAS-types (alleen de velden die we gebruiken) ----
export type DasAsset = {
  id: string;
  interface: string;
  content?: {
    metadata?: { name?: string; symbol?: string; attributes?: { trait_type?: string; value?: unknown }[] };
    links?: { image?: string };
    files?: { uri?: string; cdn_uri?: string; mime?: string }[];
  };
  grouping?: { group_key: string; group_value: string; collection_metadata?: { name?: string } }[];
  compression?: { compressed?: boolean };
  token_info?: {
    symbol?: string;
    balance?: number;
    decimals?: number;
    token_program?: string;
    price_info?: { price_per_token?: number; currency?: string };
  };
  ownership?: { owner?: string };
  burnt?: boolean;
};

export type DasResult = {
  total: number;
  items: DasAsset[];
  nativeBalance?: { lamports: number; price_per_sol?: number; total_price?: number };
};

/**
 * Assets van een wallet. Probeert eerst searchAssets met tokenType (alleen tokens óf alleen NFT's:
 * veel kleinere antwoorden bij wallets met veel NFT's), en valt terug op getAssetsByOwner.
 */
export async function assetsOf(owner: string, kind: 'fungible' | 'nonFungible'): Promise<DasResult> {
  try {
    const res = await rpc<DasResult>('searchAssets', {
      ownerAddress: owner,
      tokenType: kind,
      page: 1,
      limit: 1000,
      displayOptions: {
        showNativeBalance: kind === 'fungible',
        showZeroBalance: false,
        showCollectionMetadata: kind === 'nonFungible',
      },
    });
    if (res && Array.isArray(res.items)) return res;
  } catch (e) {
    console.warn('searchAssets faalde, fallback naar getAssetsByOwner', e);
  }
  return getAssetsByOwner(owner, { fungible: kind === 'fungible' });
}

export function getAssetsByOwner(owner: string, opts: { fungible: boolean; page?: number }) {
  return rpc<DasResult>('getAssetsByOwner', {
    ownerAddress: owner,
    page: opts.page ?? 1,
    limit: 1000,
    displayOptions: {
      showFungible: opts.fungible,
      showNativeBalance: opts.fungible,
      showZeroBalance: false,
      showCollectionMetadata: !opts.fungible,
    },
  });
}

export function imageOf(a: DasAsset): string | null {
  const file = a.content?.files?.find((f) => f.cdn_uri || f.uri);
  return a.content?.links?.image ?? file?.cdn_uri ?? file?.uri ?? null;
}
