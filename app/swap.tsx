// Scherm 9 – Swap. Fase 1: quote via Jupiter API (debounced), platform-fee naar config.feeAccount.
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../src/components/Icon';
import { Button, Card, CircleButton, Divider, Header, Pill, Row, TokenIcon } from '../src/components/ui';
import { config } from '../src/config';
import { formatAmount, formatEur, parseAmount } from '../src/format';
import { tokens, trending, type Token } from '../src/mock';
import { colors, fonts, radius, space, type } from '../src/theme';

type SwapToken = Pick<Token, 'symbol' | 'name' | 'priceEur' | 'color'> & { balance: number };

const ALL: SwapToken[] = [
  ...tokens,
  ...trending.filter((t) => !tokens.some((o) => o.symbol === t.symbol)).map((t) => ({ ...t, balance: 0 })),
];
const SLIPPAGES = [0.5, 1, 3];

type Quote = { out: number; rate: number; fee: number; route: string; impact: number };

/** MOCK. Vervang door GET https://lite-api.jup.ag/swap/v1/quote (check Jupiter-docs voor actuele URL). */
function mockQuote(from: SwapToken, to: SwapToken, amount: number): Quote {
  const gross = (amount * from.priceEur) / to.priceEur;
  const fee = gross * (config.platformFeeBps / 10_000);
  return {
    out: gross - fee,
    rate: from.priceEur / to.priceEur,
    fee,
    route: from.symbol === 'SOL' || to.symbol === 'SOL' ? 'Orca' : 'Raydium → Orca',
    impact: Math.min(5, amount * from.priceEur * 0.00002),
  };
}

export default function Swap() {
  const params = useLocalSearchParams<{ from?: string; to?: string }>();
  const [fromSym, setFromSym] = useState(params.from ?? (params.to === 'SOL' ? 'USDC' : 'SOL'));
  const [toSym, setToSym] = useState(params.to ?? (fromSym === 'USDC' ? 'SOL' : 'USDC'));
  const [amountText, setAmountText] = useState('');
  const [slippage, setSlippage] = useState(0.5);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);
  const [busy, setBusy] = useState(false);

  const from = ALL.find((t) => t.symbol === fromSym) ?? ALL[0];
  const to = ALL.find((t) => t.symbol === toSym) ?? ALL[1];
  const amount = parseAmount(amountText);
  const tooMuch = amount > from.balance;

  // Debounced quote bij elke bedragwijziging.
  useEffect(() => {
    if (amount <= 0) {
      setQuote(null);
      return;
    }
    setLoading(true);
    const id = setTimeout(() => {
      setQuote(mockQuote(from, to, amount));
      setLoading(false);
    }, 400);
    return () => clearTimeout(id);
  }, [amount, from, to]);

  const minReceived = useMemo(() => (quote ? quote.out * (1 - slippage / 100) : 0), [quote, slippage]);

  function flip() {
    setFromSym(to.symbol);
    setToSym(from.symbol);
  }

  async function doSwap() {
    setBusy(true);
    // TODO fase 1: POST /swap bij Jupiter, VersionedTransaction ondertekenen met Privy, versturen via Helius.
    await new Promise((r) => setTimeout(r, 1200));
    setBusy(false);
    router.back();
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Swap" close />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <Card>
            <Text style={type.label}>Je betaalt</Text>
            <View style={styles.line}>
              <TextInput
                value={amountText}
                onChangeText={(v) => setAmountText(v.replace(/[^0-9.,]/g, ''))}
                placeholder="0"
                placeholderTextColor={colors.textSecondary}
                keyboardType="decimal-pad"
                style={styles.amount}
              />
              <TokenButton token={from} onPress={() => setPicker('from')} />
            </View>
            <View style={styles.line}>
              <Text style={[type.small, tooMuch && { color: colors.loss }]}>
                {tooMuch ? 'Onvoldoende saldo' : formatEur(amount * from.priceEur)}
              </Text>
              <Pressable onPress={() => setAmountText(String(+from.balance.toFixed(6)).replace('.', ','))}>
                <Text style={[type.small, { color: colors.accent }]}>Saldo {formatAmount(from.balance)}</Text>
              </Pressable>
            </View>
          </Card>

          <View style={styles.flip}>
            <CircleButton icon="swap" onPress={flip} />
          </View>

          <Card>
            <Text style={type.label}>Je ontvangt</Text>
            <View style={styles.line}>
              <Text style={[styles.amount, !quote && { color: colors.textSecondary }]} numberOfLines={1}>
                {loading ? '…' : quote ? formatAmount(quote.out, 6) : '0'}
              </Text>
              <TokenButton token={to} onPress={() => setPicker('to')} />
            </View>
            <Text style={type.small}>{quote ? formatEur(quote.out * to.priceEur) : ' '}</Text>
          </Card>

          {quote && (
            <Card style={{ marginTop: space.md }}>
              <Row label="Koers" value={`1 ${from.symbol} = ${formatAmount(quote.rate, 6)} ${to.symbol}`} />
              <Divider />
              <Row label="Route" value={`Jupiter · ${quote.route}`} />
              <Divider />
              <Row label="Prijsimpact" value={`${quote.impact.toFixed(2).replace('.', ',')}%`} valueStyle={quote.impact > 2 ? { color: colors.loss } : undefined} />
              <Divider />
              <Row label={`Orbit-fee (${(config.platformFeeBps / 100).toLocaleString('nl-NL')}%)`} value={`${formatAmount(quote.fee, 6)} ${to.symbol}`} />
              <Divider />
              <Row label="Minimaal ontvangen" value={`${formatAmount(minReceived, 6)} ${to.symbol}`} />
            </Card>
          )}

          <Text style={[type.label, { marginTop: space.xl, marginBottom: space.sm }]}>Slippage</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {SLIPPAGES.map((s) => (
              <Pill key={s} small label={`${s.toLocaleString('nl-NL')}%`} active={slippage === s} onPress={() => setSlippage(s)} />
            ))}
          </View>
        </ScrollView>
        <View style={{ padding: space.xl }}>
          <Button label="Swappen" disabled={!quote || tooMuch || loading} loading={busy} onPress={doSwap} />
        </View>
      </KeyboardAvoidingView>

      <Modal visible={picker !== null} transparent animationType="slide" onRequestClose={() => setPicker(null)}>
        <Pressable style={styles.backdrop} onPress={() => setPicker(null)} />
        <View style={styles.sheet}>
          <Text style={[type.h1, { marginBottom: space.md }]}>Kies token</Text>
          <ScrollView style={{ maxHeight: 420 }}>
            {ALL.map((t) => (
              <Pressable
                key={t.symbol}
                style={styles.pickRow}
                onPress={() => {
                  if (picker === 'from') {
                    if (t.symbol === toSym) setToSym(fromSym);
                    setFromSym(t.symbol);
                  } else {
                    if (t.symbol === fromSym) setFromSym(toSym);
                    setToSym(t.symbol);
                  }
                  setPicker(null);
                }}
              >
                <TokenIcon symbol={t.symbol} color={t.color} size={36} />
                <View style={{ flex: 1 }}>
                  <Text style={type.list}>{t.symbol}</Text>
                  <Text style={type.small}>{t.name}</Text>
                </View>
                {t.balance > 0 && <Text style={type.small}>{formatAmount(t.balance)}</Text>}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function TokenButton({ token, onPress }: { token: SwapToken; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.tokenBtn}>
      <TokenIcon symbol={token.symbol} color={token.color} size={28} />
      <Text style={[type.list, { fontSize: 16 }]}>{token.symbol}</Text>
      <Icon name="chevron-down" size={16} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.xl },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  amount: { flex: 1, fontFamily: fonts.extrabold, fontSize: 36, color: colors.text, paddingVertical: space.sm },
  flip: { alignItems: 'center', marginVertical: -14, zIndex: 1 },
  tokenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.pill,
    borderRadius: radius.pill,
    paddingLeft: 6,
    paddingRight: space.md,
    height: 40,
  },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    padding: space.xl,
    paddingBottom: 40,
  },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
