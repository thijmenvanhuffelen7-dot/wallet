// Scherm 14 – Instellingen. Fase 3: @username via Supabase, biometrie, sleutel exporteren via Privy.
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/auth';
import { Icon } from '../src/components/Icon';
import { Button, Card, Header } from '../src/components/ui';
import { shortAddress } from '../src/format';
import { WALLET } from '../src/mock';
import { colors, fonts, space, type } from '../src/theme';

function Item({ label, value, onPress, right }: { label: string; value?: string; onPress?: () => void; right?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.item}>
      <Text style={[type.body, { flex: 1 }]}>{label}</Text>
      {value && <Text style={type.small}>{value}</Text>}
      {right ?? (onPress && <Icon name="chevron-right" size={18} color={colors.textSecondary} />)}
    </Pressable>
  );
}

export default function Settings() {
  const { user, logout } = useAuth();
  const [biometrics, setBiometrics] = useState(false);
  const [hideSpam, setHideSpam] = useState(true);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Instellingen" />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48, gap: space.md }}>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{WALLET.username.slice(1, 2).toUpperCase()}</Text>
          </View>
          <Text style={type.h1}>{WALLET.username}</Text>
          <Text style={type.small}>{user?.email ?? shortAddress(user?.address ?? WALLET.address)}</Text>
        </View>

        <Text style={type.label}>Algemeen</Text>
        <Card style={styles.group}>
          <Item label="Username" value={WALLET.username} onPress={() => {}} />
          <Item label="Valuta" value="EUR" onPress={() => {}} />
          <Item label="Adresboek" onPress={() => {}} />
          <Item label="Spam verbergen" right={<Switch value={hideSpam} onValueChange={setHideSpam} trackColor={{ true: colors.accent }} />} />
        </Card>

        <Text style={type.label}>Beveiliging</Text>
        <Card style={styles.group}>
          <Item label="Face ID / vingerafdruk" right={<Switch value={biometrics} onValueChange={setBiometrics} trackColor={{ true: colors.accent }} />} />
          <Item
            label="Privésleutel exporteren"
            onPress={() =>
              Alert.alert('Privésleutel exporteren', 'Komt in fase 3 via Privy. Deel je sleutel nooit met iemand.')
            }
          />
        </Card>

        <Button
          label="Uitloggen"
          variant="outline"
          style={{ marginTop: space.lg }}
          onPress={() => {
            logout();
            router.dismissAll();
            router.replace('/');
          }}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  profile: { alignItems: 'center', gap: space.xs, paddingVertical: space.lg },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.sm,
  },
  avatarText: { fontFamily: fonts.extrabold, fontSize: 30, color: colors.accent },
  group: { paddingVertical: space.xs },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, minHeight: 48 },
});
