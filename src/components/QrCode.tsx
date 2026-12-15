// Lichtgewicht QR-code: kleine encoder + één SVG-path.
// (react-native-qrcode-svg trok via zijn logo-functie een complete CSS-parser van ~800 KB mee.)
import createQr from 'qrcode-generator';
import { memo, useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

type Props = { value: string; size: number; color?: string; background?: string; label?: string };

export const QrCode = memo(function QrCode({ value, size, color = '#000000', background = '#FFFFFF', label = 'QR-code' }: Props) {
  const { d, count } = useMemo(() => {
    const qr = createQr(0, 'M'); // 0 = automatisch de kleinste versie kiezen
    qr.addData(value, 'Byte');
    qr.make();
    const n = qr.getModuleCount();
    // Eén path; aaneengesloten donkere modules per rij worden één balk (minder naden, snellere render).
    let path = '';
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!qr.isDark(r, c)) {
          c++;
          continue;
        }
        const start = c;
        while (c < n && qr.isDark(r, c)) c++;
        path += `M${start} ${r}h${c - start}v1h${start - c}z`;
      }
    }
    return { d: path, count: n };
  }, [value]);

  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Rect width={count} height={count} fill={background} />
      <Path d={d} fill={color} />
    </Svg>
  );
});
