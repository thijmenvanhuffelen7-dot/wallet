import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '../theme';

export type IconName =
  | 'arrow-up'
  | 'arrow-down'
  | 'swap'
  | 'qr'
  | 'scan'
  | 'search'
  | 'plus'
  | 'back'
  | 'close'
  | 'check'
  | 'copy'
  | 'share'
  | 'settings'
  | 'chevron-right'
  | 'chevron-down'
  | 'eye'
  | 'warning'
  | 'external'
  | 'grid'
  | 'clock'
  | 'image'
  | 'wifi-off'
  | 'lock';

type Props = { name: IconName; size?: number; color?: string; strokeWidth?: number };

export function Icon({ name, size = 22, color = colors.text, strokeWidth = 2 }: Props) {
  const p = { stroke: color, strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none' };
  // Iconen zijn decoratief: de knop of rij eromheen draagt het label voor schermlezers.
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {render(name, p, color)}
    </Svg>
  );
}

function render(name: IconName, p: object, color: string) {
  switch (name) {
    case 'arrow-up':
      return <Path d="M12 19V5M5 12l7-7 7 7" {...p} />;
    case 'arrow-down':
      return <Path d="M12 5v14M19 12l-7 7-7-7" {...p} />;
    case 'swap':
      return <Path d="M7 4v16M7 4L3 8M7 4l4 4M17 20V4M17 20l-4-4M17 20l4-4" {...p} />;
    case 'qr':
      return (
        <>
          <Rect x="3" y="3" width="7" height="7" rx="1.5" {...p} />
          <Rect x="14" y="3" width="7" height="7" rx="1.5" {...p} />
          <Rect x="3" y="14" width="7" height="7" rx="1.5" {...p} />
          <Path d="M14 14h3v3M21 14v.01M14 21h.01M17 21h4v-4" {...p} />
        </>
      );
    case 'scan':
      return <Path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16" {...p} />;
    case 'search':
      return (
        <>
          <Circle cx="11" cy="11" r="7" {...p} />
          <Path d="M20 20l-3.5-3.5" {...p} />
        </>
      );
    case 'plus':
      return <Path d="M12 5v14M5 12h14" {...p} />;
    case 'back':
      return <Path d="M15 18l-6-6 6-6" {...p} />;
    case 'close':
      return <Path d="M6 6l12 12M18 6L6 18" {...p} />;
    case 'check':
      return <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} />;
    case 'copy':
      return (
        <>
          <Rect x="8" y="8" width="12" height="12" rx="2.5" {...p} />
          <Path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" {...p} />
        </>
      );
    case 'share':
      return <Path d="M12 15V3M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" {...p} />;
    case 'settings':
      return (
        <>
          <Circle cx="12" cy="12" r="3" {...p} />
          <Path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" {...p} />
        </>
      );
    case 'chevron-right':
      return <Path d="M9 6l6 6-6 6" {...p} />;
    case 'chevron-down':
      return <Path d="M6 9l6 6 6-6" {...p} />;
    case 'eye':
      return (
        <>
          <Path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" {...p} />
          <Circle cx="12" cy="12" r="3" {...p} />
        </>
      );
    case 'warning':
      return (
        <>
          <Path d="M12 3L2 21h20L12 3z" {...p} />
          <Path d="M12 10v5" {...p} />
          <Circle cx="12" cy="18" r="0.6" fill={color} stroke={color} />
        </>
      );
    case 'external':
      return <Path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" {...p} />;
    case 'clock':
      return (
        <>
          <Circle cx="12" cy="12" r="9" {...p} />
          <Path d="M12 7v5l3 2" {...p} />
        </>
      );
    case 'image':
      return (
        <>
          <Rect x="3" y="4" width="18" height="16" rx="3" {...p} />
          <Circle cx="9" cy="10" r="1.8" {...p} />
          <Path d="M21 16l-5-5-9 9" {...p} />
        </>
      );
    case 'wifi-off':
      return <Path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5.2-2.8M19 13a10 10 0 0 0-2.3-1.7M2 9.5a15 15 0 0 1 4.3-2.7M22 9.5A15 15 0 0 0 11 5.1M12 20h.01" {...p} />;
    case 'lock':
      return (
        <>
          <Rect x="5" y="11" width="14" height="10" rx="2.5" {...p} />
          <Path d="M8 11V8a4 4 0 0 1 8 0v3" {...p} />
        </>
      );
    case 'grid':
      return (
        <>
          <Rect x="4" y="4" width="7" height="7" rx="2" {...p} />
          <Rect x="13" y="4" width="7" height="7" rx="2" {...p} />
          <Rect x="4" y="13" width="7" height="7" rx="2" {...p} />
          <Rect x="13" y="13" width="7" height="7" rx="2" {...p} />
        </>
      );
  }
}
