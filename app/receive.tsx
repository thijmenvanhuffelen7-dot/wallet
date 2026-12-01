// Scherm 8 – Ontvangen.
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../src/auth';
import { Button, Header } from '../src/components/ui';
import { WALLET } from '../src/mock';
import { colors, fonts, radius, space, type } from '../src/theme';

export default function Receive() {
  const { user } = useAuth();
  const address = user?.address ?? WALLET.address;
  const [copied, setCopied] = useState(false);

  async function copy() {
    await Clipboard.setStringAsync(address);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Ontvangen" />
      <View style={styles.body}>
        <View style={styles.qr}>
          <QRCode value={`solana:${address}`} size={232} backgroundColor="#FFFFFF" color="#000000" />
        </View>
        <Text style={[type.small, { textAlign: 'center' }]}>Jouw Solana-adres</Text>
        <View>
          <Text style={styles.address} selectable>
            {address.slice(0, Math.ceil(address.length / 2))}
          </Text>
          <Text style={styles.address} selectable>
            {address.slice(Math.ceil(address.length / 2))}
          </Text>
        </View>
        <Text style={[type.small, { textAlign: 'center', fontSize: 12 }]}>
          Stuur alleen Solana (SOL) en SPL-tokens naar dit adres.
        </Text>
      </View>
      <View style={styles.actions}>
        <Button label={copied ? 'Gekopieerd' : 'Kopiëren'} icon={copied ? 'check' : 'copy'} style={{ flex: 1 }} onPress={copy} />
        <Button label="Delen" icon="share" variant="secondary" style={{ flex: 1 }} onPress={() => Share.share({ message: address })} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.md },
  qr: { padding: space.lg, backgroundColor: '#FFFFFF', borderRadius: radius.card, marginBottom: space.md },
  address: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text, textAlign: 'center', lineHeight: 24 },
  actions: { flexDirection: 'row', gap: space.md, padding: space.xl },
});
