// Scherm 13 – NFT-detail: afbeelding, traits, collectie, versturen. Geen NFT-aankopen in de app (App Store-regels).
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNfts } from '../../src/api/hooks';
import { Button, Card, Divider, Header, QueryState, Row } from '../../src/components/ui';
import { shortAddress } from '../../src/format';
import { colors, radius, space, type } from '../../src/theme';

export default function NftDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useNfts();
  const nft = query.data?.find((n) => n.id === id);

  if (!nft) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <Header />
        <QueryState loading={query.isLoading} error={query.error} />
        {!query.isLoading && <Text style={[type.body, { padding: space.xl }]}>NFT niet gevonden.</Text>}
      </SafeAreaView>
    );
  }

  const reason = nft.compressed
    ? "Compressed NFT's versturen wordt nog niet ondersteund."
    : !nft.transferable
      ? 'Deze NFT heeft speciale overdrachtsregels en kan nog niet vanuit Orbit verstuurd worden.'
      : null;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={nft.name} />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48 }}>
        {nft.image ? (
          <Image source={nft.image} cachePolicy="memory-disk" contentFit="cover" transition={150} style={[styles.image, { backgroundColor: nft.color }]} />
        ) : (
          <View style={[styles.image, { backgroundColor: nft.color }]} />
        )}
        <Text style={[type.h1, { marginTop: space.lg }]}>{nft.name}</Text>
        <Text style={type.small}>{nft.collection}</Text>

        {nft.spam && (
          <Text style={[type.small, { color: colors.loss, marginTop: space.md }]}>
            Waarschijnlijk spam. Klik nooit op links in deze NFT en koppel je wallet nergens aan.
          </Text>
        )}

        <Card style={{ marginTop: space.lg }}>
          <Row label="Collectie" value={nft.collection} />
          <Divider />
          <Row label="Floor" value={nft.floorSol ? `${nft.floorSol.toLocaleString('nl-NL')} SOL` : '–'} />
          <Divider />
          <Row label="Adres" value={shortAddress(nft.id)} />
        </Card>

        {nft.traits.length > 0 && (
          <>
            <Text style={[type.label, { marginTop: space.xl, marginBottom: space.sm }]}>Traits</Text>
            <View style={styles.traits}>
              {nft.traits.map((t) => (
                <View key={`${t.type}-${t.value}`} style={styles.trait}>
                  <Text style={[type.small, { fontSize: 12 }]}>{t.type}</Text>
                  <Text style={[type.body, { fontSize: 15 }]}>{t.value}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        <Button
          label="Versturen"
          icon="arrow-up"
          style={{ marginTop: space.xl }}
          disabled={!!reason}
          onPress={() => router.push({ pathname: '/send', params: { nft: nft.id } })}
        />
        {reason && <Text style={[type.small, { textAlign: 'center', marginTop: space.sm, fontSize: 12 }]}>{reason}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 1, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border },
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
