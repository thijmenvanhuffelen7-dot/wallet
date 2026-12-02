// Scherm 12 – NFT's: Helius DAS (getAssetsByOwner) via Supabase, spam verbergen.
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNfts } from '../src/api/hooks';
import { useManualRefresh } from '../src/query';
import { useSettings } from '../src/settings';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../src/components/TokenRow';
import { Header, QueryState } from '../src/components/ui';
import type { Nft } from '../src/types';
import { colors, radius, space, type } from '../src/theme';

export default function Nfts() {
  const query = useNfts();
  const { refreshing, onRefresh } = useManualRefresh(query.refetch);
  const { settings } = useSettings();
  const nfts = (query.data ?? []).filter((n) => !(settings.hideSpam && n.spam));
  const byCollection = nfts.reduce<Record<string, Nft[]>>((acc, n) => {
    (acc[n.collection] ??= []).push(n);
    return acc;
  }, {});

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="NFT's" />
      <ScrollView
        contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      >
        <QueryState loading={query.isLoading} error={query.error} onRetry={() => query.refetch()} />
        {query.isSuccess && nfts.length === 0 && <EmptyState text="Nog geen NFT's in deze wallet." />}
        {Object.entries(byCollection).map(([collection, items]) => (
          <View key={collection} style={{ marginBottom: space.xl }}>
            <Text style={[type.list, { marginBottom: space.md }]}>
              {collection} <Text style={type.small}>{items.length}</Text>
            </Text>
            <View style={styles.grid}>
              {items.map((n) => (
                <Pressable key={n.id} style={styles.item} onPress={() => router.push(`/nft/${encodeURIComponent(n.id)}`)}>
                  {n.image ? (
                    <Image source={n.image} recyclingKey={n.id} cachePolicy="memory-disk" contentFit="cover" transition={150} style={[styles.image, { backgroundColor: n.color }]} />
                  ) : (
                    <View style={[styles.image, { backgroundColor: n.color }]} />
                  )}
                  <Text style={[type.body, { marginTop: space.sm, fontSize: 15 }]} numberOfLines={1}>
                    {n.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  item: { width: '47.5%' },
  image: { aspectRatio: 1, borderRadius: radius.card - 6, borderWidth: 1, borderColor: colors.border },
});
