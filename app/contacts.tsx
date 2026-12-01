// Adresboek (fase 3): contacten opgeslagen in Supabase, gekoppeld aan je Privy-account.
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useContacts, useDeleteContact, useSaveContact } from '../src/api/hooks';
import { EmptyState } from '../src/components/TokenRow';
import { Button, Card, Header, QueryState, TokenIcon } from '../src/components/ui';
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

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Adresboek" />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.md }} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: space.sm }}>
          <Text style={type.label}>Nieuw contact</Text>
          <TextInput value={name} onChangeText={setName} placeholder="Naam" placeholderTextColor={colors.textSecondary} style={styles.input} />
          <TextInput
            value={address}
            onChangeText={setAddress}
            placeholder="Solana-adres"
            placeholderTextColor={colors.textSecondary}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          {address.length > 0 && !isValidPublicKey(address.trim()) && (
            <Text style={[type.small, { color: colors.loss }]}>Geen geldig Solana-adres.</Text>
          )}
          {save.error && <Text style={[type.small, { color: colors.loss }]}>{save.error.message}</Text>}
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

        <QueryState loading={contacts.isLoading} error={contacts.error} onRetry={() => contacts.refetch()} />
        {contacts.isSuccess && contacts.data.length === 0 && <EmptyState text="Nog geen contacten." />}
        {contacts.data?.map((c) => (
          <Pressable
            key={c.id}
            style={styles.row}
            onPress={() => router.push({ pathname: '/send', params: { to: c.address } })}
            onLongPress={() =>
              Alert.alert('Contact verwijderen', `${c.name} verwijderen?`, [
                { text: 'Annuleren', style: 'cancel' },
                { text: 'Verwijderen', style: 'destructive', onPress: () => remove.mutate(c.id) },
              ])
            }
          >
            <TokenIcon symbol={c.name} color={colors.accent} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={type.list}>{c.name}</Text>
              <Text style={type.small}>{shortAddress(c.address)}</Text>
            </View>
          </Pressable>
        ))}
        {(contacts.data?.length ?? 0) > 0 && (
          <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>Tik om geld te sturen · lang indrukken om te verwijderen</Text>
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
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
});
