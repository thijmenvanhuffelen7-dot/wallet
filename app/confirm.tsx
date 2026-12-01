// Scherm 6 – Bevestigen: transactie bouwen, simuleren (wat gaat eruit), ondertekenen met Privy, versturen.
import type { VersionedTransaction } from '@solana/web3.js';
import { useQueryClient } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAddress } from '../src/auth';
import { SimulationCard, Warning } from '../src/components/SimulationCard';
import { Button, Card, Divider, Header, Row, TokenIcon } from '../src/components/ui';
import { config, isDemo } from '../src/config';
import { formatAmount, formatEur, shortAddress } from '../src/format';
import { simulate, type SimulationResult } from '../src/lib/simulate';
import { buildTransfer } from '../src/lib/solana';
import { useSendTransaction } from '../src/lib/tx';
import { useSendDraft } from '../src/send';
import { colors, space, type } from '../src/theme';

export default function Confirm() {
  const { draft, setResult } = useSendDraft();
  const owner = useAddress();
  const sendTx = useSendTransaction();
  const qc = useQueryClient();
  const [tx, setTx] = useState<VersionedTransaction | null>(null);
  const [sim, setSim] = useState<SimulationResult | null>(null);
  const [preparing, setPreparing] = useState(!isDemo);
  const [prepError, setPrepError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  useEffect(() => {
    if (!draft || !owner || isDemo) return;
    let cancelled = false;
    (async () => {
      try {
        const built = await buildTransfer({
          from: owner,
          to: draft.address,
          mint: draft.mint,
          amount: draft.amount,
          decimals: draft.decimals,
        });
        if (cancelled) return;
        setTx(built);
        const result = await simulate(built, owner);
        if (!cancelled) setSim(result);
      } catch (e) {
        if (!cancelled) setPrepError(e instanceof Error ? e.message : String(e));
      } finally {
        if (!cancelled) setPreparing(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [draft, owner]);

  if (!draft) return <Redirect href="/send" />;
  const amountNum = Number(draft.amount);
  const label = draft.nftName ?? `${formatAmount(amountNum, 6)} ${draft.symbol}`;
  const to = draft.recipientLabel.startsWith('@') ? `${draft.recipientLabel} (${shortAddress(draft.address)})` : shortAddress(draft.address);

  async function send() {
    setBusy(true);
    setSendError(null);
    try {
      if (!isDemo && !tx) throw new Error('Transactie is nog niet klaar.');
      const signature = await sendTx(tx!);
      setResult({ title: 'Verstuurd', subtitle: `${label} naar ${to}`, signature });
      qc.invalidateQueries({ queryKey: ['portfolio'] });
      qc.invalidateQueries({ queryKey: ['activity'] });
      qc.invalidateQueries({ queryKey: ['nfts'] });
      router.replace('/success');
    } catch (e) {
      setSendError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  const blocked = !isDemo && (preparing || !!prepError || !tx);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Bevestigen" />
      <ScrollView contentContainerStyle={{ padding: space.xl }}>
        <View style={{ alignItems: 'center', gap: space.sm, marginBottom: space.lg }}>
          <TokenIcon symbol={draft.symbol} color={draft.color} logo={draft.logo} size={56} />
          <Text style={[type.balance, { fontSize: 36, textAlign: 'center' }]} adjustsFontSizeToFit numberOfLines={2}>
            {label}
          </Text>
          {!draft.nftName && <Text style={type.small}>≈ {formatEur(amountNum * draft.priceEur)}</Text>}
        </View>

        <Card>
          <Row label="Naar" value={to} />
          <Divider />
          <Row label="Netwerk" value={config.cluster === 'devnet' ? 'Solana devnet' : 'Solana'} />
          <Divider />
          <Row label="Netwerkkosten" value="< 0,001 SOL" />
        </Card>

        <SimulationCard
          sim={sim}
          loading={preparing}
          error={prepError}
          extraOut={[{ label: `${draft.symbol} eruit`, value: `-${formatAmount(amountNum, 6)}` }]}
        />

        {sendError && <Warning text={sendError} />}
        <Text style={[type.small, { marginTop: space.lg, textAlign: 'center', fontSize: 12 }]}>
          Transacties op Solana zijn niet terug te draaien.
        </Text>
      </ScrollView>
      <View style={{ padding: space.xl, gap: space.md }}>
        <Button label="Versturen" loading={busy} disabled={blocked} onPress={send} />
        <Button label="Annuleren" variant="secondary" disabled={busy} onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}
