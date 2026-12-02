import { router } from 'expo-router';
import { useState as useStateRN, type ReactNode } from 'react';
import { Image } from 'expo-image';
import {
  ActivityIndicator,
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

type ButtonProps = {
  label: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'outline';
  icon?: IconName;
  left?: ReactNode;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Pill-knop van 56 px hoog, volledig rond. */
export function Button({ label, onPress, variant = 'primary', icon, left, disabled, loading, style }: ButtonProps) {
  const isPrimary = variant === 'primary';
  const fg = isPrimary ? colors.onAccent : colors.text;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        isPrimary && { backgroundColor: colors.accent },
        variant === 'secondary' && { backgroundColor: colors.pill },
        variant === 'outline' && { borderWidth: 1, borderColor: colors.border },
        (disabled || pressed) && { opacity: disabled ? 0.4 : 0.8 },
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
      style={[styles.pill, small && styles.pillSmall, active && { backgroundColor: colors.accent }]}
    >
      <Text style={[styles.pillLabel, small && { fontSize: 13 }, active && { color: colors.onAccent }]}>{label}</Text>
    </Pressable>
  );
}

/** Rond token-icoon: logo als dat er is, anders de eerste letter op een kleur. */
export function TokenIcon({ symbol, color, size = 44, logo }: { symbol: string; color: string; size?: number; logo?: string | null }) {
  const [failed, setFailed] = useStateRN(false);
  if (logo && !failed) {
    return (
      <Image
        source={logo}
        onError={() => setFailed(true)}
        cachePolicy="memory-disk"
        recyclingKey={logo}
        transition={120}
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
      <Text style={{ fontFamily: fonts.extrabold, fontSize: size * 0.38, color: colors.onAccent }}>
        {(symbol || '?').slice(0, 1).toUpperCase()}
      </Text>
    </View>
  );
}

/** Laad-, fout- en lege status voor lijsten. */
export function QueryState({ loading, error, onRetry }: { loading?: boolean; error?: unknown; onRetry?: () => void }) {
  if (loading) {
    return (
      <View style={{ padding: space.xxl, alignItems: 'center' }}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={{ padding: space.xl, alignItems: 'center', gap: space.md }}>
        <Text style={[type.small, { textAlign: 'center' }]}>
          {error instanceof Error ? error.message : 'Er ging iets mis.'}
        </Text>
        {onRetry && <Pill label="Opnieuw" small onPress={onRetry} />}
      </View>
    );
  }
  return null;
}

/** Banner die laat zien dat de app op mockdata draait. */
export function DemoBanner() {
  return (
    <View style={{ marginBottom: space.sm, padding: space.md, borderRadius: 16, borderWidth: 1, borderColor: colors.border }}>
      <Text style={[type.small, { fontSize: 12 }]}>Demo-modus: voorbeelddata. Vul .env in voor je echte wallet.</Text>
    </View>
  );
}

export function CircleButton({
  icon,
  onPress,
  size = 44,
  accent,
}: {
  icon: IconName;
  onPress?: () => void;
  size?: number;
  accent?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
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
      <CircleButton icon={close ? 'close' : 'back'} size={40} onPress={() => (router.canGoBack() ? router.back() : router.replace('/home'))} />
      <Text style={[type.list, { flex: 1, textAlign: 'center' }]} numberOfLines={1}>
        {title}
      </Text>
      <View style={{ width: 40, alignItems: 'flex-end' }}>{right}</View>
    </View>
  );
}

export function Row({ label, value, valueStyle }: { label: string; value: ReactNode; valueStyle?: StyleProp<TextStyle> }) {
  return (
    <View style={styles.row}>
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
  return (
    <Text style={[type.small, { color: pct >= 0 ? colors.gain : colors.loss }, style]}>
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
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: space.sm + 2,
  },
});
