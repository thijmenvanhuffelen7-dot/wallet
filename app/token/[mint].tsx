// Scherm 4 – Tokendetail (sheet): chart + marktdata via Birdeye, positie uit portfolio.
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCandles, useMarketToken, usePortfolio } from '../../src/api/hooks';
import { CandleChart } from '../../src/components/CandleChart';
import { Button, Card, ChangeText, Pill, Row, TokenIcon } from '../../src/components/ui';
import { formatAmount, formatCompact, formatEur, shortAddress } from '../../src/format';
import type { Range } from '../../src/types';
import { colors, space, type } from '../../src/theme';

const RANGES: Range[] = ['LIVE', '1U', '1D', '1W', '1M', '1J', 'ALLES'];

export default function TokenDetail() {
  const { mint } = useLocalSearchParams<{ mint: string }>();
  const [range, setRange] = useState<Range>('1D');
  const portfolio = usePortfolio();
  const owned = portfolio.data?.tokens.find((t) => t.mint === mint) ?? null;
  const market = useMarketToken(mint);
  const info = market.data;
  const price = info?.priceEur ?? owned?.priceEur ?? 0;
  const candles = useCandles(mint, range, price);

  const symbol = info?.symbol ?? owned?.symbol ?? '';
  const name = info?.name ?? owned?.name ?? (mint ? shortAddress(mint) : '');
  const color = info?.color ?? owned?.color ?? colors.accent;
  const logo = info?.logo ?? owned?.logo;
  const change = info?.change24h ?? owned?.change24h ?? 0;

  if (market.isLoading && !owned) {
    return (
      <View style={[styles.root, { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card }]}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  const value = owned ? owned.balance * owned.priceEur : 0;

  return (
    <ScrollView style={{ backgroundColor: colors.card }} contentContainerStyle={styles.root}>
      <View style={styles.head}>
        <TokenIcon symbol={symbol} color={color} logo={logo} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={type.list} numberOfLines={1}>{name}</Text>
          <Text style={type.small}>{symbol}</Text>
        </View>
      </View>

      <Text style={[type.balance, { fontSize: 44, marginTop: space.lg }]} adjustsFontSizeToFit numberOfLines={1}>
        {formatEur(price)}
      </Text>
      <ChangeText pct={change} style={{ fontSize: 16 }} />

      <View style={{ marginTop: space.lg, height: 220, justifyContent: 'center' }}>
        {candles.isLoading ? (
          <ActivityIndicator color={colors.accent} />
        ) : candles.error ? (
          <Text style={[type.small, { textAlign: 'center' }]}>Geen grafiekdata beschikbaar.</Text>
        ) : (
          <CandleChart candles={candles.data ?? []} />
        )}
      </View>

      <View style={styles.ranges}>
        {RANGES.map((r) => (
          <Pill key={r} label={r} small active={range === r} onPress={() => setRange(r)} />
        ))}
      </View>

      {owned && owned.balance > 0 && (
        <Card style={styles.position}>
          <Text style={type.label}>Jouw positie</Text>
          <Text style={[type.h1, { marginTop: space.xs }]}>{formatEur(value)}</Text>
          <Text style={type.small}>
            {formatAmount(owned.balance)} {owned.symbol}
          </Text>
        </Card>
      )}

      <Card style={{ marginTop: space.md, backgroundColor: colors.bg }}>
        <Text style={type.label}>Info</Text>
        <Row label="Marktwaarde" value={info?.marketCapEur ? formatCompact(info.marketCapEur) : '–'} />
        <Row label="Liquiditeit" value={info?.liquidityEur ? formatCompact(info.liquidityEur) : '–'} />
        <Row label="Holders" value={info?.holders ? info.holders.toLocaleString('nl-NL') : '–'} />
        <Row label="Volume 24u" value={info?.volume24hEur ? formatCompact(info.volume24hEur) : '–'} />
        <Row label="Contract" value={mint ? shortAddress(mint) : '–'} />
      </Card>

      {info?.liquidityEur !== undefined && info?.liquidityEur !== null && info.liquidityEur < 10_000 && (
        <Text style={[type.small, { color: colors.loss, marginTop: space.md }]}>
          Lage liquiditeit: grote kans op flinke koersschommelingen of een scam-token.
        </Text>
      )}

      <View style={styles.actions}>
        <Button label="Kopen" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/swap', params: { to: mint } })} />
        <Button
          label="Verkopen"
          variant="secondary"
          style={{ flex: 1 }}
          disabled={!owned || owned.balance <= 0}
          onPress={() => router.push({ pathname: '/swap', params: { from: mint } })}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: space.xl, paddingBottom: 48 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ranges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingVertical: space.md },
  position: { marginTop: space.md, backgroundColor: colors.bg },
  actions: { flexDirection: 'row', gap: space.md, marginTop: space.xl },
});
