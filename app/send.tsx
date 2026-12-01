// Scherm 5 – Versturen. Fase 1: QR scannen met expo-camera en echte saldi.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../src/components/Icon';
import { Button, CircleButton, Header, TokenIcon } from '../src/components/ui';
import { formatAmount, formatEur, isUsername, isValidSolanaAddress, parseAmount } from '../src/format';
import { tokens } from '../src/mock';
import { useSendDraft } from '../src/send';
import { colors, fonts, radius, space, type } from '../src/theme';

/** Reserve voor netwerkkosten bij MAX op SOL. */
const SOL_FEE_RESERVE = 0.001;

export default function Send() {
  const { setDraft } = useSendDraft();
  const [recipient, setRecipient] = useState('');
  const [symbol, setSymbol] = useState(tokens[0]?.symbol ?? 'SOL');
  const [amountText, setAmountText] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const token = tokens.find((t) => t.symbol === symbol) ?? tokens[0];
  const amount = parseAmount(amountText);
  const recipientOk = isValidSolanaAddress(recipient) || isUsername(recipient);
  const tooMuch = amount > token.balance;
  const canContinue = recipientOk && amount > 0 && !tooMuch;

  function setMax() {
    const max = token.symbol === 'SOL' ? Math.max(0, token.balance - SOL_FEE_RESERVE) : token.balance;
    setAmountText(String(+max.toFixed(6)).replace('.', ','));
  }

  async function openScanner() {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }
    setScanning(true);
  }

  function onScanned(data: string) {
    // Ondersteunt kale adressen en "solana:<adres>?amount=1.5" (Solana Pay)
    const match = data.match(/^(?:solana:)?([1-9A-HJ-NP-Za-km-z]{32,44})(?:\?(.*))?$/);
    if (!match) return;
    setRecipient(match[1]);
    const amt = new URLSearchParams(match[2] ?? '').get('amount');
    if (amt) setAmountText(amt.replace('.', ','));
    setScanning(false);
  }

  function next() {
    setDraft({ recipient: recipient.trim(), symbol: token.symbol, amount });
    router.push('/confirm');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Versturen" />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={type.label}>Naar</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={recipient}
              onChangeText={setRecipient}
              placeholder="Adres of @naam"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />
            <CircleButton icon="scan" size={44} onPress={openScanner} />
          </View>
          {recipient.length > 0 && !recipientOk && (
            <Text style={[type.small, { color: colors.loss }]}>Dit is geen geldig Solana-adres of @naam.</Text>
          )}

          <Text style={[type.label, { marginTop: space.xl }]}>Token</Text>
          <Pressable style={styles.tokenPick} onPress={() => setPickerOpen(true)}>
            <TokenIcon symbol={token.symbol} color={token.color} size={36} />
            <View style={{ flex: 1 }}>
              <Text style={type.list}>{token.symbol}</Text>
              <Text style={type.small}>Saldo {formatAmount(token.balance)}</Text>
            </View>
            <Icon name="chevron-down" color={colors.textSecondary} />
          </Pressable>

          <Text style={[type.label, { marginTop: space.xl }]}>Bedrag</Text>
          <View style={styles.amountRow}>
            <TextInput
              value={amountText}
              onChangeText={(v) => setAmountText(v.replace(/[^0-9.,]/g, ''))}
              placeholder="0"
              placeholderTextColor={colors.textSecondary}
              keyboardType="decimal-pad"
              style={styles.amount}
            />
            <Pressable onPress={setMax} style={styles.max}>
              <Text style={{ fontFamily: fonts.bold, color: colors.onAccent }}>MAX</Text>
            </Pressable>
          </View>
          <Text style={[type.small, tooMuch && { color: colors.loss }]}>
            {tooMuch ? 'Onvoldoende saldo' : `≈ ${formatEur(amount * token.priceEur)}`}
          </Text>
        </ScrollView>
        <View style={{ padding: space.xl }}>
          <Button label="Controleren" disabled={!canContinue} onPress={next} />
        </View>
      </KeyboardAvoidingView>

      <Modal visible={pickerOpen} transparent animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setPickerOpen(false)} />
        <View style={styles.sheet}>
          <Text style={[type.h1, { marginBottom: space.md }]}>Kies token</Text>
          {tokens.map((t) => (
            <Pressable
              key={t.mint}
              style={styles.tokenPick}
              onPress={() => {
                setSymbol(t.symbol);
                setPickerOpen(false);
              }}
            >
              <TokenIcon symbol={t.symbol} color={t.color} size={36} />
              <Text style={[type.list, { flex: 1 }]}>{t.name}</Text>
              <Text style={type.small}>{formatAmount(t.balance)}</Text>
            </Pressable>
          ))}
        </View>
      </Modal>

      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        <View style={{ flex: 1, backgroundColor: colors.bg }}>
          <CameraView
            style={{ flex: 1 }}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => onScanned(data)}
          />
          <SafeAreaView style={styles.scanOverlay} pointerEvents="box-none">
            <CircleButton icon="close" onPress={() => setScanning(false)} />
            <Text style={[type.body, { textAlign: 'center' }]}>Richt op een QR-code van een Solana-adres</Text>
          </SafeAreaView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.xl, gap: space.sm },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  input: {
    flex: 1,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.xl,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 16,
  },
  tokenPick: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    padding: space.md,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: space.sm,
  },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  amount: { flex: 1, fontFamily: fonts.extrabold, fontSize: 48, color: colors.text, paddingVertical: space.sm },
  max: { backgroundColor: colors.accent, borderRadius: radius.pill, paddingHorizontal: space.lg, height: 36, justifyContent: 'center' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    padding: space.xl,
    paddingBottom: 40,
  },
  scanOverlay: { position: 'absolute', top: 0, left: 0, right: 0, padding: space.lg, gap: space.lg },
});
