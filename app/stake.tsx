// SOL staken (fase 3) via liquid staking: SOL ↔ JupSOL via Jupiter.
// Voordeel: geen wachttijd bij unstaken (je swapt terug), en je JupSOL blijft gewoon in je wallet.
import { router } from 'expo-router';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePortfolio } from '../src/api/hooks';
import { Button, Card, Divider, ErrorState, Header, Row, Skeleton, TokenIcon } from '../src/components/ui';
import { formatAmount, formatEur } from '../src/format';
import { SOL_MINT } from '../src/lib/solana';
import { staking } from '../src/mock';
import { colors, space, type } from '../src/theme';

const JUPSOL_MINT = 'jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v';

export default function Stake() {
  const portfolio = usePortfolio();
  const sol = portfolio.data?.tokens.find((t) => t.mint === SOL_MINT);
  const jupsol = portfolio.data?.tokens.find((t) => t.mint === JUPSOL_MINT);
  const loading = portfolio.isLoading && !portfolio.data;
  const canStake = !!sol && sol.balance > 0.01;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title="SOL staken" />
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        <Text style={type.h1}>Laat je SOL voor je werken</Text>
        <Text style={[type.body, { color: colors.textSecondary, lineHeight: 23 }]}>
          Je ruilt SOL in voor JupSOL. JupSOL groeit elk Solana-tijdvak (ongeveer elke 2 dagen) in waarde ten opzichte van SOL,
          gemiddeld zo'n {staking.apy.toLocaleString('nl-NL')}% per jaar. Terug naar SOL kan altijd direct.
        </Text>

        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <TokenIcon symbol="J" color={colors.gain} logo={jupsol?.logo} size={40} />
            <View style={{ flex: 1 }}>
              <Text style={type.label}>Gestaakt</Text>
              {loading ? (
                <Skeleton width="60%" height={18} style={{ marginTop: 4 }} />
              ) : (
                <Text style={type.list}>{formatAmount(jupsol?.balance ?? 0)} JupSOL</Text>
              )}
            </View>
            {loading ? (
              <Skeleton width={64} height={18} />
            ) : (
              <Text style={type.list}>{formatEur((jupsol?.balance ?? 0) * (jupsol?.priceEur ?? 0))}</Text>
            )}
          </View>
          <Divider />
          <Row label="Beschikbaar" value={loading ? <Skeleton width={80} height={14} /> : `${formatAmount(sol?.balance ?? 0)} SOL`} />
          <Divider />
          <Row label="Verwacht rendement" value={`± ${staking.apy.toLocaleString('nl-NL')}% per jaar`} />
          <Divider />
          <Row label="Validators" value="Jupiter (via Sanctum)" />
        </Card>

        {portfolio.error && !portfolio.data && <ErrorState error={portfolio.error} onRetry={() => portfolio.refetch()} />}

        <Text style={[type.small, { fontSize: 12 }]}>
          Rendement is niet gegarandeerd. Er geldt de gewone Orbit-swapfee. Risico: smart-contract-risico van het staking-protocol.
        </Text>
      </ScrollView>
      <View style={{ padding: space.xl, gap: space.md }}>
        {!loading && !canStake && (
          <Text style={[type.small, { textAlign: 'center' }]}>Je hebt minimaal 0,01 SOL nodig om te staken.</Text>
        )}
        <Button
          label="Staken"
          disabled={!canStake}
          onPress={() => router.push({ pathname: '/swap', params: { from: SOL_MINT, to: JUPSOL_MINT, title: 'stake' } })}
        />
        <Button
          label="Unstaken"
          variant="secondary"
          disabled={!jupsol || jupsol.balance <= 0}
          onPress={() => router.push({ pathname: '/swap', params: { from: JUPSOL_MINT, to: SOL_MINT } })}
        />
      </View>
    </SafeAreaView>
  );
}
