// Account verwijderen (verplicht door Apple, richtlijn 5.1.1(v)).
// Verwijdert profiel, @username, adresboek, push-tokens én het Privy-account (en dus de embedded wallet).
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePortfolio } from '../src/api/hooks';
import { useAuth } from '../src/auth';
import { Warning } from '../src/components/SimulationCard';
import { Button, Card, friendlyError, Header } from '../src/components/ui';
import { hasBackend, isDemo } from '../src/config';
import { formatEur } from '../src/format';
import { callFn } from '../src/lib/backend';
import { checkBiometrics } from '../src/lib/tx';
import { colors, fonts, radius, space, type } from '../src/theme';

const CONFIRM_WORD = 'VERWIJDER';

export default function DeleteAccount() {
  const { logout } = useAuth();
  const portfolio = usePortfolio();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const balance = portfolio.data?.totalEur ?? 0;
  const hasFunds = balance >= 0.01 || (portfolio.data?.tokens ?? []).some((t) => t.balance > 0 && !t.spam);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      await checkBiometrics();
      if (hasBackend && !isDemo) await callFn('profile', { action: 'deleteAccount', confirm: CONFIRM_WORD }, { auth: true });
      await logout();
      router.dismissAll();
      router.replace('/');
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Account verwijderen" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }} keyboardShouldPersistTaps="handled">
          <Text style={type.h1} accessibilityRole="header">
            Weet je het zeker?
          </Text>
          <Text style={[type.body, { color: colors.textSecondary, lineHeight: 23 }]}>
            Dit verwijdert je Orbit-account, je @username, je adresboek en je login. <Text style={{ color: colors.text, fontFamily: fonts.bold }}>Ook je wallet is daarna niet meer te openen.</Text>{' '}
            Dit kan niet ongedaan worden gemaakt.
          </Text>

          {hasFunds && (
            <Warning
              text={`Er staat nog ${formatEur(balance)} aan crypto in je wallet. Stuur dit eerst naar een andere wallet, anders ben je het voorgoed kwijt.`}
            />
          )}
          {hasFunds && (
            <Button label="Eerst geld overmaken" variant="secondary" icon="arrow-up" onPress={() => router.push('/send')} />
          )}

          <Card style={{ gap: space.sm }}>
            <Text style={type.small}>Typ {CONFIRM_WORD} om te bevestigen</Text>
            <TextInput
              value={text}
              onChangeText={setText}
              autoCapitalize="characters"
              autoCorrect={false}
              placeholder={CONFIRM_WORD}
              placeholderTextColor={colors.textSecondary}
              accessibilityLabel={`Typ ${CONFIRM_WORD} om te bevestigen`}
              style={[styles.input, text.trim().toUpperCase() === CONFIRM_WORD && { borderColor: colors.loss }]}
            />
          </Card>
          {error && (
            <Text style={[type.small, { color: colors.loss }]} accessibilityRole="alert">
              {error}
            </Text>
          )}
        </ScrollView>
        <View style={{ padding: space.xl, gap: space.md }}>
          <Button
            label="Account definitief verwijderen"
            variant="outline"
            disabled={text.trim().toUpperCase() !== CONFIRM_WORD}
            loading={busy}
            onPress={remove}
            haptic
            hint="Verwijdert je account en wallet voorgoed"
            style={{ borderColor: colors.loss }}
          />
          <Button label="Annuleren" onPress={() => router.back()} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontFamily: fonts.bold,
    fontSize: 17,
    letterSpacing: 2,
  },
});
