// Scherm 10 – Activiteit: Helius Enhanced Transactions via Supabase, per 50 bijgeladen bij het scrollen.
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { memo, useCallback, useMemo } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { useActivity } from '../../src/api/hooks';
import { useManualRefresh } from '../../src/query';
import { EmptyState, QueryState } from '../../src/components/ui';
import { explorerTx } from '../../src/config';
import { Icon, type IconName } from '../../src/components/Icon';
import type { Activity } from '../../src/types';
import { colors, space, type } from '../../src/theme';

const ICONS: Record<Activity['kind'], IconName> = { sent: 'arrow-up', received: 'arrow-down', swap: 'swap', other: 'external' };
const KIND_LABEL: Record<Activity['kind'], string> = { sent: 'Verstuurd', received: 'Ontvangen', swap: 'Swap', other: 'Transactie' };

function dayLabel(d: Date): string {
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Vandaag';
  if (d.toDateString() === yesterday.toDateString()) return 'Gisteren';
  const sameYear = d.getFullYear() === today.getFullYear();
  return d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }) });
}

const timeLabel = (d: Date) => d.toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' });

function iconColor(a: Activity): string {
  if (a.failed) return colors.loss;
  if (a.kind === 'received' || a.positive) return colors.gain;
  if (a.kind === 'swap') return colors.accent;
  return colors.text;
}

const ActivityRow = memo(function ActivityRow({ item }: { item: Activity }) {
  const date = new Date(item.date);
  const tint = iconColor(item);
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
      onPress={() => Linking.openURL(explorerTx(item.signature))}
      accessibilityRole="link"
      accessibilityLabel={`${item.failed ? 'Mislukt: ' : ''}${KIND_LABEL[item.kind]}, ${item.title}, ${item.amount}, ${dayLabel(date)} om ${timeLabel(date)}`}
      accessibilityHint="Opent de transactie in de explorer"
    >
      <View style={[styles.icon, item.failed && { borderColor: colors.loss }]}>
        <Icon name={item.failed ? 'warning' : ICONS[item.kind]} size={20} color={tint} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={type.list} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={type.small} numberOfLines={1}>
          {item.failed ? <Text style={{ color: colors.loss }}>Mislukt · </Text> : null}
          {timeLabel(date)}
          {item.subtitle ? ` · ${item.subtitle}` : ''}
        </Text>
      </View>
      <Text
        style={[
          type.body,
          styles.amount,
          { color: item.failed ? colors.textSecondary : item.positive ? colors.gain : colors.text },
          item.failed && { textDecorationLine: 'line-through' },
        ]}
        numberOfLines={1}
      >
        {item.amount}
      </Text>
    </Pressable>
  );
});

export default function ActivityScreen() {
  const query = useActivity();
  const { refreshing, onRefresh } = useManualRefresh(query.refetch);

  const sections = useMemo(() => {
    const groups: { title: string; data: Activity[] }[] = [];
    for (const a of query.items) {
      const key = dayLabel(new Date(a.date));
      const last = groups[groups.length - 1];
      if (last && last.title === key) last.data.push(a);
      else groups.push({ title: key, data: [a] });
    }
    return groups;
  }, [query.items]);

  const renderItem = useCallback(({ item }: { item: Activity }) => <ActivityRow item={item} />, []);

  return (
    <SectionList
      sections={sections}
      keyExtractor={(a) => a.id}
      contentContainerStyle={{ paddingHorizontal: space.lg, paddingBottom: 120, paddingTop: space.md }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
      ListHeaderComponent={
        <Text style={type.h1} accessibilityRole="header">
          Activiteit
        </Text>
      }
      ListEmptyComponent={
        query.isLoading || query.error ? (
          <View style={{ marginTop: space.lg }}>
            <QueryState loading={query.isLoading} skeleton={6} error={query.error} onRetry={() => query.refetch()} />
          </View>
        ) : (
          <EmptyState
            icon="clock"
            title="Nog geen activiteit"
            text="Je verstuurde en ontvangen transacties verschijnen hier."
            action="Ontvangen"
            onAction={() => router.push('/receive')}
          />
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
      renderSectionHeader={({ section }) => (
        <Text style={[type.label, styles.section]} accessibilityRole="header">
          {section.title}
        </Text>
      )}
      renderItem={renderItem}
      initialNumToRender={14}
    />
  );
}

const styles = StyleSheet.create({
  section: { marginTop: space.xl, marginBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  amount: { maxWidth: '45%' },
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
