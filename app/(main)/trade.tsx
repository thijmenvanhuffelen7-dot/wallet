// Scherm 11 – Ontdekken (Trade). Fase 2: trending + markten via Birdeye/DexScreener.
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../src/components/Icon';
import { Card, ChangeText, Pill, TokenIcon } from '../../src/components/ui';
import { formatCompact, formatEur } from '../../src/format';
import { trending } from '../../src/mock';
import { colors, space, type } from '../../src/theme';

const FILTERS = ['Trending', 'Stijgers', 'Dalers', 'Marktwaarde'] as const;
type Filter = (typeof FILTERS)[number];

export default function Trade() {
  const [filter, setFilter] = useState<Filter>('Trending');

  const list = useMemo(() => {
    const copy = [...trending];
    if (filter === 'Trending') return copy.sort((a, b) => b.viewers - a.viewers);
    if (filter === 'Stijgers') return copy.sort((a, b) => b.change24h - a.change24h);
    if (filter === 'Dalers') return copy.sort((a, b) => a.change24h - b.change24h);
    return copy.sort((a, b) => b.marketCapEur - a.marketCapEur);
  }, [filter]);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 120, paddingTop: space.md }}>
      <Text style={[type.h1, { paddingHorizontal: space.lg }]}>Trending</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
        {trending.slice(0, 4).map((t) => (
          <Pressable key={t.symbol} onPress={() => router.push(`/token/${t.symbol}`)}>
            <Card style={styles.trendCard}>
              <TokenIcon symbol={t.symbol} color={t.color} size={40} />
              <Text style={[type.list, { marginTop: space.md }]}>{t.symbol}</Text>
              <Text style={type.small}>{formatEur(t.priceEur)}</Text>
              <ChangeText pct={t.change24h} />
              <View style={styles.viewers}>
                <Icon name="eye" size={14} color={colors.textSecondary} />
                <Text style={[type.small, { fontSize: 12 }]}>{t.viewers.toLocaleString('nl-NL')} kijkers</Text>
              </View>
            </Card>
          </Pressable>
        ))}
      </ScrollView>

      <Text style={[type.h1, { paddingHorizontal: space.lg, marginTop: space.xl }]}>Markten</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {FILTERS.map((f) => (
          <Pill key={f} label={f} small active={filter === f} onPress={() => setFilter(f)} />
        ))}
      </ScrollView>

      <View style={{ paddingHorizontal: space.lg }}>
        {list.map((t, i) => (
          <Pressable key={t.symbol} onPress={() => router.push(`/token/${t.symbol}`)} style={styles.rank}>
            <Text style={[type.small, { width: 22 }]}>{i + 1}</Text>
            <TokenIcon symbol={t.symbol} color={t.color} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={type.list}>{t.name}</Text>
              <Text style={type.small}>{formatCompact(t.marketCapEur)} MC</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={type.list}>{formatEur(t.priceEur)}</Text>
              <ChangeText pct={t.change24h} />
            </View>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cards: { paddingHorizontal: space.lg, gap: space.md, paddingTop: space.md },
  trendCard: { width: 150 },
  viewers: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: space.sm },
  filters: { paddingHorizontal: space.lg, gap: space.sm, paddingVertical: space.md },
  rank: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
