import { memo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatAmount, formatEur } from '../format';
import type { Token } from '../types';
import { space, type } from '../theme';
import { ChangeText, TokenIcon } from './ui';

export const TokenRow = memo(function TokenRow({ token, onPress }: { token: Token; onPress?: (mint: string) => void }) {
  const value = token.balance * token.priceEur;
  return (
    <Pressable
      onPress={onPress ? () => onPress(token.mint) : undefined}
      accessibilityRole="button"
      accessibilityLabel={`${token.name}, ${formatAmount(token.balance)} ${token.symbol}, waarde ${formatEur(value)}`}
      accessibilityHint="Opent details"
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        paddingVertical: space.md,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <TokenIcon symbol={token.symbol} color={token.color} logo={token.logo} mint={token.mint} />
      <View style={{ flex: 1 }}>
        <Text style={type.list} numberOfLines={1}>{token.name}</Text>
        <Text style={type.small}>
          {formatAmount(token.balance)} {token.symbol}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={type.list}>{formatEur(value)}</Text>
        <ChangeText pct={token.change24h} />
      </View>
    </Pressable>
  );
});

// EmptyState woont nu in ui.tsx; hier opnieuw geëxporteerd zodat bestaande imports blijven werken.
export { EmptyState } from './ui';
