// Scherm 12 – NFT's: Helius DAS (getAssetsByOwner) via Supabase, spam verbergen.
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNfts } from '../src/api/hooks';
import { NftImage } from '../src/components/NftImage';
import { EmptyState, ErrorState, FadeIn, Header, Skeleton } from '../src/components/ui';
import { useManualRefresh } from '../src/query';
import { useSettings } from '../src/settings';
import type { Nft } from '../src/types';
import { colors, radius, space, type } from '../src/theme';

/** Skelet-raster met dezelfde maten als de echte galerij. */
function GridSkeleton() {
  return (
    <View accessibilityLabel="NFT's laden" accessibilityRole="progressbar">
      <Skeleton width="45%" height={18} style={{ marginBottom: space.md }} />
      <View style={styles.grid}>
        {Array.from({ length: 6 }, (_, i) => (
          <View key={i} style={styles.item}>
            <Skeleton width="100%" radius={radius.card - 6} style={{ aspectRatio: 1 }} />
            <Skeleton width="70%" height={14} style={{ marginTop: space.sm }} />
          </View>
        ))}
      </View>
    </View>
  );
}

export default function Nfts() {
  const query = useNfts();
  const { refreshing, onRefresh } = useManualRefresh(query.refetch);
  const { settings, update } = useSettings();

  const { collections, total, hiddenSpam } = useMemo(() => {
    const all = query.data ?? [];
    const visible = all.filter((n) => !(settings.hideSpam && n.spam));
    const byCollection = visible.reduce<Record<string, Nft[]>>((acc, n) => {
      (acc[n.collection] ??= []).push(n);
      return acc;
    }, {});
    return { collections: Object.entries(byCollection), total: visible.length, hiddenSpam: all.length - visible.length };
  }, [query.data, settings.hideSpam]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={total > 0 ? `NFT's · ${total}` : "NFT's"} />
      <ScrollView
        contentContainerStyle={{ padding: space.lg, paddingBottom: 48, flexGrow: 1 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      >
        {query.isLoading && !query.data && <GridSkeleton />}
        {query.error && !query.data && <ErrorState title="NFT's laden mislukt" error={query.error} onRetry={() => query.refetch()} />}
        {query.isSuccess && total === 0 && (
          <EmptyState
            icon="image"
            title="Nog geen NFT's"
            text={
              hiddenSpam > 0
                ? `${hiddenSpam} spam-NFT${hiddenSpam > 1 ? "'s" : ''} verborgen. NFT's die je ontvangt verschijnen hier.`
                : "NFT's die je ontvangt verschijnen hier. Deel je adres om er een te krijgen."
            }
            action={hiddenSpam > 0 ? 'Spam tonen' : 'Mijn adres'}
            onAction={() => (hiddenSpam > 0 ? update({ hideSpam: false }) : router.push('/receive'))}
          />
        )}
        {collections.map(([collection, items], ci) => (
          <FadeIn key={collection} delay={Math.min(ci, 4) * 40} style={{ marginBottom: space.xl }}>
            <Text style={[type.list, { marginBottom: space.md }]} accessibilityRole="header">
              {collection} <Text style={type.small}>{items.length}</Text>
            </Text>
            <View style={styles.grid}>
              {items.map((n) => (
                <Pressable
                  key={n.id}
                  style={({ pressed }) => [styles.item, pressed && { opacity: 0.8, transform: [{ scale: 0.98 }] }]}
                  onPress={() => router.push(`/nft/${encodeURIComponent(n.id)}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`${n.name}, ${collection}${n.spam ? ', waarschijnlijk spam' : ''}`}
                  accessibilityHint="Opent details"
                >
                  <NftImage uri={n.image} color={n.color} recyclingKey={n.id} style={styles.image} />
                  <Text style={[type.body, { marginTop: space.sm, fontSize: 15 }]} numberOfLines={1}>
                    {n.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </FadeIn>
        ))}
        {total > 0 && hiddenSpam > 0 && (
          <Pressable onPress={() => update({ hideSpam: false })} accessibilityRole="button" hitSlop={8}>
            <Text style={[type.small, { textAlign: 'center', paddingVertical: space.md }]}>
              {hiddenSpam} verborgen spam-NFT{hiddenSpam > 1 ? "'s" : ''} · tonen
            </Text>
          </Pressable>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  item: { width: '47.5%' },
  image: { width: '100%', aspectRatio: 1, borderRadius: radius.card - 6, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
});
