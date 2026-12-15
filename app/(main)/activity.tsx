// Scherm 10 – Activiteit: Helius Enhanced Transactions via Supabase, per 50 bijgeladen bij het scrollen.
import * as Linking from 'expo-linking';
import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { useActivity } from '../../src/api/hooks';
import { useManualRefresh } from '../../src/query';
import { QueryState } from '../../src/components/ui';
import { explorerTx } from '../../src/config';
import { Icon, type IconName } from '../../src/components/Icon';
import { EmptyState } from '../../src/components/TokenRow';
import type { Activity } from '../../src/types';
import { colors, space, type } from '../../src/theme';

const ICONS: Record<Activity['kind'], IconName> = { sent: 'arrow-up', received: 'arrow-down', swap: 'swap', other: 'external' };

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Vandaag';
  if (d.toDateString() === yesterday.toDateString()) return 'Gisteren';
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
}

export default function ActivityScreen() {
  const query = useActivity();
  const { refreshing, onRefresh } = useManualRefresh(query.refetch);
  const activity = query.items;
  const sections = Object.values(
    activity.reduce<Record<string, { title: string; data: Activity[] }>>((acc, a) => {
      const key = dayLabel(a.date);
      (acc[key] ??= { title: key, data: [] }).data.push(a);
      return acc;
    }, {}),
  );

  return (
    <SectionList
      sections={sections}
      keyExtractor={(a) => a.id}
      contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 120 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      ListEmptyComponent={
        query.isLoading || query.error ? (
          <QueryState loading={query.isLoading} error={query.error} onRetry={() => query.refetch()} />
        ) : (
          <EmptyState text="Nog geen transacties." />
        )
      }
      stickySectionHeadersEnabled={false}
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) query.fetchNextPage();
      }}
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <ActivityIndicator color={colors.accent} style={{ marginVertical: space.xl }} />
        ) : query.isFetchNextPageError ? (
          <Pressable onPress={() => query.fetchNextPage()} style={{ paddingVertical: space.xl, alignItems: 'center' }}>
            <Text style={[type.body, { color: colors.accent }]}>Oudere transacties opnieuw laden</Text>
          </Pressable>
        ) : undefined
      }
      renderSectionHeader={({ section }) => <Text style={[type.label, styles.section]}>{section.title}</Text>}
      renderItem={({ item }) => (
        <Pressable
          style={styles.row}
          onPress={() => Linking.openURL(explorerTx(item.signature))}
        >
          <View style={styles.icon}>
            <Icon name={ICONS[item.kind]} size={20} color={colors.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={type.list}>{item.title}</Text>
            <Text style={type.small} numberOfLines={1}>
              {item.failed ? 'Mislukt · ' : ''}
              {item.subtitle}
            </Text>
          </View>
          <Text style={[type.body, { color: item.positive ? colors.gain : colors.text, maxWidth: '45%' }]} numberOfLines={1}>{item.amount}</Text>
        </Pressable>
      )}
    />
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.xl, marginBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
