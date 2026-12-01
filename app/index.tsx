// Scherm 1 – Welkom. Login is nu nep (src/auth.tsx); fase 1 vervangt dit door Privy.
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { useAuth } from '../src/auth';
import { Button } from '../src/components/ui';
import { colors, fonts, space, type } from '../src/theme';

function Logo() {
  return (
    <Svg width={84} height={84} viewBox="0 0 84 84">
      <Circle cx="42" cy="42" r="40" fill={colors.accent} />
      <Circle cx="42" cy="42" r="17" fill={colors.bg} />
    </Svg>
  );
}

export default function Welcome() {
  const { user, loginWithProvider } = useAuth();
  const [busy, setBusy] = useState<'google' | 'apple' | null>(null);

  if (user) return <Redirect href="/home" />;

  async function login(provider: 'google' | 'apple') {
    setBusy(provider);
    try {
      await loginWithProvider(provider);
      router.replace('/home');
    } finally {
      setBusy(null);
    }
  }

  return (
    <SafeAreaView style={styles.root}>
      <View style={styles.hero}>
        <Logo />
        <Text style={styles.title}>Orbit</Text>
        <Text style={[type.body, styles.promise]}>
          Jouw Solana-wallet. Inloggen zonder seed phrase, versturen en swappen in een paar tikken.
        </Text>
      </View>
      <View style={{ gap: space.md }}>
        <Button label="Doorgaan met Google" variant="primary" loading={busy === 'google'} onPress={() => login('google')} />
        <Button label="Doorgaan met Apple" variant="secondary" loading={busy === 'apple'} onPress={() => login('apple')} />
        <Button label="Doorgaan met e-mail" variant="outline" onPress={() => router.push('/login')} />
        <Text style={[type.small, { textAlign: 'center', marginTop: space.sm, fontSize: 12 }]}>
          Je wallet wordt automatisch aangemaakt. Jij beheert je eigen geld.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: space.xl, justifyContent: 'space-between' },
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.lg },
  title: { fontFamily: fonts.extrabold, fontSize: 48, color: colors.text, letterSpacing: -1.5 },
  promise: { textAlign: 'center', color: colors.textSecondary, maxWidth: 300, lineHeight: 23 },
});
