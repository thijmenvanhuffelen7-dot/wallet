// Hoofdschermen: avatar + pills (Home, Trade, Activiteit) bovenin,
// zwevende zoekbalk "Zoek in Orbit" + ronde +-knop (opent Swap) onderin.
import { Redirect, router, Slot, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useProfile } from '../../src/api/hooks';
import { useAuth } from '../../src/auth';
import { Icon } from '../../src/components/Icon';
import { Button, CircleButton, friendlyError, Pill } from '../../src/components/ui';
import { registerForPush } from '../../src/lib/push';
import { useSettings } from '../../src/settings';
import { colors, fonts, radius, space, type } from '../../src/theme';
import { termsKey } from '../../src/config';

const TABS = [
  { href: '/home', label: 'Home' },
  { href: '/trade', label: 'Trade' },
  { href: '/activity', label: 'Activiteit' },
] as const;

export default function MainLayout() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { user, ready, walletStatus, walletError, retryWallet, logout } = useAuth();
  const profile = useProfile();
  const { settings } = useSettings();

  useEffect(() => {
    if (user?.address) registerForPush(user.address).catch(() => {});
  }, [user?.address]);

  if (!ready) {
    return (
      <Centered>
        <ActivityIndicator color={colors.accent} accessibilityLabel="Laden" />
      </Centered>
    );
  }
  if (!user) return <Redirect href="/" />;

  if (settings.acceptedTerms !== termsKey(user.id)) return <Redirect href="/terms" />;

  if (walletStatus !== 'ready' || !user.address) {
    return (
      <Centered>
        {walletStatus === 'error' ? (
          <View style={{ gap: space.lg, alignItems: 'center', padding: space.xl, alignSelf: 'stretch' }} accessibilityRole="alert">
            <View style={styles.stateIcon}>
              <Icon name="warning" color={colors.loss} />
            </View>
            <Text style={[type.h1, { textAlign: 'center' }]} accessibilityRole="header">
              Wallet aanmaken mislukt
            </Text>
            <Text style={[type.small, { textAlign: 'center' }]}>{friendlyError(walletError ?? undefined)}</Text>
            <Button label="Opnieuw proberen" onPress={retryWallet} style={{ alignSelf: 'stretch' }} />
            <Button label="Uitloggen" variant="outline" onPress={logout} style={{ alignSelf: 'stretch' }} />
          </View>
        ) : (
          <View style={{ gap: space.lg, alignItems: 'center', padding: space.xl }} accessibilityLiveRegion="polite">
            <ActivityIndicator color={colors.accent} />
            <Text style={type.body}>Je wallet wordt aangemaakt…</Text>
            <Text style={[type.small, { textAlign: 'center' }]}>Dit duurt meestal maar een paar seconden.</Text>
          </View>
        )}
      </Centered>
    );
  }

  const initial = (profile.data?.username ?? user.email ?? 'O').slice(0, 1).toUpperCase();

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <View style={styles.top}>
        <Pressable
          onPress={() => router.push('/settings')}
          style={({ pressed }) => [styles.avatar, pressed && { opacity: 0.75 }]}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Instellingen"
        >
          <Text style={styles.avatarText}>{initial}</Text>
        </Pressable>
        <View style={styles.tabs} accessibilityRole="tablist">
          {TABS.map((t) => (
            <Pill key={t.href} label={t.label} active={pathname === t.href} onPress={() => router.replace(t.href)} />
          ))}
        </View>
      </View>

      <View style={{ flex: 1 }}>
        {/* key: bij valutawissel de bedragen opnieuw tekenen zonder de navigatie te resetten */}
        <Slot key={settings.currency} />
      </View>

      <View style={[styles.bottom, { bottom: Math.max(insets.bottom, space.lg) }]} pointerEvents="box-none">
        <Pressable
          style={({ pressed }) => [styles.search, pressed && { opacity: 0.85 }]}
          onPress={() => router.push('/search')}
          accessibilityRole="search"
          accessibilityLabel="Zoek in Orbit"
          accessibilityHint="Zoek tokens op naam, symbool of adres"
        >
          <Icon name="search" color={colors.textSecondary} size={20} />
          <Text style={styles.searchText}>Zoek in Orbit</Text>
        </Pressable>
        <CircleButton icon="plus" label="Swappen" size={56} accent onPress={() => router.push('/swap')} />
      </View>
    </View>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>{children}</View>;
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
  stateIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.loss,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
