import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { dur, tr, translateText, type Directions, type TransitLeg, type StayMove, type TransitPath } from '@kotoventure/shared';
import { Text } from './Text';
import { TransitMap } from './TransitMap';
import { won } from './kit';
import { C, R, shadow } from './theme';

const ICON: Record<TransitLeg['mode'], string> = { walk: '🚶', subway: '🚇', train: '🚄', bus: '🚌', flight: '✈️', wait: '⏳' };
const WALK = '#C9CDD6';
const WAIT = '#E2E5EB';

const rides = (p: TransitPath) => p.legs.filter((l) => l.mode !== 'walk' && l.mode !== 'wait');
/** the name a map app puts on a ride: line ("4호선", "KTX") or bus number */
const lineName = (l: TransitLeg, lang: string) => (l.line ? tr(l.line, lang) : '');

/** Small coloured badge of a line or bus number. */
function LineChip({ leg, lang }: { leg: TransitLeg; lang: string }) {
  return (
    <View style={{ backgroundColor: leg.color ?? C.navy, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1, flexShrink: 1 }}>
      <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '900' }} numberOfLines={1}>
        {lineName(leg, lang)}
      </Text>
    </View>
  );
}

/**
 * One way as a map app lists it: total time, fare, transfers and walking, a bar with one coloured
 * piece per ride (length by minutes) and the lines in order.
 */
export function TransitSummary({ path, lang, party }: { path: TransitPath; lang: string; party?: number }) {
  const ko = lang === 'ko';
  const L = (k: string, e: string) => (ko ? k : translateText(e, lang));
  const r = rides(path);
  const walk = path.legs.filter((l) => l.mode === 'walk').reduce((a, l) => a + l.min, 0);
  return (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
        <Text style={{ fontSize: 20, fontWeight: '900', color: C.ink }}>{dur(path.min, lang)}</Text>
        <Text style={{ fontSize: 12, color: C.inkSoft }}>
          {[
            path.fare ? `${won(path.fare)}${party && party > 1 ? L(' /1인', ' / person') : ''}` : '',
            r.length > 1 ? (ko ? `환승 ${r.length - 1}회` : `${L('환승', 'Transfers')} ${r.length - 1}`) : L('환승 없음', 'No transfers'),
            walk ? `${L('도보', 'Walk')} ${ko ? dur(walk, lang) : translateText(dur(walk, lang), lang)}` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>
      {/* the bar: one piece per leg, length by minutes */}
      <View style={{ flexDirection: 'row', height: 18, borderRadius: 9, overflow: 'hidden', backgroundColor: WAIT }}>
        {path.legs.map((l, i) => {
          const ride = l.mode !== 'walk' && l.mode !== 'wait';
          return (
            <View
              key={i}
              style={{
                flexGrow: Math.max(l.min, 1),
                flexBasis: 0,
                minWidth: ride ? 22 : 6,
                backgroundColor: ride ? l.color ?? C.navy : l.mode === 'walk' ? WALK : WAIT,
                alignItems: 'center',
                justifyContent: 'center',
                borderRightWidth: i < path.legs.length - 1 ? 1 : 0,
                borderRightColor: '#FFF',
              }}
            >
              {ride && l.min >= 8 ? (
                <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '900' }} numberOfLines={1}>
                  {dur(l.min, lang)}
                </Text>
              ) : null}
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 }}>
        {r.map((l, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' }}>
            {i > 0 ? <Text style={{ color: C.inkSoft, fontSize: 12 }}>›</Text> : null}
            <Text style={{ fontSize: 13 }}>{ICON[l.mode]}</Text>
            <LineChip leg={l} lang={lang} />
            {l.from && !path.rough ? (
              <Text style={{ fontSize: 12, color: C.ink, fontWeight: '700', flexShrink: 1 }} numberOfLines={1}>
                {tr(l.from, lang)}
              </Text>
            ) : null}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Stop-by-stop directions: where to board, how many stops, where to get off, and the walks in between. */
export function TransitSteps({ path, lang, from, to }: { path: TransitPath; lang: string; from?: string; to?: string }) {
  const ko = lang === 'ko';
  const L = (k: string, e: string) => (ko ? k : translateText(e, lang));
  return (
    <View style={{ gap: 0 }}>
      {from ? <Stop dot={C.ink} title={from} strong /> : null}
      {path.legs.map((l, i) => {
        if (l.mode === 'walk' || l.mode === 'wait')
          return (
            <Row key={i} color={l.mode === 'walk' ? WALK : WAIT} dashed>
              <Text style={{ fontSize: 13, color: C.inkSoft, fontWeight: '700' }}>
                {ICON[l.mode]} {l.mode === 'walk' ? L('도보', 'Walk') : l.line ? tr(l.line, lang) : ''} {dur(l.min, lang)}
              </Text>
            </Row>
          );
        return (
          <View key={i}>
            {l.from ? <Stop dot={l.color ?? C.navy} title={tr(l.from, lang)} sub={L('승차', 'Board')} /> : null}
            <Row color={l.color ?? C.navy}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <Text style={{ fontSize: 15 }}>{ICON[l.mode]}</Text>
                {l.kind ? <Text style={{ fontSize: 12, color: l.color ?? C.inkSoft, fontWeight: '900' }}>{tr(l.kind, lang)}</Text> : null}
                <LineChip leg={l} lang={lang} />
              </View>
              <Text style={{ fontSize: 12, color: C.inkSoft, marginTop: 2 }}>
                {l.stops ? `${l.stops}${l.mode === 'bus' ? L('개 정류장 이동', l.stops === 1 ? ' stop' : ' stops') : L('개 역 이동', l.stops === 1 ? ' station' : ' stations')} · ` : ''}
                {dur(l.min, lang)}
              </Text>
            </Row>
            {l.to ? <Stop dot={l.color ?? C.navy} title={tr(l.to, lang)} sub={L('하차', 'Get off')} /> : null}
          </View>
        );
      })}
      {to ? <Stop dot={C.red} title={to} strong last /> : null}
    </View>
  );
}

function Row({ color, dashed, children }: { color: string; dashed?: boolean; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ width: 16, alignItems: 'center' }}>
        <View style={{ width: dashed ? 0 : 5, flex: 1, minHeight: 26, backgroundColor: dashed ? undefined : color, borderLeftWidth: dashed ? 3 : 0, borderStyle: dashed ? 'dotted' : 'solid', borderColor: color }} />
      </View>
      <View style={{ flex: 1, paddingVertical: 5 }}>{children}</View>
    </View>
  );
}

function Stop({ dot, title, sub, strong, last }: { dot: string; title: string; sub?: string; strong?: boolean; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
      <View style={{ width: 16, alignItems: 'center' }}>
        <View style={{ width: strong ? 14 : 12, height: strong ? 14 : 12, borderRadius: 7, backgroundColor: strong ? dot : '#FFF', borderWidth: 3, borderColor: dot }} />
      </View>
      <Text style={{ flex: 1, fontWeight: '900', fontSize: strong ? 15 : 14, color: C.ink, paddingBottom: last ? 0 : 1 }}>
        {title}
        {sub ? <Text style={{ fontWeight: '700', fontSize: 12, color: C.inkSoft }}> {sub}</Text> : null}
      </Text>
    </View>
  );
}

/** All the ways from the airport to the first place, map-app style: the suggested one open, the others folded. */
export function DirectionsCard({ d, lang, party, fromText }: { d: Directions; lang: string; party?: number; fromText?: string }) {
  const ko = lang === 'ko';
  const L = (k: string, e: string) => (ko ? k : translateText(e, lang));
  const [open, setOpen] = useState(0);
  return (
    <View style={{ gap: 10 }}>
      <View style={{ backgroundColor: '#F4F6FA', borderRadius: R.s, padding: 10, gap: 2 }}>
        <Text style={{ fontWeight: '900', color: C.ink }}>
          <Text style={{ color: C.blue }}>● </Text>
          {fromText ?? tr(d.from, lang)}
        </Text>
        <Text style={{ fontWeight: '900', color: C.ink }}>
          <Text style={{ color: C.red }}>● </Text>
          {tr(d.to, lang)}
        </Text>
      </View>
      {d.ways.map((w, i) => (
        <Pressable
          key={i}
          testID={`dir-way-${i}`}
          onPress={() => setOpen(open === i ? -1 : i)}
          accessibilityRole="button"
          style={{ borderWidth: 1.5, borderColor: open === i ? C.blue : C.line, borderRadius: R.m, padding: 12, gap: 8, backgroundColor: '#FFF' }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {w.best ? (
              <View style={{ backgroundColor: C.blue, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '900' }}>{L('추천', 'Suggested')}</Text>
              </View>
            ) : null}
            <Text style={{ flex: 1, fontSize: 12, color: C.inkSoft, fontWeight: '700' }} numberOfLines={2}>
              {tr(w.label, lang)}
            </Text>
            <Text style={{ color: C.inkSoft }}>{open === i ? '▲' : '▼'}</Text>
          </View>
          <TransitSummary path={w.path} lang={lang} party={party} />
          {open === i ? (
            <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10, gap: 10 }}>
              <TransitMap path={w.path} lang={lang} to={tr(d.to, lang)} />
              <TransitSteps path={w.path} lang={lang} from={fromText ?? tr(d.from, lang)} to={tr(d.to, lang)} />
            </View>
          ) : null}
        </Pressable>
      ))}
      <Text style={{ fontSize: 11, color: C.inkSoft }}>
        {L(
          '* 대중교통만 (택시 제외) · 인천공항은 제1여객터미널 기준 · 기다리는 시간은 빠져 있어요. 노선·시간표는 출발 전에 지도 앱에서 확인하세요.',
          '* Public transport only (no taxi) · Incheon from Terminal 1 · waiting time not included. Check lines and timetables in a map app before you leave.',
        )}
      </Text>
    </View>
  );
}

/** Public-transport way from the lodging to the next place (shown when that scene starts). */
export function StayMoveCard({ move, lang, party }: { move: StayMove; lang: string; party?: number }) {
  const ko = lang === 'ko';
  const near = move.near ? tr(move.near, lang) : undefined;
  const fromText = ko ? (near ? `숙소 (${near} 근처)` : '숙소') : `${translateText('Your lodging', lang)}${near ? ` · ${near}` : ''}`;
  return (
    <View testID="stay-move" style={{ marginTop: 12, backgroundColor: '#FFF', borderRadius: R.m, padding: 12, gap: 8, ...shadow }}>
      <Text style={{ fontWeight: '900', fontSize: 15, color: C.ink }}>
        🧭 {ko ? '숙소에서 가는 길 (대중교통)' : translateText('From your lodging by public transport', lang)}
      </Text>
      <DirectionsCard d={{ from: move.stay, to: move.to, ways: move.ways }} lang={lang} party={party} fromText={fromText} />
    </View>
  );
}
