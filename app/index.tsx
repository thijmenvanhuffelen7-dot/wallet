// Scherm 1 – Welkom. Login via Privy (of demo-login als er geen Privy App ID in .env staat).
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useAuth } from '../src/auth';
import { Button, FadeIn, friendlyError } from '../src/components/ui';
import { colors, fonts, space, type } from '../src/theme';

function Logo() {
  return (
    <Svg width={84} height={84} viewBox="0 0 84 84" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Circle cx="42" cy="42" r="40" fill={colors.accent} />
      <Circle cx="42" cy="42" r="17" fill={colors.bg} />
    </Svg>
  );
}

export default function Welcome() {
  const { user, ready, loginWithProvider } = useAuth();
  const [busy, setBusy] = useState<'google' | 'apple' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!ready) {
    return (
      <View style={[styles.root, { justifyContent: 'center' }]} accessibilityLabel="Laden" accessibilityRole="progressbar">
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (user) return <Redirect href="/home" />;

  async function login(provider: 'google' | 'apple') {
    setBusy(provider);
    setError(null);
    try {
      await loginWithProvider(provider);
      router.replace('/home');
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (!/cancel/i.test(msg)) setError('Inloggen mislukt. ' + friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView style={styles.root}>
      <FadeIn style={styles.hero}>
        <Logo />
        <Text style={styles.title} accessibilityRole="header">
          Orbit
        </Text>
        <Text style={[type.body, styles.promise]}>
          Jouw Solana-wallet. Inloggen zonder seed phrase, versturen en swappen in een paar tikken.
        </Text>
      </FadeIn>
      <FadeIn delay={120} style={{ gap: space.md }}>
        {error && (
          <Text style={[type.small, { color: colors.loss, textAlign: 'center' }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
        <Button label="Doorgaan met Google" variant="primary" loading={busy === 'google'} disabled={busy === 'apple'} onPress={() => login('google')} />
        <Button label="Doorgaan met Apple" variant="secondary" loading={busy === 'apple'} disabled={busy === 'google'} onPress={() => login('apple')} />
        <Button label="Doorgaan met e-mail" variant="outline" disabled={!!busy} onPress={() => router.push('/login')} />
        <Text style={[type.small, { textAlign: 'center', marginTop: space.sm, fontSize: 12 }]}>
          Je wallet wordt automatisch aangemaakt. Jij beheert je eigen geld. Na het inloggen lees en accepteer je de
          voorwaarden.
        </Text>
      </FadeIn>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: space.xl, justifyContent: 'space-between' },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.lg },
  title: { fontFamily: fonts.extrabold, fontSize: 48, color: colors.text, letterSpacing: -1.5 },
  promise: { textAlign: 'center', color: colors.textSecondary, maxWidth: 300, lineHeight: 23 },
});
