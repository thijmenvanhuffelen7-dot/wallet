// Scherm 2 – E-mail + 6-cijferige code via Privy (useLoginWithEmail).
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/auth';
import { Button, FadeIn, Header, friendlyError } from '../src/components/ui';
import { colors, fonts, radius, space, type } from '../src/theme';

const RESEND_SECONDS = 30;

export default function Login() {
  const { sendEmailCode, verifyEmailCode, pendingEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>(pendingEmail ? 'code' : 'email');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const codeInput = useRef<TextInputInstance>(null);
  // Afteltimer voor "Code opnieuw sturen", zodat mensen niet blijven tikken (en de rate limit raken).
  const [cooldown, setCooldown] = useState(pendingEmail ? RESEND_SECONDS : 0);
  const [resent, setResent] = useState(false);
  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  async function resend() {
    setError(null);
    setResent(false);
    try {
      await sendEmailCode(pendingEmail ?? email.trim());
      setCooldown(RESEND_SECONDS);
      setResent(true);
      setCode('');
      codeInput.current?.focus();
    } catch (e) {
      setError('Opnieuw sturen mislukt. ' + friendlyError(e));
    }
  }

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function submitEmail() {
    setBusy(true);
    setError(null);
    try {
      await sendEmailCode(email.trim());
      setStep('code');
      setCooldown(RESEND_SECONDS);
      setTimeout(() => codeInput.current?.focus(), 100);
    } catch (e) {
      setError('Code versturen mislukt. ' + friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(value: string) {
    if (busy) return;
    setBusy(true);
    setResent(false);
    const ok = await verifyEmailCode(value).catch(() => false);
    setBusy(false);
    if (ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      router.replace('/home');
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setError('Deze code klopt niet of is verlopen. Controleer je mail en probeer het opnieuw.');
      setCode('');
      codeInput.current?.focus();
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.body}>
        {step === 'email' ? (
          <FadeIn key="email" style={{ gap: space.lg }}>
            <Text style={type.h1} accessibilityRole="header">
              Wat is je e-mailadres?
            </Text>
            <Text style={type.small}>We sturen je een code van 6 cijfers.</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="naam@voorbeeld.nl"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              autoCorrect={false}
              keyboardType="email-address"
              returnKeyType="next"
              autoFocus
              accessibilityLabel="E-mailadres"
              style={[styles.input, !!error && { borderColor: colors.loss }]}
              onSubmitEditing={() => emailValid && submitEmail()}
            />
            {error && (
              <Text style={[type.small, { color: colors.loss }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
                {error}
              </Text>
            )}
          </FadeIn>
        ) : (
          <FadeIn key="code" style={{ gap: space.lg }}>
            <Text style={type.h1} accessibilityRole="header">
              Vul je code in
            </Text>
            <Text style={type.small}>Gestuurd naar {pendingEmail ?? email.trim()}</Text>
            <Pressable
              onPress={() => codeInput.current?.focus()}
              style={styles.codeRow}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Code van 6 cijfers, ${code.length} ingevuld`}
              accessibilityHint="Opent het toetsenbord"
            >
              {Array.from({ length: 6 }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.codeBox,
                    code.length === i && !busy && { borderColor: colors.accent },
                    !!error && { borderColor: colors.loss },
                  ]}
                >
                  <Text style={styles.codeDigit}>{code[i] ?? ''}</Text>
                </View>
              ))}
            </Pressable>
            <TextInput
              ref={codeInput}
              value={code}
              onChangeText={(v) => {
                const digits = v.replace(/\D/g, '').slice(0, 6);
                setCode(digits);
                setError(null);
                if (digits.length === 6) submitCode(digits);
              }}
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              maxLength={6}
              autoFocus
              editable={!busy}
              accessibilityLabel="Inlogcode"
              style={styles.hidden}
            />
            {error && (
              <Text style={[type.small, { color: colors.loss }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
                {error}
              </Text>
            )}
            {resent && !error && (
              <Text style={[type.small, { color: colors.gain }]} accessibilityLiveRegion="polite">
                Nieuwe code verstuurd.
              </Text>
            )}
            <View style={styles.linkRow}>
              <Pressable
                onPress={resend}
                disabled={cooldown > 0}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityState={{ disabled: cooldown > 0 }}
                accessibilityLabel={cooldown > 0 ? `Code opnieuw sturen kan over ${cooldown} seconden` : 'Code opnieuw sturen'}
              >
                <Text style={[type.small, { color: cooldown > 0 ? colors.textSecondary : colors.accent }]}>
                  {cooldown > 0 ? `Code opnieuw sturen (${cooldown}s)` : 'Code opnieuw sturen'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setStep('email');
                  setCode('');
                  setError(null);
                }}
                hitSlop={10}
                accessibilityRole="button"
              >
                <Text style={[type.small, { color: colors.accent }]}>Ander e-mailadres</Text>
              </Pressable>
            </View>
          </FadeIn>
        )}
        {step === 'email' && <Button label="Verder" disabled={!emailValid} loading={busy} onPress={submitEmail} />}
        {step === 'code' && <Button label="Inloggen" disabled={code.length !== 6} loading={busy} onPress={() => submitCode(code)} />}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, padding: space.xl, justifyContent: 'space-between' },
  input: {
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.xl,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 17,
  },
  codeRow: { flexDirection: 'row', gap: space.sm, justifyContent: 'space-between' },
  codeBox: {
    flex: 1,
    aspectRatio: 0.85,
    borderRadius: 16,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  codeDigit: { fontFamily: fonts.extrabold, fontSize: 26, color: colors.text },
  linkRow: { flexDirection: 'row', justifyContent: 'space-between' },
  hidden: { position: 'absolute', opacity: 0, height: 1, width: 1 },
});
