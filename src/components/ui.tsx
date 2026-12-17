import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useEffect, useState as useStateRN, type ReactNode } from 'react';
import { Image } from 'expo-image';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { BUTTON_HEIGHT, colors, fonts, radius, space, type } from '../theme';
import { Icon, type IconName } from './Icon';
import { bundledLogo } from '../tokenLogos';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
  icon?: IconName;
  left?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Extra uitleg voor schermlezers (VoiceOver/TalkBack). */
  hint?: string;
  /** Voelbare tik bij indrukken; standaard aan voor primaire knoppen. */
  haptic?: boolean;
  testID?: string;
};

/** Pill-knop van 56 px hoog, volledig rond. */
export function Button({ label, onPress, variant = 'primary', icon, left, disabled, loading, style, hint, haptic, testID }: ButtonProps) {
  const isPrimary = variant === 'primary';
  const fg = isPrimary ? colors.onAccent : colors.text;
  const inactive = disabled || loading;
  return (
    <Pressable
      testID={testID}
      onPress={
        onPress &&
        (() => {
          if (haptic ?? isPrimary) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onPress();
        })
      }
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      style={({ pressed }) => [
        styles.button,
        isPrimary && { backgroundColor: colors.accent },
        variant === 'secondary' && { backgroundColor: colors.pill },
        variant === 'outline' && { borderWidth: 1, borderColor: colors.border },
        (disabled || pressed) && { opacity: disabled ? 0.4 : 0.8 },
        pressed && !disabled && { transform: [{ scale: 0.98 }] },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {left}
          {icon && <Icon name={icon} color={fg} size={20} />}
          <Text style={[styles.buttonLabel, { color: fg }]}>{label}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Pill({
  label,
  active,
  onPress,
  small,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  small?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      hitSlop={small ? 6 : 4}
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      accessibilityState={{ selected: !!active }}
      style={({ pressed }) => [
        styles.pill,
        small && styles.pillSmall,
        active && { backgroundColor: colors.accent },
        pressed && { opacity: 0.75 },
      ]}
    >
      <Text style={[styles.pillLabel, small && { fontSize: 13 }, active && { color: colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

/**
 * Rond token-icoon. Volgorde: meegebundeld logo (bekende mint) → logo-URL uit de metadata →
 * eerste letter op een kleur.
 */
export function TokenIcon({
  symbol,
  color,
  size = 44,
  logo,
  mint,
}: {
  symbol: string;
  color: string;
  size?: number;
  logo?: string | null;
  mint?: string | null;
}) {
  const [failed, setFailed] = useStateRN(false);
  const local = bundledLogo(mint);
  const source = local ?? (logo && !failed ? logo : undefined);
  if (source) {
    return (
      <Image
        source={source}
        onError={() => setFailed(true)}
        cachePolicy="memory-disk"
        recyclingKey={mint ?? logo ?? undefined}
        transition={local ? 0 : 120}
        style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.pill }}
      />
    );
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text style={{ fontFamily: fonts.extrabold, fontSize: size * 0.38, color: colors.onAccent }} importantForAccessibility="no" accessibilityElementsHidden>
        {(symbol || '?').slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}

/** Laad-, fout- en lege status voor lijsten. Geef `skeleton` mee voor een rij-skelet i.p.v. een spinner. */
export function QueryState({
  loading,
  error,
  onRetry,
  skeleton,
}: {
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  skeleton?: number;
}) {
  if (loading) {
    if (skeleton) return <SkeletonList rows={skeleton} />;
    return (
      <View style={{ padding: space.xxl, alignItems: 'center' }} accessibilityLabel="Laden" accessibilityRole="progressbar">
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  return null;
}

/** Vertaalt technische fouten naar iets wat een gebruiker begrijpt. */
export function friendlyError(error: unknown): string {
  const msg = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  if (!msg) return 'Er ging iets mis. Probeer het opnieuw.';
  if (/network request failed|failed to fetch|networkerror|timeout|timed out/i.test(msg)) {
    return 'Geen verbinding. Controleer je internet en probeer het opnieuw.';
  }
  if (/429|rate limit|too many/i.test(msg)) return 'Even rustig aan: te veel verzoeken. Probeer het over een minuut opnieuw.';
  if (/5\d\d|internal server/i.test(msg)) return 'De server reageert niet goed. Probeer het zo opnieuw.';
  return msg;
}

/** Foutmelding met icoon en optionele "Opnieuw"-knop. */
export function ErrorState({ error, onRetry, title = 'Laden mislukt' }: { error?: unknown; onRetry?: () => void; title?: string }) {
  return (
    <View style={styles.state} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <View style={[styles.stateIcon, { borderColor: colors.loss }]}>
        <Icon name="warning" color={colors.loss} size={22} />
      </View>
      <Text style={[type.body, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[type.small, { textAlign: 'center' }]}>{friendlyError(error)}</Text>
      {onRetry && <Pill label="Opnieuw proberen" small onPress={onRetry} />}
    </View>
  );
}

/** Lege staat: icoon, korte titel, uitleg en optioneel één actie. */
export function EmptyState({
  text,
  title,
  icon,
  action,
  onAction,
}: {
  text: string;
  title?: string;
  icon?: IconName;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.state}>
      {icon && (
        <View style={styles.stateIcon}>
          <Icon name={icon} color={colors.textSecondary} size={22} />
        </View>
      )}
      {title && <Text style={[type.body, { textAlign: 'center' }]}>{title}</Text>}
      <Text style={[type.small, { textAlign: 'center' }]}>{text}</Text>
      {action && onAction && <Pill label={action} small active onPress={onAction} />}
    </View>
  );
}

/** true als de gebruiker "Beperk beweging" aan heeft staan. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useStateRN(false);
  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled().then((v) => alive && setReduced(v)).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, [setReduced]);
  return reduced;
}

// Eén gedeelde puls voor alle skeletten, zodat ze synchroon ademen en er maar één animatie loopt.
const pulse = new Animated.Value(0);
let pulseUsers = 0;
let pulseLoop: Animated.CompositeAnimation | null = null;
function usePulse(reduced: boolean) {
  useEffect(() => {
    if (reduced) return;
    pulseUsers += 1;
    if (!pulseLoop) {
      pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
      );
      pulseLoop.start();
    }
    return () => {
      pulseUsers -= 1;
      if (pulseUsers === 0 && pulseLoop) {
        pulseLoop.stop();
        pulseLoop = null;
      }
    };
  }, [reduced]);
}

/** Grijs placeholder-blok dat zacht pulseert tijdens het laden. */
export function Skeleton({ width, height, radius: r = 8, style }: { width?: number | `${number}%`; height?: number; radius?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  usePulse(reduced);
  const opacity = reduced ? 0.6 : pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0.9] });
  return (
    <Animated.View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[{ width, height, borderRadius: r, backgroundColor: colors.pill, opacity }, style]}
    />
  );
}

/** Skelet van een tokenrij (icoon, twee regels, bedrag rechts). */
export function SkeletonRow() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
      <Skeleton width={44} height={44} radius={22} />
      <View style={{ flex: 1, gap: 8 }}>
        <Skeleton width="55%" height={16} />
        <Skeleton width="35%" height={12} />
      </View>
      <View style={{ alignItems: 'flex-end', gap: 8 }}>
        <Skeleton width={72} height={16} />
        <Skeleton width={44} height={12} />
      </View>
    </View>
  );
}

export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <View accessibilityLabel="Laden" accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, i) => (
        <SkeletonRow key={i} />
      ))}
    </View>
  );
}

/** Laat inhoud zacht invagen en een paar pixels omhoog schuiven bij het verschijnen. */
export function FadeIn({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [v] = useStateRN(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) {
      v.setValue(1);
      return;
    }
    Animated.timing(v, { toValue: 1, duration: 260, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [reduced, delay, v]);
  const translateY = v.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  return <Animated.View style={[{ opacity: v, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}

/** Banner die laat zien dat de app op mockdata draait. */
export function DemoBanner() {
  return (
    <View
      accessible
      style={{ marginBottom: space.sm, padding: space.md, borderRadius: 16, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', gap: space.sm, alignItems: 'center' }}
    >
      <Icon name="eye" size={14} color={colors.textSecondary} />
      <Text style={[type.small, { fontSize: 12, flex: 1 }]}>Demo-modus: voorbeelddata. Vul .env in voor je echte wallet.</Text>
    </View>
  );
}

export function CircleButton({
  icon,
  onPress,
  size = 44,
  accent,
  label,
}: {
  icon: IconName;
  onPress?: () => void;
  size?: number;
  accent?: boolean;
  /** Verplicht voor schermlezers: een icoon zegt VoiceOver niets. */
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: accent ? colors.accent : colors.pill,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.75 : 1,
      })}
    >
      <Icon name={icon} color={accent ? colors.onAccent : colors.text} size={size * 0.48} />
    </Pressable>
  );
}

/** Kop voor sub-schermen: terugknop + titel. */
export function Header({ title, right, close }: { title?: string; right?: ReactNode; close?: boolean }) {
  return (
    <View style={styles.header}>
      <CircleButton icon={close ? 'close' : 'back'} label={close ? 'Sluiten' : 'Terug'} size={40} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
      <Text style={[type.list, { flex: 1, textAlign: 'center' }]} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View style={{ width: 40, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Row({ label, value, valueStyle }: { label: string; value: ReactNode; valueStyle?: StyleProp<TextStyle> }) {
  return (
    <View style={styles.row} accessible={typeof value === 'string'}>
      <Text style={type.small}>{label}</Text>
      {typeof value === 'string' ? <Text style={[type.body, { fontSize: 15 }, valueStyle]}>{value}</Text> : value}
    </View>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.sm }} />;
}

export function ChangeText({ pct, style }: { pct: number; style?: StyleProp<TextStyle> }) {
  const sign = pct > 0 ? '+' : '';
  // Kleur alleen is niet genoeg (kleurenblindheid, schermlezers): ook een woord voor VoiceOver.
  const spoken = `${pct >= 0 ? 'gestegen' : 'gedaald'} ${Math.abs(pct).toLocaleString('nl-NL', { maximumFractionDigits: 2 })} procent`;
  return (
    <Text style={[type.small, { color: pct >= 0 ? colors.gain : colors.loss }, style]} accessibilityLabel={spoken}>
      {sign}
      {pct.toLocaleString('nl-NL', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%
    </Text>
  );
}

const styles = StyleSheet.create({
  button: {
    height: BUTTON_HEIGHT,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    paddingHorizontal: space.xl,
  },
  buttonLabel: { fontFamily: fonts.bold, fontSize: 17 },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.lg + 2,
  },
  pill: {
    height: 38,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillSmall: { height: 32, paddingHorizontal: space.md },
  pillLabel: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    gap: space.md,
  },
  state: { paddingVertical: space.xxl, paddingHorizontal: space.xl, alignItems: 'center', gap: space.md },
  stateIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: space.xs,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: space.sm + 2,
  },
});
