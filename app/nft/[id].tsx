// Scherm 13 – NFT-detail: afbeelding, traits, collectie, versturen. Geen NFT-aankopen in de app (App Store-regels).
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNfts } from '../../src/api/hooks';
import { Icon } from '../../src/components/Icon';
import { NftImage } from '../../src/components/NftImage';
import { Button, Card, Divider, EmptyState, ErrorState, FadeIn, Header, Row, Skeleton } from '../../src/components/ui';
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
        {query.isLoading ? (
          <View style={{ padding: space.lg }} accessibilityLabel="NFT laden" accessibilityRole="progressbar">
            <View style={{ aspectRatio: 1 }}>
              <Skeleton height={0} radius={radius.card} style={{ flex: 1 }} />
            </View>
            <Skeleton width="60%" height={26} style={{ marginTop: space.lg }} />
            <Skeleton width="35%" height={14} style={{ marginTop: space.sm }} />
          </View>
        ) : query.error ? (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <EmptyState
            icon="image"
            title="NFT niet gevonden"
            text="Deze NFT staat niet (meer) in je wallet. Misschien heb je hem verstuurd."
            action="Naar galerij"
            onAction={() => router.replace('/nfts')}
          />
        )}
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
        <FadeIn>
        <View accessible accessibilityRole="image" accessibilityLabel={`Afbeelding van ${nft.name}`}>
          <NftImage uri={nft.image} color={nft.color} recyclingKey={nft.id} iconSize={48} style={styles.image} />
        </View>
        <Text style={[type.h1, { marginTop: space.lg }]} accessibilityRole="header">
          {nft.name}
        </Text>
        <Text style={type.small}>{nft.collection}</Text>

        {nft.spam && (
          <View style={styles.warning} accessible accessibilityRole="alert">
            <Icon name="warning" size={18} color={colors.loss} />
            <Text style={[type.small, { color: colors.loss, flex: 1 }]}>
              Waarschijnlijk spam. Klik nooit op links in deze NFT en koppel je wallet nergens aan.
            </Text>
          </View>
        )}
        </FadeIn>

        <Card style={{ marginTop: space.lg }}>
          <Row label="Collectie" value={nft.collection} />
          <Divider />
          <Row label="Floor" value={nft.floorSol ? `${nft.floorSol.toLocaleString('nl-NL')} SOL` : '–'} />
          <Divider />
          <Row label="Adres" value={shortAddress(nft.id)} />
        </Card>

        {nft.traits.length > 0 && (
          <>
            <Text style={[type.label, { marginTop: space.xl, marginBottom: space.sm }]} accessibilityRole="header">
              Kenmerken
            </Text>
            <View style={styles.traits}>
              {nft.traits.map((t) => (
                <View key={`${t.type}-${t.value}`} style={styles.trait} accessible accessibilityLabel={`${t.type}: ${t.value}`}>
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
          hint={reason ?? undefined}
          onPress={() => router.push({ pathname: '/send', params: { nft: nft.id } })}
        />
        {reason && <Text style={[type.small, { textAlign: 'center', marginTop: space.sm, fontSize: 12 }]}>{reason}</Text>}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  image: { width: '100%', aspectRatio: 1, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  warning: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.md,
    padding: space.md,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.loss,
  },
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
