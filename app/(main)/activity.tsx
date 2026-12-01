// Scherm 10 – Activiteit. Fase 1: Helius parsed transaction history.
import * as Linking from 'expo-linking';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { Icon, type IconName } from '../../src/components/Icon';
import { EmptyState } from '../../src/components/TokenRow';
import { activity, type Activity } from '../../src/mock';
import { colors, space, type } from '../../src/theme';

const ICONS: Record<Activity['kind'], IconName> = { sent: 'arrow-up', received: 'arrow-down', swap: 'swap' };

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
      ListEmptyComponent={<EmptyState text="Nog geen transacties." />}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => <Text style={[type.label, styles.section]}>{section.title}</Text>}
      renderItem={({ item }) => (
        <Pressable
          style={styles.row}
          onPress={() => Linking.openURL(`https://solscan.io/tx/${item.signature}`)}
        >
          <View style={styles.icon}>
            <Icon name={ICONS[item.kind]} size={20} color={colors.text} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={type.list}>{item.title}</Text>
            <Text style={type.small}>{item.subtitle}</Text>
          </View>
          <Text style={[type.body, { color: item.positive ? colors.gain : colors.text }]}>{item.amount}</Text>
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
