// React Query-setup:
// - Cache wordt bewaard op het toestel → saldo en tokens staan er direct bij het opstarten.
// - Ophalen pauzeert als de app op de achtergrond staat (scheelt data en batterij).
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { focusManager, QueryClient, type Query } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform, type AppStateStatus } from 'react-native';

const DAY = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
      gcTime: DAY, // nodig om de bewaarde cache te kunnen herstellen
      refetchOnReconnect: true,
    },
  },
});

/** Alleen data die publiek op de blockchain staat bewaren; geen profiel/adresboek. */
const PERSIST_KEYS = new Set(['portfolio', 'activity', 'nfts', 'market']);
export const persistOptions = {
  persister: createAsyncStoragePersister({ storage: AsyncStorage, key: 'orbit.query-cache.v1', throttleTime: 2000 }),
  maxAge: DAY,
  buster: '2', // '2': activiteit is nu per pagina (infinite query)
  dehydrateOptions: {
    shouldDehydrateQuery: (q: Query) => q.state.status === 'success' && PERSIST_KEYS.has(String(q.queryKey[0])),
  },
};

/** Bij uitloggen: cache van deze gebruiker weggooien (ook van schijf). */
export async function clearQueryCache() {
  queryClient.clear();
  await AsyncStorage.removeItem('orbit.query-cache.v1').catch(() => {});
}

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (status: AppStateStatus) => {
    focusManager.setFocused(status === 'active');
  });
}

/**
 * Pull-to-refresh-status die alleen draait als de gebruiker zelf trekt,
 * niet bij automatisch verversen op de achtergrond.
 */
export function useManualRefresh(...refetchers: (() => Promise<unknown>)[]) {
  const [refreshing, setRefreshing] = useState(false);
  // Nieuwste refetch-functies via een ref, zodat onRefresh stabiel blijft (geen nieuwe prop voor RefreshControl).
  const latest = useRef(refetchers);
  useEffect(() => {
    latest.current = refetchers;
  });
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await Promise.all(latest.current.map((r) => r()));
    } finally {
      setRefreshing(false);
    }
  }, []);
  return { refreshing, onRefresh };
}

/**
 * Na een transactie: saldo/activiteit nu verversen én nog eens na een paar seconden,
 * omdat de indexer van Helius de nieuwe stand soms net later heeft.
 */
export function refreshAfterTx() {
  const keys = [['portfolio'], ['activity'], ['nfts']];
  keys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey }));
  setTimeout(() => keys.forEach((queryKey) => queryClient.invalidateQueries({ queryKey })), 4000);
}
