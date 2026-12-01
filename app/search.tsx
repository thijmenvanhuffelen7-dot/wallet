// Zoeken (onderbalk "Zoek in Orbit"). Fase 2: Birdeye token search.
import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../src/components/Icon';
import { EmptyState } from '../src/components/TokenRow';
import { ChangeText, CircleButton, TokenIcon } from '../src/components/ui';
import { formatEur } from '../src/format';
import { tokens, trending } from '../src/mock';
import { colors, fonts, radius, space, type } from '../src/theme';

const ALL = [...tokens, ...trending.filter((t) => !tokens.some((o) => o.symbol === t.symbol))];

export default function Search() {
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const results = query ? ALL.filter((t) => t.symbol.toLowerCase().includes(query) || t.name.toLowerCase().includes(query)) : ALL;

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
        </View>
        <CircleButton icon="close" onPress={() => router.back()} />
      </View>
      <FlatList
        data={results}
        keyExtractor={(t) => t.symbol}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.lg }}
        ListEmptyComponent={<EmptyState text={`Niets gevonden voor "${q}"`} />}
        renderItem={({ item }) => (
          <Pressable style={styles.row} onPress={() => router.replace(`/token/${item.symbol}`)}>
            <TokenIcon symbol={item.symbol} color={item.color} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={type.list}>{item.name}</Text>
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
