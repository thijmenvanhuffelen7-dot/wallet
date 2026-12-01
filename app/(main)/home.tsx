// Scherm 3 – Home. Fase 1: vervang `tokens` door data uit de Helius-proxy (Supabase Edge Function).
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../src/components/Icon';
import { EmptyState, TokenRow } from '../../src/components/TokenRow';
import { Button, Card, Pill } from '../../src/components/ui';
import { formatEur, formatPct } from '../../src/format';
import { change24hEur, nfts, staking, tokens, totalBalanceEur, WALLET } from '../../src/mock';
import { colors, fonts, space, type } from '../../src/theme';

export default function Home() {
  const [refreshing, setRefreshing] = useState(false);
  const [tab, setTab] = useState<'tokens' | 'nfts'>('tokens');
  const total = totalBalanceEur();
  const change = change24hEur();
  const changePct = (change / (total - change)) * 100;
  const up = change >= 0;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await new Promise((r) => setTimeout(r, 700)); // TODO fase 1: echte fetch
    setRefreshing(false);
  }, []);

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    >
      <Pressable style={styles.walletPicker}>
        <Text style={[type.body, { color: colors.textSecondary }]}>{WALLET.name}</Text>
        <Icon name="chevron-down" size={16} color={colors.textSecondary} />
      </Pressable>

      <Text style={type.balance} adjustsFontSizeToFit numberOfLines={1}>
        {formatEur(total)}
      </Text>
      <Text style={[styles.change, { color: up ? colors.gain : colors.loss }]}>
        {up ? '+' : ''}
        {formatEur(change)}  {formatPct(changePct)}
      </Text>

      <View style={styles.actions}>
        <Button label="Versturen" icon="arrow-up" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/send')} />
        <Button label="Ontvangen" icon="arrow-down" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/receive')} />
      </View>

      <Card style={styles.staking}>
        <View style={{ flex: 1 }}>
          <Text style={type.list}>SOL staken</Text>
          <Text style={type.small}>Verdien ongeveer {staking.apy.toLocaleString('nl-NL')}% per jaar</Text>
        </View>
        <Pill label="Bekijk" small active />
      </Card>

      <View style={styles.segment}>
        <Pill label="Tokens" small active={tab === 'tokens'} onPress={() => setTab('tokens')} />
        <Pill label="NFT's" small active={tab === 'nfts'} onPress={() => setTab('nfts')} />
      </View>

      {tab === 'tokens' ? (
        tokens.length ? (
          tokens.map((t) => <TokenRow key={t.mint} token={t} onPress={() => router.push(`/token/${t.symbol}`)} />)
        ) : (
          <EmptyState text="Nog geen tokens. Ontvang SOL om te beginnen." />
        )
      ) : (
        <Pressable onPress={() => router.push('/nfts')}>
          <Card style={styles.staking}>
            <Icon name="grid" color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text style={type.list}>{nfts.length} NFT's</Text>
              <Text style={type.small}>Bekijk je galerij</Text>
            </View>
            <Icon name="chevron-right" color={colors.textSecondary} />
          </Card>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.lg, paddingBottom: 120, paddingTop: space.md },
  walletPicker: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: space.xs },
  change: { fontFamily: fonts.semibold, fontSize: 17, marginTop: space.xs },
  actions: { flexDirection: 'row', gap: space.md, marginTop: space.xl },
  staking: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xl },
  segment: { flexDirection: 'row', gap: space.sm, marginTop: space.xl, marginBottom: space.xs },
});
