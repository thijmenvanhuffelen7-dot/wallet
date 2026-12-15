// Scherm 3 – Home: saldo, Versturen/Ontvangen, staking-kaart, tokenlijst (Helius via Supabase).
// FlatList: ook wallets met honderden (spam-)tokens scrollen soepel.
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Platform, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useNfts, usePortfolio, useStakingApy } from '../../src/api/hooks';
import { useAddress } from '../../src/auth';
import { Icon } from '../../src/components/Icon';
import { TokenRow } from '../../src/components/TokenRow';
import { Button, Card, DemoBanner, EmptyState, FadeIn, Pill, QueryState, Skeleton } from '../../src/components/ui';
import { config, isDemo } from '../../src/config';
import { formatApy, formatEur, formatPct, shortAddress } from '../../src/format';
import { useManualRefresh } from '../../src/query';
import { useSettings } from '../../src/settings';
import type { Token } from '../../src/types';
import { colors, fonts, radius, space, type } from '../../src/theme';

const openToken = (mint: string) => router.push(`/token/${mint}`);
const keyOf = (t: Token) => t.mint;

export default function Home() {
  const address = useAddress();
  const portfolio = usePortfolio();
  const nfts = useNfts();
  const apy = useStakingApy();
  const { settings, update } = useSettings();
  const [tab, setTab] = useState<'tokens' | 'nfts'>('tokens');
  const [copied, setCopied] = useState(false);
  const { refreshing, onRefresh } = useManualRefresh(portfolio.refetch, nfts.refetch);

  const { tokens, hiddenCount } = useMemo(() => {
    const all = portfolio.data?.tokens ?? [];
    const visible = settings.hideSpam ? all.filter((t) => !t.spam) : all;
    return { tokens: visible, hiddenCount: all.length - visible.length };
  }, [portfolio.data, settings.hideSpam]);

  const nftCount = useMemo(
    () => (nfts.data ?? []).filter((n) => !(settings.hideSpam && n.spam)).length,
    [nfts.data, settings.hideSpam],
  );

  const total = portfolio.data?.totalEur ?? 0;
  const change = portfolio.data?.change24hEur ?? 0;
  const base = total - change;
  const changePct = base > 0 ? (change / base) * 100 : 0;
  const up = change >= 0;
  const hidden = settings.hideBalance;
  // Met bewaarde cache is er direct data; alleen bij een écht lege start "laden" tonen.
  const firstLoad = portfolio.isLoading && !portfolio.data;

  const copyAddress = useCallback(async () => {
    if (!address) return;
    await Clipboard.setStringAsync(address);
    Haptics.selectionAsync();
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  }, [address]);

  const renderItem = useCallback(({ item }: { item: Token }) => <TokenRow token={item} onPress={openToken} />, []);

  const header = (
    <View>
      {isDemo && <DemoBanner />}
      <View style={styles.inner}>
        <Pressable
          style={styles.walletPicker}
          onPress={copyAddress}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel={copied ? 'Adres gekopieerd' : 'Wallet-adres kopiëren'}
        >
          <Text style={[type.body, { color: colors.textSecondary }]}>
            {copied ? 'Adres gekopieerd' : `Wallet 1 · ${address ? shortAddress(address) : ''}`}
          </Text>
          <Icon name={copied ? 'check' : 'copy'} size={15} color={colors.textSecondary} />
          {config.cluster === 'devnet' && !isDemo && <Text style={styles.devnet}>DEVNET</Text>}
        </Pressable>

        {firstLoad ? (
          <View style={{ gap: space.sm, paddingVertical: space.sm }}>
            <Skeleton width="62%" height={56} radius={14} />
            <Skeleton width="38%" height={18} />
          </View>
        ) : (
          <FadeIn>
            <Pressable
              onPress={() => update({ hideBalance: !hidden })}
              accessibilityRole="button"
              accessibilityLabel={hidden ? 'Saldo verborgen' : `Saldo ${formatEur(total)}`}
              accessibilityHint={hidden ? 'Tik om saldo te tonen' : 'Tik om saldo te verbergen'}
            >
              <Text style={type.balance} adjustsFontSizeToFit numberOfLines={1}>
                {hidden ? '••••••' : formatEur(total)}
              </Text>
            </Pressable>
            {!hidden && (
              <Text
                style={[styles.change, { color: up ? colors.gain : colors.loss }]}
                accessibilityLabel={`Vandaag ${up ? 'gestegen' : 'gedaald'} met ${formatEur(Math.abs(change))}`}
              >
                {up ? '+' : ''}
                {formatEur(change)}  {formatPct(changePct)}
              </Text>
            )}
          </FadeIn>
        )}

        <View style={styles.actions}>
          <Button label="Versturen" icon="arrow-up" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/send')} />
          <Button label="Ontvangen" icon="arrow-down" variant="secondary" style={{ flex: 1 }} onPress={() => router.push('/receive')} />
        </View>

        {/* Eén tik-doel: de hele kaart. Het "Bekijk"-label is visueel, geen tweede knop. */}
        <Pressable
          onPress={() => router.push('/stake')}
          accessibilityRole="button"
          accessibilityLabel={apy.data ? `SOL staken, verdien nu ongeveer ${formatApy(apy.data.apy)} per jaar` : 'SOL staken'}
          style={({ pressed }) => pressed && { opacity: 0.8 }}
        >
          <Card style={styles.card}>
            <View style={{ flex: 1 }}>
              <Text style={type.list}>SOL staken</Text>
              <Text style={type.small}>
                {apy.data ? `Verdien nu zo'n ${formatApy(apy.data.apy)} per jaar` : 'Laat je SOL rendement opleveren'}
              </Text>
            </View>
            <View style={styles.cardCta}>
              <Text style={styles.cardCtaText}>Bekijk</Text>
            </View>
          </Card>
        </Pressable>

        <View style={styles.segment} accessibilityRole="tablist">
          <Pill label="Tokens" small active={tab === 'tokens'} onPress={() => setTab('tokens')} />
          <Pill label="NFT's" small active={tab === 'nfts'} onPress={() => setTab('nfts')} />
        </View>

        {tab === 'nfts' && (
          <Pressable
            onPress={() => router.push('/nfts')}
            accessibilityRole="button"
            accessibilityLabel={nfts.isLoading && !nfts.data ? "NFT's laden" : `${nftCount} NFT's, bekijk je galerij`}
            style={({ pressed }) => pressed && { opacity: 0.8 }}
          >
            <Card style={styles.card}>
              <Icon name="grid" color={colors.accent} />
              <View style={{ flex: 1 }}>
                {nfts.isLoading && !nfts.data ? (
                  <Skeleton width={90} height={18} style={{ marginBottom: 4 }} />
                ) : (
                  <Text style={type.list}>{`${nftCount} NFT${nftCount === 1 ? '' : "'s"}`}</Text>
                )}
                <Text style={type.small}>Bekijk je galerij</Text>
              </View>
              <Icon name="chevron-right" color={colors.textSecondary} />
            </Card>
          </Pressable>
        )}
        {tab === 'tokens' && !portfolio.data && (
          <QueryState loading={portfolio.isLoading} skeleton={5} error={portfolio.error} onRetry={() => portfolio.refetch()} />
        )}
      </View>
    </View>
  );

  const footer =
    tab === 'tokens' && hiddenCount > 0 ? (
      <Pressable onPress={() => update({ hideSpam: false })} accessibilityRole="button" hitSlop={4}>
        <Text style={[type.small, { textAlign: 'center', paddingVertical: space.md }]}>
          {hiddenCount} verborgen spam-token{hiddenCount > 1 ? 's' : ''} · tonen
        </Text>
      </Pressable>
    ) : undefined;

  return (
    <FlatList
      data={tab === 'tokens' ? tokens : []}
      keyExtractor={keyOf}
      renderItem={renderItem}
      ListHeaderComponent={header}
      ListFooterComponent={footer}
      ListEmptyComponent={
        tab === 'tokens' && portfolio.isSuccess ? (
          <EmptyState
            icon="arrow-down"
            title="Je wallet is nog leeg"
            text="Ontvang SOL of een ander token om te beginnen."
            action="Ontvangen"
            onAction={() => router.push('/receive')}
          />
        ) : undefined
      }
      contentContainerStyle={styles.content}
      style={{ flex: 1 }}
      initialNumToRender={12}
      windowSize={7}
      removeClippedSubviews={Platform.OS === 'android'}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingBottom: 120, paddingTop: space.md, paddingHorizontal: space.lg },
  inner: {},
  walletPicker: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: space.xs },
  devnet: { fontFamily: fonts.bold, fontSize: 11, color: colors.onAccent, backgroundColor: colors.accent, paddingHorizontal: 6, borderRadius: 6, overflow: 'hidden' },
  cardCta: { height: 32, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  cardCtaText: { fontFamily: fonts.bold, fontSize: 13, color: colors.onAccent },
  change: { fontFamily: fonts.semibold, fontSize: 17, marginTop: space.xs },
  actions: { flexDirection: 'row', gap: space.md, marginTop: space.xl },
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginTop: space.xl },
  segment: { flexDirection: 'row', gap: space.sm, marginTop: space.xl, marginBottom: space.xs },
});
