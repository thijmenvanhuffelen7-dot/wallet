// Scherm 6 – Bevestigen. Fase 1: ondertekenen met Privy + versturen via Helius RPC.
// Fase 2: echte simulatie (Helius) i.p.v. de berekening hieronder.
import { Redirect, router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Icon } from '../src/components/Icon';
import { Button, Card, Divider, Header, Row, TokenIcon } from '../src/components/ui';
import { formatAmount, formatEur, shortAddress } from '../src/format';
import { tokens } from '../src/mock';
import { useSendDraft } from '../src/send';
import { colors, space, type } from '../src/theme';

const NETWORK_FEE_SOL = 0.000005;

export default function Confirm() {
  const { draft, setDraft } = useSendDraft();
  const [busy, setBusy] = useState(false);

  if (!draft) return <Redirect href="/send" />;
  const token = tokens.find((t) => t.symbol === draft.symbol)!;
  const sol = tokens.find((t) => t.symbol === 'SOL')!;
  const share = draft.amount / token.balance;
  const drains = share > 0.9;

  async function send() {
    setBusy(true);
    // TODO fase 1: transactie bouwen (@solana/web3.js), ondertekenen met Privy, versturen via Helius.
    await new Promise((r) => setTimeout(r, 1200));
    setDraft({ ...draft!, signature: 'MOCK_SIGNATURE' });
    setBusy(false);
    router.replace('/success');
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Bevestigen" />
      <ScrollView contentContainerStyle={styles.body}>
        <View style={{ alignItems: 'center', gap: space.sm, marginBottom: space.lg }}>
          <TokenIcon symbol={token.symbol} color={token.color} size={56} />
          <Text style={[type.balance, { fontSize: 40 }]}>
            {formatAmount(draft.amount, 6)} {token.symbol}
          </Text>
          <Text style={type.small}>≈ {formatEur(draft.amount * token.priceEur)}</Text>
        </View>

        <Card>
          <Row label="Naar" value={draft.recipient.startsWith('@') ? draft.recipient : shortAddress(draft.recipient)} />
          <Divider />
          <Row label="Netwerk" value="Solana" />
          <Divider />
          <Row label="Netwerkkosten" value={`${formatAmount(NETWORK_FEE_SOL, 6)} SOL (${formatEur(NETWORK_FEE_SOL * sol.priceEur)})`} />
        </Card>

        <Card style={{ marginTop: space.md }}>
          <Text style={type.label}>Wat er verandert in je wallet</Text>
          <Row
            label={`${token.symbol} eruit`}
            value={`-${formatAmount(draft.amount, 6)}`}
            valueStyle={{ color: colors.loss }}
          />
          <Row label="SOL netwerkkosten" value={`-${formatAmount(NETWORK_FEE_SOL, 6)}`} valueStyle={{ color: colors.loss }} />
        </Card>

        {drains && (
          <View style={styles.warning}>
            <Icon name="warning" color={colors.loss} size={20} />
            <Text style={[type.small, { color: colors.text, flex: 1 }]}>
              Je verstuurt bijna je hele {token.symbol}-saldo. Controleer het adres goed; transacties zijn niet terug te draaien.
            </Text>
          </View>
        )}
      </ScrollView>
      <View style={{ padding: space.xl, gap: space.md }}>
        <Button label="Versturen" loading={busy} onPress={send} />
        <Button label="Annuleren" variant="secondary" disabled={busy} onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.xl },
  warning: {
    flexDirection: 'row',
    gap: space.md,
    alignItems: 'center',
    marginTop: space.md,
    padding: space.lg,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.loss,
  },
});
