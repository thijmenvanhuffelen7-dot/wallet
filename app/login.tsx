// Scherm 2 – E-mail + 6-cijferige code via Privy (useLoginWithEmail).
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/auth';
import { Button, Header } from '../src/components/ui';
import { colors, fonts, radius, space, type } from '../src/theme';

export default function Login() {
  const { sendEmailCode, verifyEmailCode, pendingEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>(pendingEmail ? 'code' : 'email');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const codeInput = useRef<TextInputInstance>(null);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  async function submitEmail() {
    setBusy(true);
    setError(null);
    try {
      await sendEmailCode(email.trim());
      setStep('code');
      setTimeout(() => codeInput.current?.focus(), 100);
    } catch (e) {
      setError('Code versturen mislukt: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(value: string) {
    setBusy(true);
    const ok = await verifyEmailCode(value);
    setBusy(false);
    if (ok) router.replace('/home');
    else {
      setError('Code klopt niet. Probeer het opnieuw.');
      setCode('');
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.body}>
        {step === 'email' ? (
          <View style={{ gap: space.lg }}>
            <Text style={type.h1}>Wat is je e-mailadres?</Text>
            <Text style={type.small}>We sturen je een code van 6 cijfers.</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="naam@voorbeeld.nl"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              autoFocus
              style={styles.input}
              onSubmitEditing={() => emailValid && submitEmail()}
            />
            {error && <Text style={[type.small, { color: colors.loss }]}>{error}</Text>}
          </View>
        ) : (
          <View style={{ gap: space.lg }}>
            <Text style={type.h1}>Vul je code in</Text>
            <Text style={type.small}>Gestuurd naar {pendingEmail}</Text>
            <Pressable onPress={() => codeInput.current?.focus()} style={styles.codeRow}>
              {Array.from({ length: 6 }).map((_, i) => (
                <View key={i} style={[styles.codeBox, code.length === i && { borderColor: colors.accent }]}>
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
              autoFocus
              style={styles.hidden}
            />
            {error && <Text style={[type.small, { color: colors.loss }]}>{error}</Text>}
            <Pressable onPress={() => sendEmailCode(pendingEmail ?? email).catch(() => setError('Opnieuw sturen mislukt.'))}>
              <Text style={[type.small, { color: colors.accent }]}>Code opnieuw sturen</Text>
            </Pressable>
          </View>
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
  hidden: { position: 'absolute', opacity: 0, height: 1, width: 1 },
});
