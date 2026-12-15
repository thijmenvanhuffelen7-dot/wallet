// Zoeken (onderbalk "Zoek in Orbit"): eigen tokens + Birdeye-zoekresultaten.
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePortfolio, useTokenSearch, useTrending } from '../src/api/hooks';
import { Icon } from '../src/components/Icon';
import { EmptyState } from '../src/components/TokenRow';
import { ChangeText, CircleButton, TokenIcon } from '../src/components/ui';
import { formatEur } from '../src/format';
import type { MarketToken } from '../src/types';
import { colors, fonts, radius, space, type } from '../src/theme';

export default function Search() {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const portfolio = usePortfolio();
  const trending = useTrending();
  const remote = useTokenSearch(q);

  const own: MarketToken[] = (portfolio.data?.tokens ?? []).filter((t) => !t.spam);
  const localMatches = query ? own.filter((t) => `${t.symbol} ${t.name} ${t.mint}`.toLowerCase().includes(query)) : own;
  const extra = query ? (remote.data ?? []) : (trending.data ?? []);
  const results = [...localMatches, ...extra.filter((r) => !localMatches.some((l) => l.mint === r.mint))];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.bar}>
        <View style={styles.input}>
          <Icon name="search" size={20} color={colors.textSecondary} />
          <TextInput
            value={q}
            onChangeText={setQ}
            autoFocus
            placeholder="Zoek in Orbit"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            style={styles.text}
          />
          {remote.isFetching && <ActivityIndicator color={colors.accent} size="small" />}
        </View>
        <CircleButton icon="close" label="Zoeken sluiten" onPress={() => router.back()} />
      </View>
      <FlatList
        data={results}
        keyExtractor={(t) => t.mint}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.lg }}
        ListHeaderComponent={!query ? <Text style={[type.label, { marginBottom: space.sm }]}>Jouw tokens en trending</Text> : undefined}
        ListEmptyComponent={query.length >= 2 && !remote.isFetching ? <EmptyState text={`Niets gevonden voor "${q}"`} /> : undefined}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => router.replace(`/token/${item.mint}`)}>
            <TokenIcon symbol={item.symbol} color={item.color} logo={item.logo} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={type.list} numberOfLines={1}>{item.name}</Text>
              <Text style={type.small}>{item.symbol}</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={type.body}>{formatEur(item.priceEur)}</Text>
              <ChangeText pct={item.change24h} />
            </View>
          </Pressable>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg },
  input: {
    flex: 1,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
  },
  text: { flex: 1, color: colors.text, fontFamily: fonts.medium, fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
