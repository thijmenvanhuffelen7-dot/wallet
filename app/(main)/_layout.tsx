// Hoofdschermen: avatar + pills (Home, Trade, Activiteit) bovenin,
// zwevende zoekbalk "Zoek in Orbit" + ronde +-knop (opent Swap) onderin.
import { Redirect, router, Slot, usePathname } from 'expo-router';
import { useAuth } from '../../src/auth';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../src/components/Icon';
import { CircleButton, Pill } from '../../src/components/ui';
import { WALLET } from '../../src/mock';
import { colors, fonts, radius, space } from '../../src/theme';

const TABS = [
  { href: '/home', label: 'Home' },
  { href: '/trade', label: 'Trade' },
  { href: '/activity', label: 'Activiteit' },
] as const;

export default function MainLayout() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { user } = useAuth();

  if (!user) return <Redirect href="/" />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={styles.top}>
        <Pressable onPress={() => router.push('/settings')} style={styles.avatar} hitSlop={6}>
          <Text style={styles.avatarText}>{WALLET.username.slice(1, 2).toUpperCase()}</Text>
        </Pressable>
        <View style={styles.tabs}>
          {TABS.map((t) => (
            <Pill key={t.href} label={t.label} active={pathname === t.href} onPress={() => router.replace(t.href)} />
          ))}
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <Slot />
      </View>

      <View style={[styles.bottom, { bottom: Math.max(insets.bottom, space.lg) }]} pointerEvents="box-none">
        <Pressable style={styles.search} onPress={() => router.push('/search')}>
          <Icon name="search" color={colors.textSecondary} size={20} />
          <Text style={styles.searchText}>Zoek in Orbit</Text>
        </Pressable>
        <CircleButton icon="plus" size={56} accent onPress={() => router.push('/swap')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    gap: space.md,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: fonts.extrabold, color: colors.accent, fontSize: 16 },
  tabs: { flexDirection: 'row', gap: space.sm },
  bottom: {
    position: 'absolute',
    left: space.lg,
    right: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
  },
  search: {
    flex: 1,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.xl,
    gap: space.sm,
  },
  searchText: { fontFamily: fonts.medium, fontSize: 16, color: colors.textSecondary },
});
