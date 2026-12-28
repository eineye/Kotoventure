import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { JEJU, KOREA_ISLANDS, KOREA_OUTLINE, transitMap, tr, translateText, type TransitLeg, type TransitPath } from '@kotoventure/shared';
import { SvgT as T } from './SvgText';

const ICON: Partial<Record<TransitLeg['mode'], string>> = { subway: '🚇', train: '🚄', bus: '🚌', flight: '✈️' };
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/**
 * The chosen way on a simple map: each ride as a line in its colour between the real positions of
 * its stops, dashed walks between stops that are apart, the start, the transfers and the last stop.
 * Long trips get the outline of Korea underneath. Nothing is drawn when the stops have no positions.
 */
export function TransitMap({ path, lang, to }: { path: TransitPath; lang: string; to?: string }) {
  const [w, setW] = useState(0);
  const m = transitMap(path);
  if (!m) return null;
  const ko = lang === 'ko';
  const W = 340;
  const pad = 30;
  const all = [...m.stops.map((s) => [s.lng, s.lat] as [number, number]), ...m.segments.flatMap((s) => [s.a, s.b])];
  const lat0 = all.reduce((a, p) => a + p[1], 0) / all.length;
  const k = Math.cos((lat0 * Math.PI) / 180);
  const xs = all.map((p) => p[0] * k);
  const ys = all.map((p) => -p[1]);
  let minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  // never zoom in further than ~1.5 km across, so a short ride still looks like a map
  const minSpan = 0.014;
  if (maxX - minX < minSpan) [minX, maxX] = [(minX + maxX) / 2 - minSpan / 2, (minX + maxX) / 2 + minSpan / 2];
  if (maxY - minY < minSpan * 0.6) [minY, maxY] = [(minY + maxY) / 2 - minSpan * 0.3, (minY + maxY) / 2 + minSpan * 0.3];
  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const H = Math.round(Math.min(Math.max((W - 2 * pad) * (spanY / spanX) + 2 * pad, 170), 320));
  const sc = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanY);
  const ox = (W - spanX * sc) / 2;
  const oy = (H - spanY * sc) / 2;
  const P = (lng: number, lat: number) => ({ x: ox + (lng * k - minX) * sc, y: oy + (-lat - minY) * sc });
  const wide = spanY > 0.25 || spanX > 0.3;

  // Korea outline for long trips (sea around it)
  const outline = wide ? KOREA_OUTLINE.map(([lng, lat], i) => `${i ? 'L' : 'M'}${P(lng, lat).x.toFixed(1)} ${P(lng, lat).y.toFixed(1)}`).join(' ') + 'Z' : '';
  // scale bar: a round distance near a quarter of the width
  const kmW = ((W - 2 * pad) / sc) * 111.32;
  const nice = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].find((v) => v >= kmW / 4) ?? 200;
  const barPx = (nice / 111.32) * sc;

  // labels: start, end and transfers – skip a transfer label that would sit on top of another one
  const lastName = to ?? tr(m.stops[m.stops.length - 1].name, lang);
  // label boxes: start and arrival first, then transfers that don't cover another label
  const boxes: { x0: number; x1: number; y0: number; y1: number }[] = [];
  const labels = m.stops
    .map((s, i) => ({ s, i, q: P(s.lng, s.lat) }))
    .sort((a, b) => (a.s.role === 'transfer' ? 1 : 0) - (b.s.role === 'transfer' ? 1 : 0))
    .map(({ s, i, q }) => {
      const right = q.x < W * 0.6;
      const name = s.role === 'end' ? lastName : tr(s.name, lang);
      const tag = s.role === 'start' ? (ko ? '출발 ' : `${translateText('Start', lang)} `) : s.role === 'end' ? (ko ? '도착 ' : `${translateText('Arrive', lang)} `) : '';
      const y = s.role === 'end' ? q.y - 12 : q.y + 3.5;
      const x = right ? q.x + (s.role === 'end' ? 12 : 10) : q.x - (s.role === 'end' ? 12 : 10);
      const text = cut(tag + name, 22);
      const fs = s.role === 'transfer' ? 9 : 10.5;
      const tw = [...text].reduce((a, ch) => a + (/[\u1100-\u9fff\uac00-\ud7af\u3040-\u30ff]/.test(ch) ? fs : fs * 0.58), 0);
      const box = { x0: right ? x - 3 : x - tw - 3, x1: right ? x + tw + 3 : x + 3, y0: y - fs + 1, y1: y + 5 };
      return { s, i, right, x, y, text, fs, tw, box };
    })
    .filter(({ s, box }) => {
      const clash = boxes.some((o) => o.x0 < box.x1 && box.x0 < o.x1 && o.y0 < box.y1 && box.y0 < o.y1);
      if (clash && s.role === 'transfer') return false;
      boxes.push(box);
      return true;
    });

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} testID="transit-map" style={{ borderRadius: 10, overflow: 'hidden' }}>
      {w > 0 && (
        <Svg width={w} height={(w * H) / W} viewBox={`0 0 ${W} ${H}`}>
          <Rect x="0" y="0" width={W} height={H} fill={wide ? '#D7EAF5' : '#F1EFE6'} />
          {wide ? (
            <G>
              <Path d={outline} fill="#F4F1E6" stroke="#C9C3B0" strokeWidth="1" />
              {KOREA_ISLANDS.map(([lng, lat, rx, ry], i) => {
                const c = P(lng, lat);
                return <Ellipse key={i} cx={c.x} cy={c.y} rx={rx * k * sc} ry={ry * sc} fill="#F4F1E6" stroke="#C9C3B0" strokeWidth="0.8" />;
              })}
              <Ellipse cx={P(JEJU.lng, JEJU.lat).x} cy={P(JEJU.lng, JEJU.lat).y} rx={JEJU.rx * k * sc} ry={JEJU.ry * sc} fill="#F4F1E6" stroke="#C9C3B0" strokeWidth="1" />
            </G>
          ) : (
            <G>
              {Array.from({ length: 7 }).map((_, i) => (
                <Path key={`h${i}`} d={`M0 ${((i + 1) * H) / 8} H${W}`} stroke="#E4E0D2" strokeWidth="0.8" />
              ))}
              {Array.from({ length: 7 }).map((_, i) => (
                <Path key={`v${i}`} d={`M${((i + 1) * W) / 8} 0 V${H}`} stroke="#E4E0D2" strokeWidth="0.8" />
              ))}
            </G>
          )}
          {/* rides: white casing under the line colour; walks dashed */}
          {m.segments.map((s, i) => {
            const a = P(s.a[0], s.a[1]);
            const b = P(s.b[0], s.b[1]);
            const d = `M${a.x} ${a.y} L${b.x} ${b.y}`;
            return s.walk ? (
              <Path key={i} d={d} stroke={s.color} strokeWidth="2.2" strokeDasharray="3 3" strokeLinecap="round" />
            ) : (
              <G key={i}>
                <Path d={d} stroke="#FFF" strokeWidth="8" strokeLinecap="round" />
                <Path d={d} stroke={s.color} strokeWidth="5" strokeLinecap="round" strokeDasharray={s.mode === 'flight' ? '7 5' : undefined} />
              </G>
            );
          })}
          {/* the kind of ride halfway along each line */}
          {m.segments
            .filter((s) => !s.walk)
            .map((s, i) => {
              const a = P(s.a[0], s.a[1]);
              const b = P(s.b[0], s.b[1]);
              if (Math.hypot(b.x - a.x, b.y - a.y) < 34) return null;
              const x = (a.x + b.x) / 2;
              const y = (a.y + b.y) / 2;
              return (
                <G key={`i${i}`}>
                  <Circle cx={x} cy={y} r="8.5" fill="#FFF" stroke={s.color} strokeWidth="2" />
                  <T x={x} y={y + 3.6} fontSize="9.5" textAnchor="middle">
                    {ICON[s.mode] ?? '•'}
                  </T>
                </G>
              );
            })}
          {m.stops.map((s, i) => {
            const q = P(s.lng, s.lat);
            if (s.role === 'transfer' && [m.stops[0], m.stops[m.stops.length - 1]].some((e) => { const o = P(e.lng, e.lat); return Math.hypot(o.x - q.x, o.y - q.y) < 12; })) return null;
            if (s.role === 'start') return <Circle key={i} cx={q.x} cy={q.y} r="7" fill="#1D4ED8" stroke="#FFF" strokeWidth="2.5" />;
            if (s.role === 'end')
              return (
                <G key={i}>
                  <Path d={`M${q.x} ${q.y} c-6 -8 -9 -11 -9 -15 a9 9 0 0 1 18 0 c0 4 -3 7 -9 15z`} fill="#E5383B" stroke="#FFF" strokeWidth="1.8" />
                  <Circle cx={q.x} cy={q.y - 15} r="3.2" fill="#FFF" />
                </G>
              );
            return <Circle key={i} cx={q.x} cy={q.y} r="4.6" fill="#FFF" stroke={s.color} strokeWidth="2.4" />;
          })}
          {labels.map(({ s, i, right, x, y, text, fs, tw }) => {
            return (
              <G key={`l${i}`}>
                <Rect x={right ? x - 3 : x - tw - 3} y={y - fs + 1} width={tw + 6} height={fs + 4} rx="3" fill="#FFF" opacity="0.85" />
                <T x={x} y={y} fontSize={fs} fontWeight="900" fill={s.role === 'start' ? '#1D4ED8' : s.role === 'end' ? '#C81E1E' : '#33302B'} textAnchor={right ? 'start' : 'end'}>
                  {text}
                </T>
              </G>
            );
          })}
          {/* north arrow and scale bar */}
          <G transform={`translate(${W - 16},18)`}>
            <Path d="M0 -9 L5 5 L0 2 L-5 5Z" fill="#5A4636" />
            <T x={0} y={15} fontSize="8" fontWeight="900" fill="#5A4636" textAnchor="middle">
              N
            </T>
          </G>
          <Path d={`M10 ${H - 10} h${barPx}`} stroke="#5A4636" strokeWidth="2.5" />
          <Path d={`M10 ${H - 14} v8 M${10 + barPx} ${H - 14} v8`} stroke="#5A4636" strokeWidth="1.5" />
          <T x={14 + barPx} y={H - 7} fontSize="8.5" fontWeight="800" fill="#5A4636">
            {nice < 1 ? `${Math.round(nice * 1000)} m` : `${nice} km`}
          </T>
          <T x={W - 8} y={H - 7} fontSize="7.5" fill="#7A7465" textAnchor="end">
            {ko ? '간단한 노선도 · 실제 선로와 다를 수 있어요' : translateText('Simple route map · lines are straight, not the real tracks', lang)}
          </T>
        </Svg>
      )}
    </View>
  );
}
