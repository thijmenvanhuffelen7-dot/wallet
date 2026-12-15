// Voorwaarden en risico's accepteren. Verplicht na de eerste login en na elke nieuwe TERMS_VERSION.
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/auth';
import { Icon } from '../src/components/Icon';
import { Button, Card } from '../src/components/ui';
import { config, hasBackend, termsKey, TERMS_VERSION } from '../src/config';
import { callFn } from '../src/lib/backend';
import { useSettings } from '../src/settings';
import { colors, fonts, space, type } from '../src/theme';

const RISKS = [
  'Orbit is een self-custody wallet. Alleen jij hebt toegang tot je geld. Orbit kan je geld niet terughalen, bevriezen of terugsturen.',
  'Transacties op de blockchain zijn definitief. Een verkeerd adres of bedrag kan niemand ongedaan maken.',
  'De waarde van crypto kan sterk schommelen. Je kunt (een deel van) je inleg verliezen.',
  'Orbit geeft geen financieel advies. Koersen, trending-lijsten en grafieken zijn alleen informatie.',
  'Bij swaps rekent Orbit een kleine fee, die je vóór elke swap ziet.',
];

function Check({ checked, onPress, children }: { checked: boolean; onPress: () => void; children: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} style={styles.check} accessibilityRole="checkbox" accessibilityState={{ checked }}>
      <View style={[styles.box, checked && { backgroundColor: colors.accent, borderColor: colors.accent }]}>
        {checked && <Icon name="check" size={16} color={colors.onAccent} strokeWidth={3} />}
      </View>
      <Text style={[type.body, { flex: 1, fontSize: 15, lineHeight: 21 }]}>{children}</Text>
    </Pressable>
  );
}

export default function Terms() {
  const { update } = useSettings();
  const { logout, user } = useAuth();
  const [risks, setRisks] = useState(false);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    setBusy(true);
    setError(null);
    try {
      // Server-side vastleggen (bewijs van akkoord). Lukt dat niet, dan toch lokaal door: niet blokkeren op netwerk.
      if (hasBackend) await callFn('profile', { action: 'acceptTerms', version: TERMS_VERSION }, { auth: true }).catch(() => {});
      if (user) update({ acceptedTerms: termsKey(user.id) });
      router.replace('/home');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const link = (label: string, url: string) =>
    url ? (
      <Text style={{ color: colors.accent, fontFamily: fonts.semibold }} onPress={() => Linking.openURL(url)}>
        {label}
      </Text>
    ) : (
      <Text style={{ fontFamily: fonts.semibold }}>{label}</Text>
    );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
        <Text style={type.h1}>Voordat je begint</Text>
        <Text style={[type.body, { color: colors.textSecondary, lineHeight: 23 }]}>
          Lees dit even goed. Het gaat om je eigen geld.
        </Text>

        <Card style={{ gap: space.md }}>
          {RISKS.map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: space.md }}>
              <Text style={[type.body, { color: colors.accent }]}>•</Text>
              <Text style={[type.body, { flex: 1, fontSize: 15, lineHeight: 21 }]}>{r}</Text>
            </View>
          ))}
        </Card>

        <Check checked={risks} onPress={() => setRisks(!risks)}>
          Ik begrijp deze risico&apos;s.
        </Check>
        <Check checked={terms} onPress={() => setTerms(!terms)}>
          Ik ga akkoord met de {link('gebruiksvoorwaarden', config.termsUrl)} en heb de {link('privacyverklaring', config.privacyUrl)} gelezen.
        </Check>
        {error && <Text style={[type.small, { color: colors.loss }]}>{error}</Text>}
      </ScrollView>
      <View style={{ padding: space.xl, gap: space.md }}>
        <Button label="Akkoord en verder" disabled={!risks || !terms} loading={busy} onPress={accept} />
        <Button label="Uitloggen" variant="secondary" onPress={() => logout().then(() => router.replace('/'))} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  check: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  box: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.textSecondary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
});
