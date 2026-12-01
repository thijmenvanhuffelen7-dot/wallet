// Scherm 4 – Tokendetail (sheet). Fase 2: candles + marktdata via Birdeye.
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { CandleChart } from '../../src/components/CandleChart';
import { Button, Card, ChangeText, Pill, Row, TokenIcon } from '../../src/components/ui';
import { formatAmount, formatCompact, formatEur, formatPct } from '../../src/format';
import { findToken, mockCandles, type Token } from '../../src/mock';
import { colors, space, type } from '../../src/theme';

const RANGES = ['LIVE', '1U', '1D', '1W', '1M', '1J', 'ALLES'] as const;
const COUNTS: Record<(typeof RANGES)[number], number> = { LIVE: 30, '1U': 40, '1D': 48, '1W': 42, '1M': 30, '1J': 52, ALLES: 60 };

export default function TokenDetail() {
  const { symbol } = useLocalSearchParams<{ symbol: string }>();
  const token = findToken(symbol ?? '');
  const [range, setRange] = useState<(typeof RANGES)[number]>('1D');

  const candles = useMemo(() => {
    if (!token) return [];
    const list = mockCandles(token.symbol + range, COUNTS[range], token.priceEur);
    // schaal zodat de laatste candle op de huidige prijs eindigt
    const f = token.priceEur / list[list.length - 1].c;
    return list.map((c) => ({ o: c.o * f, h: c.h * f, l: c.l * f, c: c.c * f }));
  }, [token, range]);

  if (!token) {
    return (
      <View style={styles.root}>
        <Text style={type.body}>Token niet gevonden.</Text>
      </View>
    );
  }

  const owned = 'balance' in token ? (token as Token) : null;
  const value = owned ? owned.balance * owned.priceEur : 0;
  const pnlPct = owned?.avgBuyEur ? (owned.priceEur / owned.avgBuyEur - 1) * 100 : 0;
  const pnlEur = owned?.avgBuyEur ? owned.balance * (owned.priceEur - owned.avgBuyEur) : 0;

  return (
    <ScrollView style={{ backgroundColor: colors.card }} contentContainerStyle={styles.root}>
      <View style={styles.head}>
        <TokenIcon symbol={token.symbol} color={token.color} size={40} />
        <View>
          <Text style={type.list}>{token.name}</Text>
          <Text style={type.small}>{token.symbol}</Text>
        </View>
      </View>

      <Text style={[type.balance, { fontSize: 44, marginTop: space.lg }]}>{formatEur(token.priceEur)}</Text>
      <ChangeText pct={token.change24h} style={{ fontSize: 16 }} />

      <View style={{ marginTop: space.lg }}>
        <CandleChart candles={candles} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ranges}>
        {RANGES.map((r) => (
          <Pill key={r} label={r} small active={range === r} onPress={() => setRange(r)} />
        ))}
      </ScrollView>

      {owned && (
        <Card style={styles.position}>
          <Text style={type.label}>Jouw positie</Text>
          <Text style={[type.h1, { marginTop: space.xs }]}>{formatEur(value)}</Text>
          <Text style={type.small}>
            {formatAmount(owned.balance)} {owned.symbol}
          </Text>
          {owned.avgBuyEur !== undefined && (
            <>
              <Row label="Gem. aankoopprijs" value={formatEur(owned.avgBuyEur)} />
              <Row
                label="Winst / verlies"
                value={`${pnlEur >= 0 ? '+' : ''}${formatEur(pnlEur)} (${formatPct(pnlPct)})`}
                valueStyle={{ color: pnlEur >= 0 ? colors.gain : colors.loss }}
              />
            </>
          )}
        </Card>
      )}

      <Card style={{ marginTop: space.md, backgroundColor: colors.bg }}>
        <Text style={type.label}>Info</Text>
        <Row label="Marktwaarde" value={token.marketCapEur ? formatCompact(token.marketCapEur) : '–'} />
        <Row label="Liquiditeit" value={'liquidityEur' in token && token.liquidityEur ? formatCompact(token.liquidityEur) : '–'} />
        <Row label="Holders" value={'holders' in token && token.holders ? token.holders.toLocaleString('nl-NL') : '–'} />
        <Row label="Volume 24u" value={'volume24hEur' in token && token.volume24hEur ? formatCompact(token.volume24hEur) : '–'} />
      </Card>

      <View style={styles.actions}>
        <Button
          label="Kopen"
          style={{ flex: 1 }}
          onPress={() => router.push({ pathname: '/swap', params: { to: token.symbol } })}
        />
        <Button
          label="Verkopen"
          variant="secondary"
          style={{ flex: 1 }}
          disabled={!owned}
          onPress={() => router.push({ pathname: '/swap', params: { from: token.symbol } })}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { padding: space.xl, paddingBottom: 48 },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  ranges: { gap: space.sm, paddingVertical: space.md },
  position: { marginTop: space.md, backgroundColor: colors.bg },
  actions: { flexDirection: 'row', gap: space.md, marginTop: space.xl },
});
