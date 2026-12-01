// Scherm 13 – NFT-detail. Geen NFT-aankopen in de app (App Store-regels).
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Divider, Header, Row } from '../../src/components/ui';
import { nfts } from '../../src/mock';
import { colors, radius, space, type } from '../../src/theme';

export default function NftDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const nft = nfts.find((n) => n.id === id);

  if (!nft) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header />
        <Text style={[type.body, { padding: space.xl }]}>NFT niet gevonden.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={nft.name} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}>
        <View style={[styles.image, { backgroundColor: nft.color }]} />
        <Text style={[type.h1, { marginTop: space.lg }]}>{nft.name}</Text>
        <Text style={type.small}>{nft.collection}</Text>

        <Card style={{ marginTop: space.lg }}>
          <Row label="Collectie" value={nft.collection} />
          <Divider />
          <Row label="Floor" value={`${nft.floorSol.toLocaleString('nl-NL')} SOL`} />
        </Card>

        <Text style={[type.label, { marginTop: space.xl, marginBottom: space.sm }]}>Traits</Text>
        <View style={styles.traits}>
          {nft.traits.map((t) => (
            <View key={t.type} style={styles.trait}>
              <Text style={[type.small, { fontSize: 12 }]}>{t.type}</Text>
              <Text style={[type.body, { fontSize: 15 }]}>{t.value}</Text>
            </View>
          ))}
        </View>

        <Button label="Versturen" icon="arrow-up" style={{ marginTop: space.xl }} disabled />
        <Text style={[type.small, { textAlign: 'center', marginTop: space.sm, fontSize: 12 }]}>
          NFT's versturen komt in fase 2.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  image: { aspectRatio: 1, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border },
  traits: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  trait: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: 16,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
});
