// Scherm 3 – Home: saldo, Versturen/Ontvangen, staking-kaart, tokenlijst (Helius via Supabase).
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNfts, usePortfolio } from '../../src/api/hooks';
import { useAddress } from '../../src/auth';
import { Icon } from '../../src/components/Icon';
import { EmptyState, TokenRow } from '../../src/components/TokenRow';
import { Button, Card, DemoBanner, Pill, QueryState } from '../../src/components/ui';
import { config, isDemo } from '../../src/config';
import { formatEur, formatPct, shortAddress } from '../../src/format';
import { staking } from '../../src/mock';
import { useSettings } from '../../src/settings';
import { colors, fonts, space, type } from '../../src/theme';

export default function Home() {
  const address = useAddress();
  const portfolio = usePortfolio();
  const nfts = useNfts();
  const { settings, update } = useSettings();
  const [tab, setTab] = useState<'tokens' | 'nfts'>('tokens');
  const [copied, setCopied] = useState(false);

  const allTokens = portfolio.data?.tokens ?? [];
  const tokens = settings.hideSpam ? allTokens.filter((t) => !t.spam) : allTokens;
  const hiddenCount = allTokens.length - tokens.length;
  const total = portfolio.data?.totalEur ?? 0;
  const change = portfolio.data?.change24hEur ?? 0;
  const base = total - change;
  const changePct = base > 0 ? (change / base) * 100 : 0;
  const up = change >= 0;
  const visibleNfts = (nfts.data ?? []).filter((n) => !(settings.hideSpam && n.spam));

  async function copyAddress() {
    if (!address) return;
    await Clipboard.setStringAsync(address);
    Haptics.selectionAsync();
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }

  const hidden = settings.hideBalance;

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={portfolio.isRefetching}
          onRefresh={() => {
            portfolio.refetch();
            nfts.refetch();
          }}
          tintColor={colors.accent}
        />
      }
    >
      {isDemo && <DemoBanner />}
      <View style={styles.inner}>
        <Pressable style={styles.walletPicker} onPress={copyAddress}>
          <Text style={[type.body, { color: colors.textSecondary }]}>
            {copied ? 'Adres gekopieerd' : `Wallet 1 · ${address ? shortAddress(address) : ''}`}
          </Text>
          <Icon name={copied ? 'check' : 'copy'} size={15} color={colors.textSecondary} />
          {config.cluster === 'devnet' && !isDemo && <Text style={styles.devnet}>DEVNET</Text>}
        </Pressable>

        <Pressable onPress={() => update({ hideBalance: !hidden })}>
          <Text style={type.balance} adjustsFontSizeToFit numberOfLines={1}>
            {portfolio.isLoading ? '…' : hidden ? '••••••' : formatEur(total)}
          </Text>
        </Pressable>
        {!portfolio.isLoading && !hidden && (
          <Text style={[styles.change, { color: up ? colors.gain : colors.loss }]}>
            {up ? '+' : ''}
            {formatEur(change)}  {formatPct(changePct)}
          </Text>
        )}

        <View style={styles.actions}>
          <Button label="Versturen" icon="arrow-up" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/send')} />
          <Button label="Ontvangen" icon="arrow-down" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/receive')} />
        </View>

        <Pressable onPress={() => router.push('/stake')}>
          <Card style={styles.staking}>
            <View style={{ flex: 1 }}>
              <Text style={type.list}>SOL staken</Text>
              <Text style={type.small}>Verdien ongeveer {staking.apy.toLocaleString('nl-NL')}% per jaar</Text>
            </View>
            <Pill label="Bekijk" small active onPress={() => router.push('/stake')} />
          </Card>
        </Pressable>

        <View style={styles.segment}>
          <Pill label="Tokens" small active={tab === 'tokens'} onPress={() => setTab('tokens')} />
          <Pill label="NFT's" small active={tab === 'nfts'} onPress={() => setTab('nfts')} />
        </View>

        {tab === 'tokens' ? (
          <>
            <QueryState loading={portfolio.isLoading} error={portfolio.error} onRetry={() => portfolio.refetch()} />
            {portfolio.isSuccess && tokens.length === 0 && <EmptyState text="Nog geen tokens. Ontvang SOL om te beginnen." />}
            {tokens.map((t) => (
              <TokenRow key={t.mint} token={t} onPress={() => router.push(`/token/${t.mint}`)} />
            ))}
            {hiddenCount > 0 && (
              <Pressable onPress={() => update({ hideSpam: false })}>
                <Text style={[type.small, { textAlign: 'center', paddingVertical: space.md }]}>
                  {hiddenCount} verborgen spam-token{hiddenCount > 1 ? 's' : ''} · tonen
                </Text>
              </Pressable>
            )}
          </>
        ) : (
          <Pressable onPress={() => router.push('/nfts')}>
            <Card style={styles.staking}>
              <Icon name="grid" color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text style={type.list}>{nfts.isLoading ? '…' : `${visibleNfts.length} NFT's`}</Text>
                <Text style={type.small}>Bekijk je galerij</Text>
              </View>
              <Icon name="chevron-right" color={colors.textSecondary} />
            </Card>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 120, paddingTop: space.md },
  inner: { paddingHorizontal: space.lg },
  walletPicker: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.xs },
  devnet: { fontFamily: fonts.bold, fontSize: 11, color: colors.onAccent, backgroundColor: colors.accent, paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
  change: { fontFamily: fonts.semibold, fontSize: 17, marginTop: space.xs },
  actions: { flexDirection: 'row', gap: space.md, marginTop: space.xl },
  staking: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xl },
  segment: { flexDirection: 'row', gap: space.sm, marginTop: space.xl, marginBottom: space.xs },
});
