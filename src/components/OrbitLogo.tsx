// Het Orbit-logo: uil met ring. Bron: assets/logo.svg (zelfde paden, 512×512).
import { memo } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';

const BODY =
  'M256 136 C286 136 312 140 334 146 C354 122 372 104 392 88 C398 84 404 88 403 96 ' +
  'C401 122 398 148 392 172 C412 200 422 238 422 282 C422 370 350 418 256 418 ' +
  'C162 418 90 370 90 282 C90 238 100 200 120 172 C114 148 111 122 109 96 ' +
  'C108 88 114 84 120 88 C140 104 158 122 178 146 C200 140 226 136 256 136 Z';
const BEAK =
  'M236 306 L276 306 C279 306 281 309 279 312 L259 340 C258 342 254 342 253 340 L233 312 C231 309 233 306 236 306 Z';
const RING = 'translate(256 336) rotate(-20)';

export const OrbitLogo = memo(function OrbitLogo({ size = 96 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 512 512" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Defs>
        <ClipPath id="orbitFront">
          <Rect x={-300} y={0} width={600} height={200} />
        </ClipPath>
        <ClipPath id="orbitBody">
          <Path d={BODY} />
        </ClipPath>
      </Defs>
      <G transform={RING}>
        <Ellipse rx={196} ry={50} fill="none" stroke={colors.text} strokeWidth={24} />
      </G>
      <Path d={BODY} fill={colors.accent} />
      <Circle cx={200} cy={256} r={60} fill={colors.text} />
      <Circle cx={312} cy={256} r={60} fill={colors.text} />
      <Circle cx={200} cy={256} r={26} fill={colors.bg} />
      <Circle cx={312} cy={256} r={26} fill={colors.bg} />
      <Path d={BEAK} fill={colors.bg} />
      <G clipPath="url(#orbitBody)">
        <G transform={RING} clipPath="url(#orbitFront)">
          <Ellipse rx={196} ry={50} fill="none" stroke={colors.bg} strokeWidth={44} />
        </G>
      </G>
      <G transform={RING} clipPath="url(#orbitFront)">
        <Ellipse rx={196} ry={50} fill="none" stroke={colors.text} strokeWidth={24} />
      </G>
    </Svg>
  );
});
