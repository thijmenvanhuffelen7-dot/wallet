// Scherm 4 – Tokendetail (sheet): chart + marktdata via Birdeye, positie uit portfolio.
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useCandles, useMarketToken, usePortfolio } from '../../src/api/hooks';
import { CandleChart } from '../../src/components/CandleChart';
import { Icon } from '../../src/components/Icon';
import { Button, Card, ChangeText, EmptyState, ErrorState, FadeIn, Pill, Row, Skeleton, TokenIcon } from '../../src/components/ui';
import { formatAmount, formatCompact, formatEur, shortAddress } from '../../src/format';
import type { Range } from '../../src/types';
import { colors, space, type } from '../../src/theme';

const RANGES: Range[] = ['LIVE', '1U', '1D', '1W', '1M', '1J', 'ALLES'];
const RANGE_SPOKEN: Record<Range, string> = {
  LIVE: 'live',
  '1U': 'afgelopen uur',
  '1D': 'afgelopen dag',
  '1W': 'afgelopen week',
  '1M': 'afgelopen maand',
  '1J': 'afgelopen jaar',
  ALLES: 'alles',
};
const CHART_HEIGHT = 220;

/** Skelet in de vorm van het echte scherm, zodat er niets verspringt als de data binnenkomt. */
function TokenSkeleton() {
  return (
    <View style={[styles.root, { flex: 1, backgroundColor: colors.card }]} accessibilityLabel="Token laden" accessibilityRole="progressbar">
      <View style={styles.head}>
        <Skeleton width={40} height={40} radius={20} />
        <View style={{ flex: 1, gap: 8 }}>
          <Skeleton width="50%" height={16} />
          <Skeleton width="20%" height={12} />
        </View>
      </View>
      <Skeleton width="60%" height={44} style={{ marginTop: space.lg }} />
      <Skeleton width={70} height={14} style={{ marginTop: space.sm }} />
      <Skeleton height={CHART_HEIGHT} radius={16} style={{ marginTop: space.lg }} />
    </View>
  );
}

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

  const [copied, setCopied] = useState(false);

  if (market.isLoading && !owned) return <TokenSkeleton />;
  if (market.error && !owned && !info) {
    return (
      <View style={[styles.root, { flex: 1, justifyContent: 'center', backgroundColor: colors.card }]}>
        <ErrorState title="Token niet gevonden" error={market.error} onRetry={() => market.refetch()} />
      </View>
    );
  }

  const value = owned ? owned.balance * owned.priceEur : 0;
  const candleData = candles.data ?? [];

  async function copyMint() {
    if (!mint) return;
    await Clipboard.setStringAsync(mint);
    Haptics.selectionAsync().catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }

  function pickRange(r: Range) {
    if (r === range) return;
    Haptics.selectionAsync().catch(() => {});
    setRange(r);
  }

  return (
    <ScrollView style={{ backgroundColor: colors.card }} contentContainerStyle={styles.root}>
      <FadeIn>
      <View style={styles.head} accessible accessibilityRole="header" accessibilityLabel={`${name}, ${symbol}`}>
        <TokenIcon symbol={symbol} color={color} logo={logo} mint={mint} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={type.list} numberOfLines={1}>{name}</Text>
          <Text style={type.small}>{symbol}</Text>
        </View>
      </View>

      <Text
        style={[type.balance, { fontSize: 44, marginTop: space.lg }]}
        adjustsFontSizeToFit
        numberOfLines={1}
        accessibilityLabel={`Koers ${formatEur(price)}`}
      >
        {formatEur(price)}
      </Text>
      <ChangeText pct={change} style={{ fontSize: 16 }} />

      <View style={{ marginTop: space.lg, height: CHART_HEIGHT, justifyContent: 'center' }}>
        {candles.isLoading ? (
          <Skeleton height={CHART_HEIGHT} radius={16} />
        ) : candles.error ? (
          <ErrorState title="Grafiek niet beschikbaar" error={candles.error} onRetry={() => candles.refetch()} />
        ) : candleData.length === 0 ? (
          <EmptyState icon="clock" text="Nog geen koersgeschiedenis voor deze periode." />
        ) : (
          <View style={{ opacity: candles.isFetching ? 0.5 : 1 }}>
            <CandleChart candles={candleData} height={CHART_HEIGHT} rangeLabel={RANGE_SPOKEN[range]} />
          </View>
        )}
      </View>

      <View style={styles.ranges} accessibilityRole="tablist" accessibilityLabel="Periode grafiek">
        {RANGES.map((r) => (
          <Pill key={r} label={r} small active={range === r} onPress={() => pickRange(r)} />
        ))}
      </View>
      </FadeIn>

      {owned && owned.balance > 0 && (
        <Card style={styles.position}>
          <Text style={type.label} accessibilityRole="header">
            Jouw positie
          </Text>
          <Text style={[type.h1, { marginTop: space.xs }]}>{formatEur(value)}</Text>
          <Text style={type.small}>
            {formatAmount(owned.balance)} {owned.symbol}
          </Text>
        </Card>
      )}

      <Card style={{ marginTop: space.md, backgroundColor: colors.bg }}>
        <Text style={type.label} accessibilityRole="header">
          Info
        </Text>
        <Row label="Marktwaarde" value={info?.marketCapEur ? formatCompact(info.marketCapEur) : '–'} />
        <Row label="Liquiditeit" value={info?.liquidityEur ? formatCompact(info.liquidityEur) : '–'} />
        <Row label="Holders" value={info?.holders ? info.holders.toLocaleString('nl-NL') : '–'} />
        <Row label="Volume 24u" value={info?.volume24hEur ? formatCompact(info.volume24hEur) : '–'} />
        <Pressable
          onPress={copyMint}
          disabled={!mint}
          accessibilityRole="button"
          accessibilityLabel={copied ? 'Contractadres gekopieerd' : 'Contractadres kopiëren'}
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <Row
            label="Contract"
            value={
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Text style={[type.body, { fontSize: 15 }]}>{copied ? 'Gekopieerd' : mint ? shortAddress(mint) : '–'}</Text>
                <Icon name={copied ? 'check' : 'copy'} size={15} color={copied ? colors.gain : colors.textSecondary} />
              </View>
            }
          />
        </Pressable>
      </Card>

      {info?.liquidityEur !== undefined && info?.liquidityEur !== null && info.liquidityEur < 10_000 && (
        <View style={styles.warning} accessible accessibilityRole="alert">
          <Icon name="warning" size={18} color={colors.loss} />
          <Text style={[type.small, { color: colors.loss, flex: 1 }]}>
            Lage liquiditeit: grote kans op flinke koersschommelingen of een scam-token.
          </Text>
        </View>
      )}

      <View style={styles.actions}>
        <Button label="Kopen" style={{ flex: 1 }} onPress={() => router.push({ pathname: '/swap', params: { to: mint } })} />
        <Button
          label="Verkopen"
          variant="secondary"
          style={{ flex: 1 }}
          disabled={!owned || owned.balance <= 0}
          hint={!owned || owned.balance <= 0 ? `Je hebt geen ${symbol || 'tokens'} om te verkopen` : undefined}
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
  actions: { flexDirection: 'row', gap: space.md, marginTop: space.xl },
});
