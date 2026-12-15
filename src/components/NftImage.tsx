import { Image } from 'expo-image';
import { memo, useState } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { colors } from '../theme';
import { Icon } from './Icon';

/**
 * NFT-afbeelding met schijfcache. Zonder afbeelding of als laden mislukt (dode IPFS-link e.d.)
 * tonen we een rustige placeholder met icoon in plaats van een leeg vlak.
 */
export const NftImage = memo(function NftImage({
  uri,
  color,
  recyclingKey,
  iconSize = 28,
  style,
}: {
  uri?: string | null;
  color?: string;
  recyclingKey?: string;
  iconSize?: number;
  style: StyleProp<ViewStyle>;
}) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) {
    return (
      <View
        style={[style, { backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }]}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <Icon name="image" size={iconSize} color={colors.textSecondary} />
      </View>
    );
  }
  return (
    <Image
      source={uri}
      recyclingKey={recyclingKey}
      cachePolicy="memory-disk"
      contentFit="cover"
      transition={150}
      onError={() => setFailed(true)}
      accessibilityIgnoresInvertColors
      style={[style as object, { backgroundColor: color ?? colors.pill }]}
    />
  );
});
