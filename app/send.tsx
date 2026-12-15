// Scherm 5 – Versturen: adres / @naam / contact / QR, token, bedrag met MAX.
import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { resolveUsername, useContacts, useNfts, usePortfolio } from '../src/api/hooks';
import { useAddress } from '../src/auth';
import { Icon } from '../src/components/Icon';
import { Button, CircleButton, Header, TokenIcon } from '../src/components/ui';
import { amountToInput, formatAmount, formatEur, isUsername, normalizeAmount, parseAmount, sanitizeAmountInput, shortAddress } from '../src/format';
import { isValidPublicKey, SOL_MINT } from '../src/lib/solana';
import { useSendDraft } from '../src/send';
import { useSettings } from '../src/settings';
import { colors, fonts, radius, space, type } from '../src/theme';

/** Reserve voor netwerkkosten (+ eventueel token-account aanmaken) bij MAX op SOL. */
const SOL_FEE_RESERVE = 0.003;

export default function Send() {
  const params = useLocalSearchParams<{ mint?: string; nft?: string; to?: string }>();
  const me = useAddress();
  const { setDraft } = useSendDraft();
  const { settings } = useSettings();
  const portfolio = usePortfolio();
  const nfts = useNfts();
  const contacts = useContacts();
  const tokens = useMemo(
    () => (portfolio.data?.tokens ?? []).filter((t) => t.balance > 0 && !(settings.hideSpam && t.spam)),
    [portfolio.data, settings.hideSpam],
  );
  const nft = params.nft ? nfts.data?.find((n) => n.id === params.nft) : undefined;

  const [recipient, setRecipient] = useState(params.to ?? '');
  const [mint, setMint] = useState<string | undefined>(params.mint);
  const [amountText, setAmountText] = useState(params.nft ? '1' : '');
  const [picker, setPicker] = useState<'token' | 'contact' | null>(null);
  const [scanning, setScanning] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [permission, requestPermission] = useCameraPermissions();

  useEffect(() => {
    if (!mint && tokens[0]) setMint(tokens[0].mint);
  }, [mint, tokens]);

  const token = tokens.find((t) => t.mint === mint) ?? tokens[0];
  const amount = nft ? 1 : parseAmount(amountText);
  const trimmed = recipient.trim();
  const contactMatch = contacts.data?.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
  const recipientOk = isValidPublicKey(trimmed) || isUsername(trimmed) || !!contactMatch;
  const tooMuch = !nft && !!token && amount > token.balance;
  // Compressed/pNFT's kunnen we niet met een gewone transfer versturen (ook niet via een ?nft=-link).
  const nftBlocked = !!nft && (nft.compressed || !nft.transferable);
  const canContinue = recipientOk && (nft ? !nftBlocked : !!token && amount > 0 && !tooMuch);

  function setMax() {
    if (!token) return;
    const max = token.isNative ? Math.max(0, token.balance - SOL_FEE_RESERVE) : token.balance;
    setAmountText(amountToInput(max, token.decimals));
  }

  async function openScanner() {
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) return;
    }
    setScanning(true);
  }

  function onScanned(data: string) {
    // Kaal adres of Solana Pay: "solana:<adres>?amount=1.5&spl-token=<mint>"
    const match = data.trim().match(/^(?:solana:)?([1-9A-HJ-NP-Za-km-z]{32,44})(?:\?(.*))?$/);
    if (!match) return;
    setScanning(false);
    setError(null);
    setRecipient(match[1]);
    const q = new URLSearchParams(match[2] ?? '');
    const amt = q.get('amount');
    // Solana Pay: zonder spl-token wordt SOL gevraagd, mét spl-token die token.
    const wanted = q.get('spl-token') ?? SOL_MINT;
    if (nft || !amt) return;
    const requested = tokens.find((t) => t.mint === wanted);
    if (!requested) {
      // Nooit het bedrag overnemen bij een ándere token: "10 USDC" mag geen "10 SOL" worden.
      setError('De QR-code vraagt om een token die niet in je wallet zit. Alleen het adres is overgenomen.');
      return;
    }
    setMint(requested.mint);
    setAmountText(sanitizeAmountInput(amt, requested.decimals));
  }

  async function next() {
    setError(null);
    let address = trimmed;
    if (contactMatch) address = contactMatch.address;
    else if (isUsername(trimmed)) {
      setResolving(true);
      try {
        const found = await resolveUsername(trimmed);
        if (!found) {
          setError(`${trimmed} bestaat niet.`);
          return;
        }
        address = found;
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Kon @naam niet opzoeken.');
        return;
      } finally {
        setResolving(false);
      }
    }
    if (address === me) {
      setError('Dit is je eigen adres.');
      return;
    }
    if (nft) {
      setDraft({
        recipientLabel: trimmed,
        address,
        mint: nft.id,
        symbol: 'NFT',
        decimals: 0,
        amount: '1',
        priceEur: 0,
        color: nft.color,
        logo: nft.image,
        nftName: nft.name,
      });
    } else {
      setDraft({
        recipientLabel: trimmed,
        address,
        mint: token.isNative ? null : token.mint,
        symbol: token.symbol,
        decimals: token.decimals,
        amount: normalizeAmount(amountText),
        priceEur: token.priceEur,
        logo: token.logo,
        color: token.color,
      });
    }
    router.push('/confirm');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={nft ? 'NFT versturen' : 'Versturen'} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Text style={type.label}>Naar</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={recipient}
              onChangeText={(v) => {
                setRecipient(v);
                setError(null);
              }}
              placeholder="Adres, @naam of contact"
              placeholderTextColor={colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.input}
            />
            <CircleButton icon="scan" label="QR-code scannen" size={44} onPress={openScanner} />
          </View>
          {trimmed.length > 0 && !recipientOk && (
            <Text style={[type.small, { color: colors.loss }]}>Geen geldig Solana-adres, @naam of contact.</Text>
          )}
          {contactMatch && <Text style={type.small}>{shortAddress(contactMatch.address)}</Text>}
          {(contacts.data?.length ?? 0) > 0 && (
            <Pressable onPress={() => setPicker('contact')}>
              <Text style={[type.small, { color: colors.accent, marginTop: space.xs }]}>Kies uit adresboek</Text>
            </Pressable>
          )}

          {nft ? (
            <>
              <Text style={[type.label, { marginTop: space.xl }]}>NFT</Text>
              <View style={styles.tokenPick}>
                <TokenIcon symbol={nft.name} color={nft.color} logo={nft.image} size={36} />
                <Text style={[type.list, { flex: 1 }]}>{nft.name}</Text>
              </View>
            </>
          ) : (
            <>
              <Text style={[type.label, { marginTop: space.xl }]}>Token</Text>
              <Pressable style={styles.tokenPick} onPress={() => setPicker('token')} disabled={!tokens.length}>
                {token ? (
                  <>
                    <TokenIcon symbol={token.symbol} color={token.color} logo={token.logo} size={36} />
                    <View style={{ flex: 1 }}>
                      <Text style={type.list}>{token.symbol}</Text>
                      <Text style={type.small}>Saldo {formatAmount(token.balance)}</Text>
                    </View>
                    <Icon name="chevron-down" color={colors.textSecondary} />
                  </>
                ) : (
                  <Text style={type.small}>{portfolio.isLoading ? 'Laden…' : 'Geen tokens om te versturen'}</Text>
                )}
              </Pressable>

              <Text style={[type.label, { marginTop: space.xl }]}>Bedrag</Text>
              <View style={styles.amountRow}>
                <TextInput
                  value={amountText}
                  onChangeText={(v) => setAmountText(sanitizeAmountInput(v, token?.decimals ?? 9))}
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
                {tooMuch ? 'Onvoldoende saldo' : `≈ ${formatEur(amount * (token?.priceEur ?? 0))}`}
              </Text>
            </>
          )}
          {nftBlocked && (
            <Text style={[type.small, { color: colors.loss, marginTop: space.md }]}>
              Deze NFT kan nog niet vanuit Orbit verstuurd worden.
            </Text>
          )}
          {error && <Text style={[type.small, { color: colors.loss, marginTop: space.md }]}>{error}</Text>}
        </ScrollView>
        <View style={{ padding: space.xl }}>
          <Button label="Controleren" disabled={!canContinue} loading={resolving} onPress={next} />
        </View>
      </KeyboardAvoidingView>

      <Modal visible={picker !== null} transparent animationType="slide" onRequestClose={() => setPicker(null)}>
        <Pressable style={styles.backdrop} onPress={() => setPicker(null)} />
        <View style={styles.sheet}>
          <Text style={[type.h1, { marginBottom: space.md }]}>{picker === 'contact' ? 'Adresboek' : 'Kies token'}</Text>
          <ScrollView style={{ maxHeight: 440 }}>
            {picker === 'token' &&
              tokens.map((t) => (
                <Pressable
                  key={t.mint}
                  style={styles.tokenPick}
                  onPress={() => {
                    setMint(t.mint);
                    setPicker(null);
                  }}
                >
                  <TokenIcon symbol={t.symbol} color={t.color} logo={t.logo} size={36} />
                  <Text style={[type.list, { flex: 1 }]} numberOfLines={1}>{t.name}</Text>
                  <Text style={type.small}>{formatAmount(t.balance)}</Text>
                </Pressable>
              ))}
            {picker === 'contact' &&
              contacts.data?.map((c) => (
                <Pressable
                  key={c.id}
                  style={styles.tokenPick}
                  onPress={() => {
                    setRecipient(c.address);
                    setPicker(null);
                  }}
                >
                  <TokenIcon symbol={c.name} color={colors.accent} size={36} />
                  <View style={{ flex: 1 }}>
                    <Text style={type.list}>{c.name}</Text>
                    <Text style={type.small}>{shortAddress(c.address)}</Text>
                  </View>
                </Pressable>
              ))}
          </ScrollView>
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
            <CircleButton icon="close" label="Scanner sluiten" onPress={() => setScanning(false)} />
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
  amount: { flex: 1, minWidth: 0, fontFamily: fonts.extrabold, fontSize: 48, color: colors.text, paddingVertical: space.sm },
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
