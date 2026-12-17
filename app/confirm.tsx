// Scherm 6 – Bevestigen: transactie bouwen, simuleren (wat gaat eruit), ondertekenen met Privy, versturen.
import type { VersionedTransaction } from '@solana/web3.js';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAddress } from '../src/auth';
import { SimulationCard, Warning } from '../src/components/SimulationCard';
import { Button, Card, Divider, friendlyError, Header, Row, TokenIcon } from '../src/components/ui';
import { config, isDemo } from '../src/config';
import { formatAmount, formatEur, shortAddress } from '../src/format';
import { simulate, type SimulationResult } from '../src/lib/simulate';
import { buildTransfer, SOL_MINT } from '../src/lib/solana';
import { TX_MAX_AGE_MS, useSendTransaction } from '../src/lib/tx';
import { refreshAfterTx } from '../src/query';
import { useSendDraft } from '../src/send';
import { colors, space, type } from '../src/theme';

export default function Confirm() {
  const { draft, setResult } = useSendDraft();
  const owner = useAddress();
  const sendTx = useSendTransaction();
  const [tx, setTx] = useState<VersionedTransaction | null>(null);
  const [sim, setSim] = useState<SimulationResult | null>(null);
  const [preparing, setPreparing] = useState(!isDemo);
  const [prepError, setPrepError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const builtAt = useRef(0);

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
        builtAt.current = Date.now();
        setTx(built);
        const result = await simulate(built, owner);
        if (!cancelled) setSim(result);
      } catch (e) {
        if (!cancelled) setPrepError(friendlyError(e));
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
      let toSend = tx!;
      // Lang op dit scherm gebleven? Dan is de blockhash bijna verlopen: zelfde transfer opnieuw bouwen en checken.
      if (!isDemo && Date.now() - builtAt.current > TX_MAX_AGE_MS) {
        toSend = await buildTransfer({ from: owner!, to: draft!.address, mint: draft!.mint, amount: draft!.amount, decimals: draft!.decimals });
        const fresh = await simulate(toSend, owner!);
        setSim(fresh);
        if (!fresh.ok) throw new Error('Simulatie mislukt: deze transactie zou nu falen.');
        builtAt.current = Date.now();
        setTx(toSend);
      }
      const signature = await sendTx(toSend);
      setResult({ title: 'Verstuurd', subtitle: `${label} naar ${to}`, signature });
      refreshAfterTx();
      router.replace('/success');
    } catch (e) {
      setSendError(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  // Hard regel: alleen ondertekenen als de simulatie gelukt is. Een mislukte simulatie = transactie zou falen
  // (en kost dan alsnog netwerkkosten), of er klopt iets niet.
  const blocked = !isDemo && (preparing || !!prepError || !tx || !sim?.ok);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="Bevestigen" />
      <ScrollView contentContainerStyle={{ padding: space.xl }}>
        <View style={{ alignItems: 'center', gap: space.sm, marginBottom: space.lg }}>
          <TokenIcon symbol={draft.symbol} color={draft.color} logo={draft.logo} mint={draft.nftName ? null : (draft.mint ?? SOL_MINT)} size={56} />
          <Text
            style={[type.balance, { fontSize: 36, textAlign: 'center' }]}
            adjustsFontSizeToFit
            numberOfLines={2}
            accessibilityRole="header"
            accessibilityLabel={`${label} versturen`}
          >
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
        {!isDemo && preparing && (
          <Text style={[type.small, { textAlign: 'center' }]} accessibilityLiveRegion="polite">
            Even controleren wat deze transactie doet…
          </Text>
        )}
        <Button
          label="Versturen"
          loading={busy}
          disabled={blocked}
          onPress={send}
          hint={blocked ? 'Kan pas als de simulatie gelukt is' : 'Bevestig met Face ID of je toegangscode'}
        />
        <Button label="Annuleren" variant="secondary" disabled={busy} onPress={() => router.back()} />
      </View>
    </SafeAreaView>
  );
}
