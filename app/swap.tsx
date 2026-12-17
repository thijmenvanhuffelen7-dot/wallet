// Scherm 9 – Swap via Jupiter: debounced quote, route, slippage, Orbit-fee, simulatie, ondertekenen met Privy.
import type { VersionedTransaction } from '@solana/web3.js';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMarketToken, usePortfolio, useTokenSearch } from '../src/api/hooks';
import { useAddress } from '../src/auth';
import { Icon } from '../src/components/Icon';
import { SimulationCard, Warning } from '../src/components/SimulationCard';
import { Button, Card, CircleButton, Divider, EmptyState, friendlyError, Header, Pill, Row, Skeleton, TokenIcon } from '../src/components/ui';
import { config, isDemo } from '../src/config';
import { amountToInput, formatAmount, formatEur, normalizeAmount, parseAmount, sanitizeAmountInput } from '../src/format';
import { buildSwapTransaction, getQuote, routeLabel, type QuoteResult } from '../src/lib/jupiter';
import { simulate, type SimulationResult } from '../src/lib/simulate';
import { fromRawAmount, getMintDecimals, SOL_MINT, toRawAmount } from '../src/lib/solana';
import { TX_MAX_AGE_MS, useSendTransaction } from '../src/lib/tx';
import { refreshAfterTx } from '../src/query';
import { useSendDraft } from '../src/send';
import { useSettings } from '../src/settings';
import { colors, fonts, radius, space, type } from '../src/theme';

type SwapToken = {
  mint: string;
  symbol: string;
  name: string;
  decimals?: number | null;
  balance: number;
  priceEur: number;
  color: string;
  logo?: string | null;
};

const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
const POPULAR: SwapToken[] = [
  { mint: SOL_MINT, symbol: 'SOL', name: 'Solana', decimals: 9, balance: 0, priceEur: 0, color: '#9B8CFF' },
  { mint: USDC, symbol: 'USDC', name: 'USD Coin', decimals: 6, balance: 0, priceEur: 0, color: '#3E7BFA' },
  { mint: 'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB', symbol: 'USDT', name: 'Tether', decimals: 6, balance: 0, priceEur: 0, color: '#26A17B' },
  { mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN', symbol: 'JUP', name: 'Jupiter', decimals: 6, balance: 0, priceEur: 0, color: '#5BD86A' },
  { mint: 'jupSoLaHXQiZZTSfEWMTRRgpnyFm8f6sZdosWBjx93v', symbol: 'JupSOL', name: 'Jupiter Staked SOL', decimals: 9, balance: 0, priceEur: 0, color: '#7FE0A7' },
];
const SLIPPAGES = [0.5, 1, 3];

type Quote = { outAmount: number; rate: number; feeAmount: number; route: string; impactPct: number; minOut: number; key: string };
type Review = { tx: VersionedTransaction | null; sim: SimulationResult | null; loading: boolean; error: string | null; builtAt: number; note?: string };
/** Quotes verouderen snel; zolang het scherm open is verversen we ze. */
const QUOTE_REFRESH_MS = 20_000;

export default function Swap() {
  const params = useLocalSearchParams<{ from?: string; to?: string; title?: string }>();
  const owner = useAddress();
  const sendTx = useSendTransaction();
  const { setResult } = useSendDraft();
  const { settings } = useSettings();
  const portfolio = usePortfolio();

  const owned: SwapToken[] = useMemo(
    () => (portfolio.data?.tokens ?? []).filter((t) => !(settings.hideSpam && t.spam)),
    [portfolio.data, settings.hideSpam],
  );
  const [extra, setExtra] = useState<SwapToken[]>([]);
  const all = useMemo(() => {
    const map = new Map<string, SwapToken>();
    [...POPULAR, ...extra, ...owned].forEach((t) => map.set(t.mint, { ...map.get(t.mint), ...t }));
    return Array.from(map.values());
  }, [owned, extra]);

  const [fromMint, setFromMint] = useState(params.from ?? (params.to === SOL_MINT ? USDC : SOL_MINT));
  const [toMint, setToMint] = useState(params.to ?? (fromMint === USDC ? SOL_MINT : USDC));
  const [amountText, setAmountText] = useState('');
  const [slippage, setSlippage] = useState(0.5);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [quoteRaw, setQuoteRaw] = useState<QuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [picker, setPicker] = useState<'from' | 'to' | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [tick, setTick] = useState(0);
  const [busy, setBusy] = useState(false);

  // Prijs/naam ophalen voor tokens die niet in de wallet zitten (bv. via ?to=)
  const needsInfo = (mint: string) => !all.some((t) => t.mint === mint && t.priceEur > 0);
  const fromInfo = useMarketToken(needsInfo(fromMint) ? fromMint : undefined);
  const toInfo = useMarketToken(needsInfo(toMint) ? toMint : undefined);
  useEffect(() => {
    const add = [fromInfo.data, toInfo.data].filter(Boolean).map((m) => ({ ...m!, balance: all.find((t) => t.mint === m!.mint)?.balance ?? 0 }));
    if (add.length) setExtra((prev) => [...prev.filter((p) => !add.some((a) => a.mint === p.mint)), ...add]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromInfo.data, toInfo.data]);

  const placeholder = (mint: string): SwapToken => ({ mint, symbol: '…', name: '', balance: 0, priceEur: 0, color: colors.pill });
  const from = all.find((t) => t.mint === fromMint) ?? placeholder(fromMint);
  const to = all.find((t) => t.mint === toMint) ?? placeholder(toMint);
  const amount = parseAmount(amountText);
  const tooMuch = amount > from.balance;
  const devnetBlocked = !isDemo && config.cluster === 'devnet';

  const quoteKey = `${amountText}|${fromMint}|${toMint}|${slippage}`;
  const quoteFresh = !!quote && quote.key === quoteKey;

  // Koers automatisch verversen zolang er een quote staat en er geen review open is.
  useEffect(() => {
    if (!quote || review) return;
    const id = setInterval(() => setTick((t) => t + 1), QUOTE_REFRESH_MS);
    return () => clearInterval(id);
  }, [quote, review]);

  // Debounced quote bij elke wijziging.
  useEffect(() => {
    setQuoteError(null);
    if (amount <= 0 || fromMint === toMint || devnetBlocked) {
      setQuote(null);
      setQuoteRaw(null);
      return;
    }
    setLoading(true);
    const controller = new AbortController();
    const id = setTimeout(async () => {
      try {
        if (isDemo) {
          const gross = (amount * from.priceEur) / (to.priceEur || 1);
          const fee = gross * (config.platformFeeBps / 10_000);
          setQuote({
            outAmount: gross - fee,
            rate: from.priceEur / (to.priceEur || 1),
            feeAmount: fee,
            route: 'Orca',
            impactPct: 0.05,
            minOut: (gross - fee) * (1 - slippage / 100),
            key: quoteKey,
          });
          return;
        }
        const inDecimals = from.decimals ?? (await getMintDecimals(fromMint));
        const outDecimals = to.decimals ?? (await getMintDecimals(toMint));
        const res = await getQuote({
          inputMint: fromMint,
          outputMint: toMint,
          amountRaw: toRawAmount(normalizeAmount(amountText), inDecimals),
          slippageBps: Math.round(slippage * 100),
          signal: controller.signal,
        });
        const out = fromRawAmount(res.quote.outAmount, outDecimals);
        setQuoteRaw(res);
        setQuote({
          outAmount: out,
          rate: out / amount,
          feeAmount: res.quote.platformFee ? fromRawAmount(res.quote.platformFee.amount, outDecimals) : 0,
          route: routeLabel(res.quote),
          impactPct: Number(res.quote.priceImpactPct) * 100,
          minOut: fromRawAmount(res.quote.otherAmountThreshold, outDecimals),
          key: quoteKey,
        });
      } catch (e) {
        if (controller.signal.aborted) return;
        setQuote(null);
        setQuoteError(friendlyError(e));
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, tick > 0 && quoteFresh ? 0 : 450);
    return () => {
      controller.abort();
      clearTimeout(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [amountText, fromMint, toMint, slippage, from.priceEur, to.priceEur, tick]);

  function flip() {
    setFromMint(toMint);
    setToMint(fromMint);
  }

  async function startReview(note?: string) {
    if (isDemo) {
      setReview({ tx: null, sim: null, loading: false, error: null, builtAt: Date.now() });
      return;
    }
    if (!owner) return;
    setReview({ tx: null, sim: null, loading: true, error: null, builtAt: 0, note });
    try {
      // Altijd met een verse quote bouwen, anders faalt de swap op slippage.
      const inDecimals = from.decimals ?? (await getMintDecimals(fromMint));
      const fresh =
        quoteRaw && quoteFresh && !note
          ? quoteRaw
          : await getQuote({
              inputMint: fromMint,
              outputMint: toMint,
              amountRaw: toRawAmount(normalizeAmount(amountText), inDecimals),
              slippageBps: Math.round(slippage * 100),
            });
      const tx = await buildSwapTransaction(fresh, owner);
      const sim = await simulate(tx, owner);
      setReview({ tx, sim, loading: false, error: null, builtAt: Date.now(), note });
    } catch (e) {
      setReview({ tx: null, sim: null, loading: false, error: friendlyError(e), builtAt: 0, note });
    }
  }

  async function confirmSwap() {
    if (!review) return;
    if (!isDemo && Date.now() - review.builtAt > TX_MAX_AGE_MS) {
      // Te lang gewacht: nieuwe koers + transactie ophalen en de gebruiker opnieuw laten bevestigen.
      await startReview('De koers is vernieuwd. Controleer en bevestig opnieuw.');
      return;
    }
    setBusy(true);
    try {
      const signature = await sendTx(review.tx!);
      setResult({
        title: params.title === 'stake' ? 'Gestaakt' : 'Geswapt',
        subtitle: `${formatAmount(amount, 6)} ${from.symbol} → ${formatAmount(quote?.outAmount ?? 0, 6)} ${to.symbol}`,
        signature,
      });
      refreshAfterTx();
      setReview(null);
      router.replace('/success');
    } catch (e) {
      setReview((r) => (r ? { ...r, error: friendlyError(e) } : r));
    } finally {
      setBusy(false);
    }
  }

  const title = params.title === 'stake' ? 'SOL staken' : 'Swap';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <Header title={title} close />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {devnetBlocked && (
            <Warning text="Swappen via Jupiter werkt alleen op mainnet. Zet EXPO_PUBLIC_SOLANA_CLUSTER=mainnet-beta als je klaar bent met testen op devnet." />
          )}
          <Card style={{ marginTop: devnetBlocked ? space.md : 0 }}>
            <Text style={type.label}>Je betaalt</Text>
            <View style={styles.line}>
              <TextInput
                value={amountText}
                onChangeText={(v) => setAmountText(sanitizeAmountInput(v, from.decimals ?? 9))}
                placeholder="0"
                placeholderTextColor={colors.textSecondary}
                keyboardType="decimal-pad"
                accessibilityLabel={`Bedrag dat je betaalt in ${from.symbol}`}
                style={[styles.amount, tooMuch && { color: colors.loss }]}
              />
              <TokenButton token={from} side="Betalen met" onPress={() => setPicker('from')} />
            </View>
            <View style={styles.line}>
              <Text style={[type.small, tooMuch && { color: colors.loss }]} accessibilityLiveRegion="polite">
                {tooMuch ? 'Onvoldoende saldo' : formatEur(amount * from.priceEur)}
              </Text>
              <Pressable
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`Saldo ${formatAmount(from.balance)} ${from.symbol}`}
                accessibilityHint="Vult je maximale saldo in"
                onPress={() => {
                  const max = from.mint === SOL_MINT ? Math.max(0, from.balance - 0.01) : from.balance;
                  setAmountText(amountToInput(max, Math.min(from.decimals ?? 6, 6)));
                }}
              >
                <Text style={[type.small, { color: colors.accent }]}>Saldo {formatAmount(from.balance)}</Text>
              </Pressable>
            </View>
          </Card>

          <View style={styles.flip}>
            <CircleButton icon="swap" label="Tokens omdraaien" onPress={flip} />
          </View>

          <Card>
            <Text style={type.label}>Je ontvangt</Text>
            <View style={styles.line}>
              {loading && !quoteFresh ? (
                <View style={{ flex: 1, paddingVertical: space.sm }} accessibilityLabel="Koers ophalen" accessibilityRole="progressbar">
                  <Skeleton width="60%" height={36} radius={10} />
                </View>
              ) : (
                <Text
                  style={[styles.amount, !quote && { color: colors.textSecondary }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  accessibilityLabel={quote ? `Je ontvangt ongeveer ${formatAmount(quote.outAmount, 6)} ${to.symbol}` : undefined}
                >
                  {quote ? formatAmount(quote.outAmount, 6) : '0'}
                </Text>
              )}
              <TokenButton token={to} side="Ontvangen in" onPress={() => setPicker('to')} />
            </View>
            <Text style={type.small}>{quote && to.priceEur ? formatEur(quote.outAmount * to.priceEur) : ' '}</Text>
          </Card>

          {quoteError && <Warning text={quoteError} />}

          {loading && !quoteFresh && !quote && amount > 0 && (
            <Card style={{ marginTop: space.md, gap: space.md }}>
              {[0, 1, 2].map((i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Skeleton width="30%" height={14} />
                  <Skeleton width="38%" height={14} />
                </View>
              ))}
            </Card>
          )}

          {quote && (
            <Card style={{ marginTop: space.md, opacity: quoteFresh ? 1 : 0.55 }}>
              <Row label="Koers" value={`1 ${from.symbol} = ${formatAmount(quote.rate, 6)} ${to.symbol}`} />
              <Divider />
              <Row label="Route" value={`Jupiter · ${quote.route}`} />
              <Divider />
              <Row
                label="Prijsimpact"
                value={`${quote.impactPct.toFixed(2).replace('.', ',')}%`}
                valueStyle={quote.impactPct > 2 ? { color: colors.loss } : undefined}
              />
              <Divider />
              <Row
                label={`Orbit-fee (${(config.platformFeeBps / 100).toLocaleString('nl-NL')}%)`}
                value={quote.feeAmount > 0 ? `${formatAmount(quote.feeAmount, 6)} ${to.symbol}` : 'Gratis'}
              />
              <Divider />
              <Row label="Minimaal ontvangen" value={`${formatAmount(quote.minOut, 6)} ${to.symbol}`} />
            </Card>
          )}
          {quote && quote.impactPct > 5 && <Warning text="Hoge prijsimpact: je krijgt flink minder dan de marktprijs." />}

          <Text style={[type.label, { marginTop: space.xl, marginBottom: space.xs }]} accessibilityRole="header">
            Slippage
          </Text>
          <Text style={[type.small, { fontSize: 12, marginBottom: space.sm }]}>
            Hoeveel de koers mag afwijken voordat de swap wordt afgebroken.
          </Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {SLIPPAGES.map((s) => (
              <Pill key={s} small label={`${s.toLocaleString('nl-NL')}%`} active={slippage === s} onPress={() => setSlippage(s)} />
            ))}
          </View>
        </ScrollView>
        <View style={{ padding: space.xl }}>
          <Button
            label={amount <= 0 ? 'Vul een bedrag in' : tooMuch ? 'Onvoldoende saldo' : 'Controleren'}
            disabled={!quoteFresh || tooMuch || devnetBlocked}
            loading={loading && amount > 0 && !tooMuch && !quoteFresh && !quoteError && !devnetBlocked && fromMint !== toMint}
            onPress={() => startReview()}
          />
        </View>
      </KeyboardAvoidingView>

      {/* Review-sheet: simulatie vóór ondertekenen */}
      <Modal visible={!!review} transparent animationType="slide" onRequestClose={() => {
          if (!busy) setReview(null);
        }}>
        <Pressable style={styles.backdrop} onPress={() => !busy && setReview(null)} accessibilityRole="button" accessibilityLabel="Sluiten" />
        <View style={styles.sheet}>
          <View style={styles.grabber} />
          <Text style={type.h1} accessibilityRole="header">
            Bevestig swap
          </Text>
          <Text style={[type.body, { color: colors.textSecondary, marginTop: space.xs }]}>
            {formatAmount(amount, 6)} {from.symbol} → ±{formatAmount(quote?.outAmount ?? 0, 6)} {to.symbol}
          </Text>
          {review?.note && (
            <Text style={[type.small, { color: colors.accent, marginTop: space.sm }]} accessibilityLiveRegion="polite">
              {review.note}
            </Text>
          )}
          <SimulationCard
            sim={review?.sim ?? null}
            loading={!!review?.loading}
            error={review?.error}
            extraOut={[{ label: `${from.symbol} eruit`, value: `-${formatAmount(amount, 6)}` }]}
          />
          <View style={{ gap: space.md, marginTop: space.xl }}>
            <Button
              label="Swappen"
              loading={busy}
              disabled={!isDemo && (!review?.tx || !!review?.loading || !review?.sim?.ok)}
              onPress={confirmSwap}
            />
            <Button label="Annuleren" variant="secondary" disabled={busy} onPress={() => setReview(null)} />
          </View>
        </View>
      </Modal>

      <TokenPicker
        visible={picker !== null}
        tokens={picker === 'from' ? all.filter((t) => t.balance > 0) : all}
        onClose={() => setPicker(null)}
        onPick={(t) => {
          if (!all.some((a) => a.mint === t.mint)) setExtra((prev) => [...prev, t]);
          if (picker === 'from') {
            if (t.mint === toMint) setToMint(fromMint);
            setFromMint(t.mint);
          } else {
            if (t.mint === fromMint) setFromMint(toMint);
            setToMint(t.mint);
          }
          setPicker(null);
        }}
        allowSearch={picker === 'to'}
      />
    </SafeAreaView>
  );
}

function TokenPicker({
  visible,
  tokens,
  onClose,
  onPick,
  allowSearch,
}: {
  visible: boolean;
  tokens: SwapToken[];
  onClose: () => void;
  onPick: (t: SwapToken) => void;
  allowSearch: boolean;
}) {
  const [q, setQ] = useState('');
  const search = useTokenSearch(allowSearch ? q : '');
  const local = tokens.filter((t) => !q || `${t.symbol} ${t.name}`.toLowerCase().includes(q.toLowerCase()));
  const remote = (search.data ?? []).filter((m) => !local.some((l) => l.mint === m.mint)).map((m) => ({ ...m, balance: 0 }));
  const list = [...local, ...remote];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityRole="button" accessibilityLabel="Sluiten" />
      <View style={styles.sheet}>
        <View style={styles.grabber} />
        <Text style={[type.h1, { marginBottom: space.md }]} accessibilityRole="header">
          Kies token
        </Text>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={allowSearch ? 'Zoek naam, symbool of adres' : 'Filter'}
          placeholderTextColor={colors.textSecondary}
          autoCapitalize="none"
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel={allowSearch ? 'Zoek token' : 'Filter tokens'}
          style={styles.search}
        />
        <ScrollView style={{ maxHeight: 400 }} keyboardShouldPersistTaps="handled">
          {list.length === 0 && !search.isFetching && (
            <EmptyState
              icon="search"
              text={q ? `Geen token gevonden voor "${q}".` : 'Je hebt nog geen tokens om mee te betalen.'}
            />
          )}
          {list.map((t) => (
            <Pressable
              key={t.mint}
              style={({ pressed }) => [styles.pickRow, pressed && { opacity: 0.7 }]}
              onPress={() => onPick(t)}
              accessibilityRole="button"
              accessibilityLabel={`${t.symbol}, ${t.name}${t.balance > 0 ? `, saldo ${formatAmount(t.balance)}` : ''}`}
            >
              <TokenIcon symbol={t.symbol} color={t.color} logo={t.logo} mint={t.mint} size={36} />
              <View style={{ flex: 1 }}>
                <Text style={type.list}>{t.symbol}</Text>
                <Text style={type.small} numberOfLines={1}>{t.name}</Text>
              </View>
              {t.balance > 0 && <Text style={type.small}>{formatAmount(t.balance)}</Text>}
            </Pressable>
          ))}
          {search.isFetching &&
            [0, 1, 2].map((i) => (
              <View key={`sk${i}`} style={styles.pickRow}>
                <Skeleton width={36} height={36} radius={18} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Skeleton width="25%" height={16} />
                  <Skeleton width="45%" height={12} />
                </View>
              </View>
            ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

function TokenButton({ token, onPress, side }: { token: SwapToken; onPress: () => void; side: string }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [styles.tokenBtn, pressed && { opacity: 0.75 }]}
      accessibilityRole="button"
      accessibilityLabel={`${side} ${token.symbol}`}
      accessibilityHint="Kies een andere token"
    >
      <TokenIcon symbol={token.symbol} color={token.color} logo={token.logo} mint={token.mint} size={28} />
      <Text style={[type.list, { fontSize: 16 }]}>{token.symbol}</Text>
      <Icon name="chevron-down" size={16} color={colors.textSecondary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { padding: space.xl },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  amount: { flex: 1, minWidth: 0, fontFamily: fonts.extrabold, fontSize: 36, color: colors.text, paddingVertical: space.sm },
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
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: space.lg },
  sheet: {
    backgroundColor: colors.card,
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    padding: space.xl,
    paddingBottom: 40,
  },
  search: {
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.lg,
    color: colors.text,
    fontFamily: fonts.medium,
    marginBottom: space.sm,
  },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
});
