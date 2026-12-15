// @username kiezen (fase 3). Opgeslagen in Supabase; anderen kunnen je dan geld sturen via @naam.
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useProfile, useSetUsername } from '../src/api/hooks';
import { Button, Header } from '../src/components/ui';
import { colors, fonts, radius, space, type } from '../src/theme';

export default function Username() {
  const profile = useProfile();
  const save = useSetUsername();
  // null = gebruiker heeft nog niets getypt: toon dan de huidige naam.
  const [typed, setValue] = useState<string | null>(null);
  const value = typed ?? profile.data?.username ?? '';

  const clean = value.replace(/^@/, '').toLowerCase();
  const valid = /^[a-z0-9_]{3,20}$/.test(clean);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Username" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.body}>
        <View style={{ gap: space.md }}>
          <Text style={type.h1}>Kies je @naam</Text>
          <Text style={type.small}>Vrienden kunnen je dan geld sturen met @{clean || 'naam'} in plaats van je lange adres.</Text>
          <View style={styles.inputWrap}>
            <Text style={styles.at}>@</Text>
            <TextInput
              value={value}
              onChangeText={(v) => {
                setValue(v.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase());
                save.reset();
              }}
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
              maxLength={20}
              placeholder="naam"
              placeholderTextColor={colors.textSecondary}
              style={styles.input}
            />
          </View>
          <Text style={[type.small, { fontSize: 12 }]}>3–20 tekens: letters, cijfers en _</Text>
          {save.error && <Text style={[type.small, { color: colors.loss }]}>{save.error.message}</Text>}
        </View>
        <Button
          label="Opslaan"
          disabled={!valid || clean === profile.data?.username}
          loading={save.isPending}
          onPress={() => save.mutate(clean, { onSuccess: () => router.back() })}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, padding: space.xl, justifyContent: 'space-between' },
  inputWrap: {
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
  },
  at: { fontFamily: fonts.bold, fontSize: 18, color: colors.accent, marginRight: 2 },
  input: { flex: 1, color: colors.text, fontFamily: fonts.semibold, fontSize: 18 },
});
