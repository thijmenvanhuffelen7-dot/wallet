// Toont het resultaat van de transactiesimulatie + scam-waarschuwingen.
import { Text, View } from 'react-native';
import { usePortfolio } from '../api/hooks';
import { formatAmount, shortAddress } from '../format';
import type { SimulationResult } from '../lib/simulate';
import { colors, space, type } from '../theme';
import { Icon } from './Icon';
import { Card, Row, Skeleton } from './ui';

export function SimulationCard({
  sim,
  loading,
  error,
  extraOut,
}: {
  sim: SimulationResult | null;
  loading: boolean;
  error?: string | null;
  /** Wat we verwachten (gebruikt in demo-modus of als simulatie niet kan) */
  extraOut?: { label: string; value: string }[];
}) {
  const portfolio = usePortfolio();
  const symbolOf = (mint: string | null) =>
    mint === null ? 'SOL' : (portfolio.data?.tokens.find((t) => t.mint === mint)?.symbol ?? shortAddress(mint));

  return (
    <>
      <Card style={{ marginTop: space.md }}>
        <Text style={type.label} accessibilityRole="header">
          Wat er verandert in je wallet
        </Text>
        {loading && (
          <View style={{ paddingVertical: space.md, gap: space.md }} accessibilityRole="progressbar" accessibilityLabel="Transactie simuleren">
            {[0, 1].map((i) => (
              <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                <Skeleton width="40%" height={14} />
                <Skeleton width="22%" height={14} />
              </View>
            ))}
            <Text style={type.small}>Transactie simuleren…</Text>
          </View>
        )}
        {!loading && sim?.ok &&
          sim.changes.map((c) => (
            <Row
              key={c.mint ?? 'sol'}
              label={`${symbolOf(c.mint)} ${c.delta < 0 ? 'eruit' : 'erin'}${c.mint === null ? ' (incl. kosten)' : ''}`}
              value={`${c.delta > 0 ? '+' : ''}${formatAmount(c.delta, 6)}`}
              valueStyle={{ color: c.delta < 0 ? colors.loss : colors.gain }}
            />
          ))}
        {!loading && sim?.ok && sim.changes.length === 0 && <Text style={[type.small, { paddingVertical: space.sm }]}>Geen saldowijziging gevonden.</Text>}
        {!loading && !sim && extraOut?.map((r) => <Row key={r.label} label={r.label} value={r.value} valueStyle={{ color: colors.loss }} />)}
      </Card>

      {!loading && (error || (sim && !sim.ok)) && (
        <Warning text={`Simulatie mislukt: deze transactie zou waarschijnlijk falen. ${error ?? sim?.error ?? ''}`} />
      )}
      {!loading && sim?.drains && (
        <Warning text="Let op: (bijna) je hele saldo van een token verlaat je wallet. Controleer of dit echt de bedoeling is." />
      )}
      {!loading && sim?.grantsAccess && (
        <Warning text="Let op: deze transactie geeft een ander adres toegang tot je tokens (het kan ze later weghalen). Onderteken alleen als je dit echt wilt." />
      )}
      {!loading && !!sim?.unknownPrograms.length && (
        <Warning
          text={`Deze transactie gebruikt onbekende programma's (${sim.unknownPrograms.map(shortAddress).join(', ')}). Onderteken alleen als je de app vertrouwt.`}
        />
      )}
    </>
  );
}

export function Warning({ text }: { text: string }) {
  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLabel={`Waarschuwing. ${text}`}
      style={{
        flexDirection: 'row',
        gap: space.md,
        alignItems: 'center',
        marginTop: space.md,
        padding: space.lg,
        borderRadius: space.xl,
        backgroundColor: colors.card,
        borderWidth: 1,
        borderColor: colors.loss,
      }}
    >
      <Icon name="warning" color={colors.loss} size={20} />
      <Text style={[type.small, { color: colors.text, flex: 1 }]}>{text}</Text>
    </View>
  );
}
