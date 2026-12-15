// Adresboek (fase 3): contacten opgeslagen in Supabase, gekoppeld aan je Privy-account.
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useContacts, useDeleteContact, useSaveContact } from '../src/api/hooks';
import { Icon } from '../src/components/Icon';
import { Button, Card, EmptyState, friendlyError, Header, QueryState, TokenIcon } from '../src/components/ui';
import { shortAddress } from '../src/format';
import { isValidPublicKey } from '../src/lib/solana';
import { colors, fonts, radius, space, type } from '../src/theme';

export default function Contacts() {
  const contacts = useContacts();
  const save = useSaveContact();
  const remove = useDeleteContact();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');

  const valid = name.trim().length >= 1 && isValidPublicKey(address.trim());
  const badAddress = address.length > 0 && !isValidPublicKey(address.trim());

  function confirmRemove(id: string, label: string) {
    Alert.alert('Contact verwijderen', `${label} verwijderen?`, [
      { text: 'Annuleren', style: 'cancel' },
      { text: 'Verwijderen', style: 'destructive', onPress: () => remove.mutate(id) },
    ]);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Adresboek" />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: space.sm }}>
          <Text style={type.label} accessibilityRole="header">
            Nieuw contact
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Naam"
            placeholderTextColor={colors.textSecondary}
            maxLength={40}
            returnKeyType="next"
            accessibilityLabel="Naam"
            style={styles.input}
          />
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder="Solana-adres"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Solana-adres"
            style={[styles.input, badAddress && { borderColor: colors.loss }]}
          />
          {badAddress && (
            <Text style={[type.small, { color: colors.loss }]} accessibilityLiveRegion="polite">
              Geen geldig Solana-adres.
            </Text>
          )}
          {save.error && (
            <Text style={[type.small, { color: colors.loss }]} accessibilityRole="alert">
              {friendlyError(save.error)}
            </Text>
          )}
          <Button
            label="Toevoegen"
            disabled={!valid}
            loading={save.isPending}
            onPress={() =>
              save.mutate(
                { name: name.trim(), address: address.trim() },
                {
                  onSuccess: () => {
                    setName('');
                    setAddress('');
                  },
                },
              )
            }
          />
        </Card>

        <QueryState loading={contacts.isLoading} skeleton={3} error={contacts.error} onRetry={() => contacts.refetch()} />
        {contacts.isSuccess && contacts.data.length === 0 && (
          <EmptyState icon="plus" title="Nog geen contacten" text="Sla adressen op die je vaak gebruikt, dan hoef je ze niet steeds te plakken." />
        )}
        {contacts.data?.map((c) => (
          <View key={c.id} style={styles.row}>
            <Pressable
              style={({ pressed }) => [styles.rowMain, pressed && { opacity: 0.7 }]}
              onPress={() => router.push({ pathname: '/send', params: { to: c.address } })}
              onLongPress={() => confirmRemove(c.id, c.name)}
              accessibilityRole="button"
              accessibilityLabel={`${c.name}, ${shortAddress(c.address)}`}
              accessibilityHint="Tik om geld te sturen"
              accessibilityActions={[{ name: 'delete', label: 'Verwijderen' }]}
              onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && confirmRemove(c.id, c.name)}
            >
              <TokenIcon symbol={c.name} color={colors.accent} size={40} />
              <View style={{ flex: 1 }}>
                <Text style={type.list} numberOfLines={1}>
                  {c.name}
                </Text>
                <Text style={type.small}>{shortAddress(c.address)}</Text>
              </View>
            </Pressable>
            <Pressable
              onPress={() => confirmRemove(c.id, c.name)}
              hitSlop={10}
              style={({ pressed }) => [styles.remove, pressed && { opacity: 0.6 }]}
              accessibilityRole="button"
              accessibilityLabel={`${c.name} verwijderen`}
            >
              <Icon name="close" size={18} color={colors.textSecondary} />
            </Pressable>
          </View>
        ))}
        {(contacts.data?.length ?? 0) > 0 && (
          <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>Tik op een contact om geld te sturen</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  input: {
    height: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  remove: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.pill, alignItems: 'center', justifyContent: 'center' },
});
