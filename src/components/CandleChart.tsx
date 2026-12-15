import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Rect } from 'react-native-svg';
import { formatEur } from '../format';
import type { Candle } from '../types';
import { colors } from '../theme';

/** Korte samenvatting voor schermlezers: een grafiek is anders onzichtbaar voor VoiceOver/TalkBack. */
export function describeCandles(candles: Candle[], rangeLabel?: string): string {
  if (candles.length === 0) return 'Geen koersgegevens';
  const first = candles[0].o;
  const last = candles[candles.length - 1].c;
  const max = Math.max(...candles.map((c) => c.h));
  const min = Math.min(...candles.map((c) => c.l));
  const pct = first > 0 ? ((last - first) / first) * 100 : 0;
  const dir = pct >= 0 ? 'gestegen' : 'gedaald';
  const pctText = Math.abs(pct).toLocaleString('nl-NL', { maximumFractionDigits: 1 });
  return `Koersgrafiek${rangeLabel ? ` ${rangeLabel}` : ''}: ${dir} ${pctText} procent, van ${formatEur(first)} naar ${formatEur(last)}. Hoogste ${formatEur(max)}, laagste ${formatEur(min)}.`;
}

export function CandleChart({ candles, height = 220, rangeLabel }: { candles: Candle[]; height?: number; rangeLabel?: string }) {
  const [width, setWidth] = useState(0);
  if (candles.length === 0) return <View style={{ height }} />;
  const max = Math.max(...candles.map((c) => c.h));
  const min = Math.min(...candles.map((c) => c.l));
  const y = (v: number) => ((max - v) / (max - min || 1)) * (height - 8) + 4;
  const step = width / candles.length;
  const bodyW = Math.max(2, step * 0.62);

  return (
    <View
      style={{ height }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="image"
      accessibilityLabel={describeCandles(candles, rangeLabel)}
    >
      {width > 0 && (
        <Svg width={width} height={height}>
          {candles.map((c, i) => {
            const x = i * step + step / 2;
            const up = c.c >= c.o;
            const color = up ? colors.gain : colors.loss;
            return (
              <Line key={`w${i}`} x1={x} x2={x} y1={y(c.h)} y2={y(c.l)} stroke={color} strokeWidth={1.2} />
            );
          })}
          {candles.map((c, i) => {
            const x = i * step + step / 2;
            const up = c.c >= c.o;
            const top = y(Math.max(c.o, c.c));
            const bottom = y(Math.min(c.o, c.c));
            return (
              <Rect
                key={`b${i}`}
                x={x - bodyW / 2}
                y={top}
                width={bodyW}
                height={Math.max(1.5, bottom - top)}
                rx={1}
                fill={up ? colors.gain : colors.loss}
              />
            );
          })}
        </Svg>
      )}
    </View>
  );
}
