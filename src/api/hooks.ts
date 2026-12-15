// Data-hooks. Met Supabase in .env → echte data via Edge Functions; anders mockdata.
import { useMemo } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAddress, useAuth } from '../auth';
import { hasBackend } from '../config';
import { setUsdPerEur } from '../format';
import { callFn } from '../lib/backend';
import * as mock from '../mock';
import type { Activity, ActivityPage, Candle, Contact, MarketToken, Nft, Portfolio, Profile, Range, StakingApy } from '../types';

const delay = <T,>(v: T, ms = 250) => new Promise<T>((r) => setTimeout(() => r(v), ms));

export function usePortfolio() {
  const address = useAddress();
  return useQuery({
    queryKey: ['portfolio', address],
    enabled: !!address,
    refetchInterval: 30_000,
    queryFn: async (): Promise<Portfolio> => {
      const p = hasBackend ? await callFn<Portfolio>('portfolio', { address }) : await delay(mock.mockPortfolio());
      setUsdPerEur(p.usdPerEur);
      return p;
    },
  });
}

/** Transactiegeschiedenis, per 50 opgehaald; `fetchNextPage()` laadt oudere transacties. */
export function useActivity() {
  const address = useAddress();
  const query = useInfiniteQuery({
    queryKey: ['activity', address],
    enabled: !!address,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam }): Promise<ActivityPage> =>
      hasBackend
        ? callFn<ActivityPage>('activity', { address, before: pageParam })
        : delay({ items: mock.activity, next: null }),
    getNextPageParam: (last) => last.next,
    maxPages: 20, // 1000 transacties in geheugen is ruim genoeg
  });
  const pages = query.data?.pages;
  const items: Activity[] = useMemo(() => pages?.flatMap((p) => p.items) ?? [], [pages]);
  return { ...query, items };
}

/** Echt staking-rendement van JupSOL (uit de chain of Sanctum). null = onbekend (bv. devnet). */
export function useStakingApy() {
  return useQuery({
    queryKey: ['market', 'stakingApy'],
    staleTime: 60 * 60_000,
    queryFn: async (): Promise<StakingApy | null> =>
      hasBackend
        ? callFn<StakingApy | null>('market', { action: 'stakingApy' })
        : delay({ mint: 'jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v', apy: mock.staking.apy, source: 'demo', updatedAt: Date.now() }),
  });
}

export function useNfts() {
  const address = useAddress();
  return useQuery({
    queryKey: ['nfts', address],
    enabled: !!address,
    staleTime: 60_000, // NFT's veranderen zelden
    queryFn: async (): Promise<Nft[]> =>
      hasBackend ? (await callFn<{ items: Nft[] }>('nfts', { address })).items : delay(mock.nfts),
  });
}

export function useMarketToken(mint: string | undefined) {
  return useQuery({
    queryKey: ['market', 'token', mint],
    enabled: !!mint,
    staleTime: 30_000,
    queryFn: async (): Promise<MarketToken | null> =>
      hasBackend ? callFn<MarketToken | null>('market', { action: 'overview', mint }) : delay(mock.mockMarketToken(mint!) ?? null),
  });
}

export function useCandles(mint: string | undefined, range: Range, fallbackPrice?: number) {
  return useQuery({
    queryKey: ['market', 'candles', mint, range, hasBackend ? null : fallbackPrice],
    enabled: !!mint && (hasBackend || !!fallbackPrice),
    staleTime: range === 'LIVE' ? 10_000 : 60_000,
    refetchInterval: range === 'LIVE' ? 15_000 : false,
    queryFn: async (): Promise<Candle[]> =>
      hasBackend
        ? (await callFn<{ items: Candle[] }>('market', { action: 'candles', mint, range })).items
        : delay(mock.mockCandles(mint!, range, fallbackPrice ?? 1)),
  });
}

export function useTrending() {
  return useQuery({
    queryKey: ['market', 'trending'],
    staleTime: 60_000,
    queryFn: async (): Promise<MarketToken[]> =>
      hasBackend ? (await callFn<{ items: MarketToken[] }>('market', { action: 'trending' })).items : delay(mock.trending),
  });
}

export function useTokenSearch(query: string) {
  const q = query.trim();
  return useQuery({
    queryKey: ['market', 'search', q],
    enabled: q.length >= 2,
    staleTime: 60_000,
    queryFn: async (): Promise<MarketToken[]> => {
      if (hasBackend) return (await callFn<{ items: MarketToken[] }>('market', { action: 'search', query: q })).items;
      const all = [...mock.tokens.map((t) => mock.mockMarketToken(t.mint)!), ...mock.trending];
      const l = q.toLowerCase();
      return delay(all.filter((t) => t.symbol.toLowerCase().includes(l) || t.name.toLowerCase().includes(l)));
    },
  });
}

// ---------- Profiel / usernames / adresboek (fase 3, Supabase) ----------

export function useProfile() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['profile', user?.id, user?.address],
    enabled: !!user?.address,
    queryFn: async (): Promise<Profile> =>
      hasBackend
        ? callFn<Profile>('profile', { action: 'me' }, { auth: true })
        : delay({ address: user!.address!, username: mock.WALLET.username.slice(1) }),
  });
}

export function useSetUsername() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (username: string) => {
      if (!hasBackend) return delay({ ok: true });
      return callFn<{ ok: true }>('profile', { action: 'setUsername', username }, { auth: true });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['profile'] }),
  });
}

/** @naam → wallet-adres */
export async function resolveUsername(name: string): Promise<string | null> {
  const username = name.replace(/^@/, '').toLowerCase();
  if (!hasBackend) {
    const demo: Record<string, string> = { lisa: mock.contacts[0].address, demo: mock.WALLET.address };
    return delay(demo[username] ?? null);
  }
  const res = await callFn<{ address: string | null }>('profile', { action: 'resolve', username });
  return res.address;
}

export function useContacts() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['contacts', user?.id],
    enabled: !!user,
    queryFn: async (): Promise<Contact[]> =>
      hasBackend ? (await callFn<{ items: Contact[] }>('profile', { action: 'contacts' }, { auth: true })).items : delay(mock.contacts),
  });
}

export function useSaveContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (c: { name: string; address: string }) => {
      if (!hasBackend) {
        mock.contacts.push({ id: String(Date.now()), ...c });
        return delay({ ok: true });
      }
      return callFn('profile', { action: 'addContact', ...c }, { auth: true });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contacts'] }),
  });
}

export function useDeleteContact() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      if (!hasBackend) {
        const i = mock.contacts.findIndex((c) => c.id === id);
        if (i >= 0) mock.contacts.splice(i, 1);
        return delay({ ok: true });
      }
      return callFn('profile', { action: 'deleteContact', id }, { auth: true });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['contacts'] }),
  });
}
