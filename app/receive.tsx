// Scherm 8 – Ontvangen.
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { AccessibilityInfo, Share, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/auth';
import { Icon } from '../src/components/Icon';
import { QrCode } from '../src/components/QrCode';
import { Button, Header } from '../src/components/ui';
import { WALLET } from '../src/mock';
import { colors, fonts, radius, space, type } from '../src/theme';

export default function Receive() {
  const { user } = useAuth();
  const address = user?.address ?? WALLET.address;
  const [copied, setCopied] = useState(false);

  async function copy() {
    await Clipboard.setStringAsync(address);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    AccessibilityInfo.announceForAccessibility('Adres gekopieerd');
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Ontvangen" />
      <View style={styles.body}>
        <View style={styles.qr} accessible accessibilityRole="image" accessibilityLabel="QR-code van je Solana-adres">
          <QrCode value={`solana:${address}`} size={232} />
        </View>
        <Text style={[type.small, { textAlign: 'center' }]}>Jouw Solana-adres</Text>
        <View accessible accessibilityLabel={`Adres ${address}`}>
          <Text style={styles.address} selectable>
            {address.slice(0, Math.ceil(address.length / 2))}
          </Text>
          <Text style={styles.address} selectable>
            {address.slice(Math.ceil(address.length / 2))}
          </Text>
        </View>
        <View style={styles.note}>
          <Icon name="warning" size={16} color={colors.textSecondary} />
          <Text style={[type.small, { fontSize: 12, flex: 1 }]}>
            Stuur alleen Solana (SOL) en SPL-tokens naar dit adres. Andere netwerken gaan verloren.
          </Text>
        </View>
      </View>
      <View style={styles.actions}>
        <Button label={copied ? 'Gekopieerd' : 'Kopiëren'} icon={copied ? 'check' : 'copy'} style={{ flex: 1 }} onPress={copy} />
        <Button label="Delen" icon="share" variant="secondary" style={{ flex: 1 }} onPress={() => Share.share({ message: address }).catch(() => {})} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  // Wit vlak (= tekstkleur) zodat scanners altijd genoeg contrast hebben.
  qr: { padding: space.lg, backgroundColor: colors.text, borderRadius: radius.card, marginBottom: space.md },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: space.md,
    borderRadius: space.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: space.sm,
  },
  address: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text, textAlign: 'center', lineHeight: 24 },
  actions: { flexDirection: 'row', gap: space.md, padding: space.xl },
});
