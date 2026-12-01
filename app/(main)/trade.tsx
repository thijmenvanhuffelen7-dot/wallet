// Scherm 11 – Ontdekken (Trade): trending + markten via Birdeye (Supabase-proxy).
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Icon } from '../../src/components/Icon';
import { Card, ChangeText, Pill, QueryState, TokenIcon } from '../../src/components/ui';
import { useTrending } from '../../src/api/hooks';
import { formatCompact, formatEur } from '../../src/format';
import { colors, space, type } from '../../src/theme';

const FILTERS = ['Trending', 'Stijgers', 'Dalers', 'Marktwaarde'] as const;
type Filter = (typeof FILTERS)[number];

export default function Trade() {
  const [filter, setFilter] = useState<Filter>('Trending');
  const query = useTrending();
  const trending = useMemo(() => query.data ?? [], [query.data]);

  const list = useMemo(() => {
    const copy = [...trending];
    if (filter === 'Trending') return copy; // al gesorteerd door Birdeye
    if (filter === 'Stijgers') return copy.sort((a, b) => b.change24h - a.change24h);
    if (filter === 'Dalers') return copy.sort((a, b) => a.change24h - b.change24h);
    return copy.sort((a, b) => (b.marketCapEur ?? 0) - (a.marketCapEur ?? 0));
  }, [filter, trending]);

  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 120, paddingTop: space.md }}>
      <Text style={[type.h1, { paddingHorizontal: space.lg }]}>Trending</Text>
      <QueryState loading={query.isLoading} error={query.error} onRetry={() => query.refetch()} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cards}>
        {trending.slice(0, 4).map((t) => (
          <Pressable key={t.mint} onPress={() => router.push(`/token/${t.mint}`)}>
            <Card style={styles.trendCard}>
              <TokenIcon symbol={t.symbol} color={t.color} logo={t.logo} size={40} />
              <Text style={[type.list, { marginTop: space.md }]} numberOfLines={1}>{t.symbol}</Text>
              <Text style={type.small}>{formatEur(t.priceEur)}</Text>
              <ChangeText pct={t.change24h} />
              {!!t.viewers && (
                <View style={styles.viewers}>
                  <Icon name="eye" size={14} color={colors.textSecondary} />
                  <Text style={[type.small, { fontSize: 12 }]}>{t.viewers.toLocaleString('nl-NL')} kijkers</Text>
                </View>
              )}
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
          <Pressable key={t.mint} onPress={() => router.push(`/token/${t.mint}`)} style={styles.rank}>
            <Text style={[type.small, { width: 22 }]}>{i + 1}</Text>
            <TokenIcon symbol={t.symbol} color={t.color} logo={t.logo} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={type.list} numberOfLines={1}>{t.name}</Text>
              <Text style={type.small}>{t.marketCapEur ? `${formatCompact(t.marketCapEur)} MC` : t.symbol}</Text>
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
