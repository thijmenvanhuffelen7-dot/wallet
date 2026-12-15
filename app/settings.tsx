// Scherm 14 – Instellingen: profiel + @username, valuta, adresboek, beveiliging, uitloggen.
import * as Linking from 'expo-linking';
import * as LocalAuthentication from 'expo-local-authentication';
import { router } from 'expo-router';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useProfile } from '../src/api/hooks';
import { useAuth } from '../src/auth';
import { Icon } from '../src/components/Icon';
import { Button, Card, Header } from '../src/components/ui';
import { config, explorerAccount, isDemo } from '../src/config';
import { shortAddress } from '../src/format';
import { useSettings } from '../src/settings';
import { colors, fonts, space, type } from '../src/theme';

function Item({
  label,
  value,
  onPress,
  right,
  hint,
  danger,
}: {
  label: string;
  value?: string;
  onPress?: () => void;
  right?: React.ReactNode;
  hint?: string;
  danger?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [styles.item, pressed && { opacity: 0.6 }]}
      accessible={!right}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={value ? `${label}: ${value}` : label}
      accessibilityHint={hint}
    >
      <Text style={[type.body, { flex: 1 }, danger && { color: colors.loss }]}>{label}</Text>
      {value && <Text style={type.small}>{value}</Text>}
      {right ?? (onPress && <Icon name="chevron-right" size={18} color={colors.textSecondary} />)}
    </Pressable>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Switch
      value={value}
      onValueChange={onChange}
      trackColor={{ true: colors.accent, false: colors.border }}
      thumbColor={colors.text}
      ios_backgroundColor={colors.border}
      accessibilityLabel={label}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
    />
  );
}

function Divider() {
  return <View style={styles.divider} />;
}

export default function Settings() {
  const { user, logout } = useAuth();
  const profile = useProfile();
  const { settings, update } = useSettings();
  const username = profile.data?.username;

  async function toggleBiometrics(on: boolean) {
    if (!on && Platform.OS !== 'web') {
      // Uitzetten vraagt óók om Face ID/vingerafdruk: anders kan iemand met je ontgrendelde telefoon
      // de beveiliging uitzetten en daarna zonder controle geld versturen.
      const enrolled = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
      if (enrolled) {
        const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Biometrie uitschakelen' });
        if (!res.success) return;
      }
    }
    if (on && Platform.OS !== 'web') {
      const enrolled = (await LocalAuthentication.hasHardwareAsync()) && (await LocalAuthentication.isEnrolledAsync());
      if (!enrolled) {
        Alert.alert('Niet beschikbaar', 'Stel eerst Face ID of een vingerafdruk in op je telefoon.');
        return;
      }
      const res = await LocalAuthentication.authenticateAsync({ promptMessage: 'Biometrie inschakelen' });
      if (!res.success) return;
    }
    update({ biometrics: on });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Instellingen" />
      <ScrollView contentContainerStyle={{ padding: space.lg, paddingBottom: 48, gap: space.md }}>
        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(username ?? user?.email ?? 'O').slice(0, 1).toUpperCase()}</Text>
          </View>
          <Text style={type.h1} accessibilityRole="header">
            {username ? `@${username}` : 'Geen username'}
          </Text>
          <Text style={type.small}>{user?.email ?? (user?.address ? shortAddress(user.address) : '')}</Text>
        </View>

        <Text style={styles.sectionLabel} accessibilityRole="header">Algemeen</Text>
        <Card style={styles.group}>
          <Item label="Username" value={username ? `@${username}` : 'Kiezen'} onPress={() => router.push('/username')} />
          <Divider />
          <Item
            label="Valuta"
            value={settings.currency === 'EUR' ? 'Euro (€)' : 'Dollar ($)'}
            hint="Wisselt tussen euro en dollar"
            onPress={() => update({ currency: settings.currency === 'EUR' ? 'USD' : 'EUR' })}
          />
          <Divider />
          <Item label="Adresboek" onPress={() => router.push('/contacts')} />
          <Divider />
          <Item
            label="Spam verbergen"
            right={<Toggle label="Spam verbergen" value={settings.hideSpam} onChange={(v) => update({ hideSpam: v })} />}
          />
          <Divider />
          <Item
            label="Saldo verbergen"
            right={<Toggle label="Saldo verbergen" value={settings.hideBalance} onChange={(v) => update({ hideBalance: v })} />}
          />
        </Card>

        <Text style={styles.sectionLabel} accessibilityRole="header">Beveiliging</Text>
        <Card style={styles.group}>
          <Item
            label="Face ID / vingerafdruk bij transacties"
            right={<Toggle label="Face ID of vingerafdruk bij transacties" value={settings.biometrics} onChange={toggleBiometrics} />}
          />
          <Divider />
          <Item
            label="Privésleutel exporteren"
            onPress={() =>
              Alert.alert(
                'Privésleutel exporteren',
                'De Privy Expo-SDK ondersteunt nog geen sleutel-export in de app. Je sleutel is veilig opgeslagen bij Privy en altijd herstelbaar door in te loggen met hetzelfde account. Deel je sleutel nooit met iemand.',
              )
            }
          />
          {user?.address && (
            <>
              <Divider />
              <Item
                label="Bekijk wallet op Solscan"
                hint="Opent de browser"
                right={<Icon name="external" size={18} color={colors.textSecondary} />}
                onPress={() => Linking.openURL(explorerAccount(user.address!))}
              />
            </>
          )}
        </Card>

        <Text style={styles.sectionLabel} accessibilityRole="header">Over</Text>
        <Card style={styles.group}>
          {!!config.termsUrl && (
            <>
              <Item label="Gebruiksvoorwaarden" onPress={() => Linking.openURL(config.termsUrl)} />
              <Divider />
            </>
          )}
          {!!config.privacyUrl && (
            <>
              <Item label="Privacyverklaring" onPress={() => Linking.openURL(config.privacyUrl)} />
              <Divider />
            </>
          )}
          {!!config.supportEmail && (
            <>
              <Item label="Contact & support" value={config.supportEmail} onPress={() => Linking.openURL(`mailto:${config.supportEmail}`)} />
              <Divider />
            </>
          )}
          <Item label="Netwerk" value={config.cluster === 'devnet' ? 'Devnet' : 'Mainnet'} />
          <Divider />
          <Item label="Modus" value={isDemo ? 'Demo' : 'Live'} />
        </Card>

        <Button
          label="Uitloggen"
          variant="outline"
          style={{ marginTop: space.lg }}
          onPress={async () => {
            await logout();
            router.dismissAll();
            router.replace('/');
          }}
        />
        <Pressable
          onPress={() => router.push('/delete-account')}
          style={({ pressed }) => [{ alignItems: 'center', paddingVertical: space.lg }, pressed && { opacity: 0.6 }]}
          accessibilityRole="button"
          accessibilityLabel="Account verwijderen"
        >
          <Text style={[type.small, { color: colors.loss }]}>Account verwijderen</Text>
        </Pressable>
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
  sectionLabel: { ...type.label, marginTop: space.sm, marginLeft: space.xs, textTransform: 'uppercase', letterSpacing: 0.6, fontSize: 12 },
  item: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.md, minHeight: 52 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
});
