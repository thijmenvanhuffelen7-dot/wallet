// Scherm 12 – NFT's. Fase 2: Helius DAS API (getAssetsByOwner), spam verbergen.
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { EmptyState } from '../src/components/TokenRow';
import { Header } from '../src/components/ui';
import { nfts, type Nft } from '../src/mock';
import { colors, radius, space, type } from '../src/theme';

export default function Nfts() {
  const byCollection = nfts.reduce<Record<string, Nft[]>>((acc, n) => {
    (acc[n.collection] ??= []).push(n);
    return acc;
  }, {});

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="NFT's" />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}>
        {nfts.length === 0 && <EmptyState text="Nog geen NFT's in deze wallet." />}
        {Object.entries(byCollection).map(([collection, items]) => (
          <View key={collection} style={{ marginBottom: space.xl }}>
            <Text style={[type.list, { marginBottom: space.md }]}>
              {collection} <Text style={type.small}>{items.length}</Text>
            </Text>
            <View style={styles.grid}>
              {items.map((n) => (
                <Pressable key={n.id} style={styles.item} onPress={() => router.push(`/nft/${n.id}`)}>
                  <View style={[styles.image, { backgroundColor: n.color }]} />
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
