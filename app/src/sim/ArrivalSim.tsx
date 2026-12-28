import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { arrivalCost, arrivalLegs, dur, itemCost, tr, type ArrivalOption } from '@kotoventure/shared';
import { Text } from '../ui/Text';
import { Btn, P, won } from '../ui/kit';
import { C, R } from '../ui/theme';
import { Box, DoneCard, SimShell, useScore, type SimProps } from './kit';
import { TransitSteps, TransitSummary } from '../ui/TransitView';
import { TransitMap } from '../ui/TransitMap';

const ICON: Record<ArrivalOption['mode'], string> = { arex: '🚆', subway: '🚇', bus: '🚌', limo: '🚌', taxi: '🚕', train: '🚄', tout: '⚠️' };
const LEG_ICON = { move: '➡️', walk: '🚶', task: '🧳', visit: '📍', meal: '🍚', stay: '🏨' } as const;

/**
 * Arrival: compare the ways from the airport (or station) – time and what the whole party pays –
 * choose one, choose to drop the bags at the lodging first or go straight to the first place,
 * and check the route before leaving.
 */
export function ArrivalSim({ step, ctx, onDone }: SimProps) {
  const ko = ctx.lang === 'ko';
  const L = (k: string, e: string) => (ko ? k : e);
  const plan = step.config?.arrival;
  const sc = useScore(15);
  const [pick, setPick] = useState<ArrivalOption | null>(null);
  const [first, setFirst] = useState<'sight' | 'lodging' | null>(null);
  const [done, setDone] = useState(false);
  if (!plan) return null;
  const n = ctx.partySize;
  const options = [...plan.options].sort((a, b) => Number(!!b.best) - Number(!!a.best) || Number(!!a.bad) - Number(!!b.bad));
  const askFirst = !!plan.lodging && !plan.timeInScenes;
  const stage = !pick ? 0 : askFirst && !first ? 1 : done ? 3 : 2;
  const legs = pick ? (plan.timeInScenes ? [] : arrivalLegs(plan, pick, first ?? 'sight')) : [];
  const total = pick ? (plan.timeInScenes ? arrivalCost(pick, ctx.party) : legs.reduce((a, it) => a + itemCost(it, ctx.party), 0)) : 0;
  const minutes = pick ? (plan.timeInScenes ? pick.min : legs.reduce((a, it) => a + it.min, 0)) : 0;

  const choose = (op: ArrivalOption) => {
    if (op.bad) return sc.miss(tr(op.note, ctx.lang) || L('무허가 호객이에요. 공식 승강장을 이용하세요.', 'Unlicensed tout – use the official rank.'));
    sc.ok(L(`${tr(op.label, ctx.lang)} 선택 – ${dur(op.min, ctx.lang)}, 일행 ${won(arrivalCost(op, ctx.party))}`, `${tr(op.label, ctx.lang)} – ${dur(op.min, ctx.lang)}, ${won(arrivalCost(op, ctx.party))} for your party`));
    setPick(op);
  };

  const finish = () =>
    onDone({
      score: sc.final(),
      effects: plan.timeInScenes ? {} : { money: -total, energy: first === 'lodging' ? 5 : -3 },
      flags: [pick?.flag, first ? `first:${first}` : undefined].filter((f): f is string => !!f),
      ...(plan.timeInScenes ? {} : { items: legs }),
      log: [`${tr(plan.from, 'en')} → ${tr(plan.to, 'en')}: ${pick?.label.en} (${won(total)}, ${minutes} min)${first ? ` · ${first === 'lodging' ? 'lodging first' : 'straight to the first place'}` : ''}`],
    });

  return (
    <SimShell
      title={tr(step.title, ctx.lang)}
      stage={stage}
      stages={askFirst ? [L('교통편', 'Transport'), L('먼저 갈 곳', 'First stop'), L('경로', 'Route'), L('결과', 'Done')] : [L('교통편', 'Transport'), L('확인', 'Check'), L('확인', 'Check'), L('결과', 'Done')]}
      fb={sc.fb}
    >
      <P>{tr(step.intro, ctx.lang)}</P>
      <Box style={{ gap: 2 }}>
        <Text style={{ fontWeight: '900', fontSize: 16, color: C.ink }}>
          ✈ {tr(plan.from, ctx.lang)}
        </Text>
        <Text style={{ fontWeight: '900', fontSize: 16, color: C.ink }}>
          📍 {tr(plan.to, ctx.lang)}
        </Text>
        <Text style={{ fontSize: 12, color: C.inkSoft }}>
          {L(`일행 ${n}명 기준 요금이에요 (택시는 1대 최대 4명).`, `Fares are for your party of ${n} (a taxi takes up to 4).`)}
        </Text>
      </Box>

      {stage === 0 &&
        options.map((op) => {
          const party = arrivalCost(op, ctx.party);
          return (
            <Pressable
              key={op.id}
              testID={`arr-${op.id}`}
              onPress={() => choose(op)}
              accessibilityRole="button"
              style={({ pressed }) => ({ backgroundColor: op.bad ? '#FFF7ED' : pressed ? '#EEF4FF' : '#FFF', borderRadius: R.m, borderWidth: 2, borderColor: op.best ? C.blue : op.bad ? '#FDBA74' : C.line, padding: 12, gap: 4 })}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 24 }}>{ICON[op.mode]}</Text>
                <Text style={{ flex: 1, fontWeight: '900', fontSize: 15, color: C.ink }}>{tr(op.label, ctx.lang)}</Text>
                {op.best ? (
                  <View style={{ backgroundColor: C.blue, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '900' }}>{L('추천', 'Suggested')}</Text>
                  </View>
                ) : null}
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
                {op.transit ? null : <Text style={{ fontWeight: '800', color: C.ink }}>⏱ {dur(op.min, ctx.lang)}</Text>}
                <Text style={{ fontWeight: '800', color: C.ink }}>
                  💰 {won(op.fare)}
                  {op.perCar ? L(' /대', ' / car') : L(' /1인', ' / person')}
                </Text>
                <Text style={{ fontWeight: '900', color: op.bad ? C.red : C.blue }}>
                  {L('일행', 'Party')} {won(party)}
                </Text>
              </View>
              {op.transit ? (
                <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, marginTop: 2 }}>
                  <TransitSummary path={op.transit} lang={ctx.lang} />
                </View>
              ) : null}
              {op.note ? <Text style={{ fontSize: 12, color: C.inkSoft }}>{tr(op.note, ctx.lang)}</Text> : null}
            </Pressable>
          );
        })}

      {stage === 1 && pick && plan.lodging && (
        <>
          <Text style={{ fontWeight: '900', fontSize: 16, color: C.ink }}>{L('어디로 먼저 갈까요?', 'Where do you go first?')}</Text>
          {(['lodging', 'sight'] as const).map((f) => {
            const ls = arrivalLegs(plan, pick, f);
            const m = ls.reduce((a, it) => a + it.min, 0);
            const cost = ls.reduce((a, it) => a + itemCost(it, ctx.party), 0);
            return (
              <Pressable key={f} testID={`arr-first-${f}`} onPress={() => setFirst(f)} accessibilityRole="button" style={({ pressed }) => ({ backgroundColor: pressed ? '#EEF4FF' : '#FFF', borderRadius: R.m, borderWidth: 2, borderColor: C.line, padding: 12, gap: 4 })}>
                <Text style={{ fontWeight: '900', fontSize: 15, color: C.ink }}>
                  {f === 'lodging' ? '🏨 ' : '📍 '}
                  {f === 'lodging' ? L('숙소 먼저', 'Lodging first') : L('바로 관광지로', 'Straight to the first place')}
                  {' – '}
                  {f === 'lodging' ? tr(plan.lodging!, ctx.lang) : tr(plan.to, ctx.lang)}
                </Text>
                <Text style={{ fontSize: 12, color: C.inkSoft }}>
                  {f === 'lodging'
                    ? L('짐을 프런트에 맡기고 가볍게 다녀요 (체크인 전에도 대부분 무료로 맡아 줘요).', 'Leave the bags at the front desk and travel light (most places keep them free before check-in).')
                    : L('캐리어는 역 물품보관함에 넣고 바로 구경을 시작해요.', 'Put the suitcase in a station coin locker and start sightseeing right away.')}
                </Text>
                <Text style={{ fontWeight: '800', color: C.blue }}>
                  ⏱ {dur(m, ctx.lang)} · 💰 {L('일행', 'party')} {won(cost)}
                </Text>
              </Pressable>
            );
          })}
          <Btn kind="ghost" small label={L('◀ 교통편 다시 고르기', '◀ Choose another way')} onPress={() => setPick(null)} />
        </>
      )}

      {stage === 2 && pick && (
        <>
          {pick.transit ? (
            <Box style={{ gap: 8 }}>
              <Text style={{ fontWeight: '900', fontSize: 16, color: C.ink }}>🧭 {L('대중교통 길찾기', 'Public-transport directions')}</Text>
              <TransitSummary path={pick.transit} lang={ctx.lang} />
              <TransitMap path={pick.transit} lang={ctx.lang} to={tr(plan.to, ctx.lang)} />
              <TransitSteps path={pick.transit} lang={ctx.lang} from={tr(plan.from, ctx.lang)} to={tr(plan.to, ctx.lang)} />
            </Box>
          ) : null}
          <Box style={{ gap: 0 }}>
            <Text style={{ fontWeight: '900', fontSize: 16, color: C.ink, marginBottom: 6 }}>🗺️ {L('예상 경로', 'Your route')}</Text>
            <Leg icon="✈" title={tr(plan.from, ctx.lang)} />
            {plan.timeInScenes ? (
              <Leg icon={ICON[pick.mode]} title={tr(pick.label, ctx.lang)} sub={`${dur(pick.min, ctx.lang)} · ${won(arrivalCost(pick, ctx.party))}`} line />
            ) : (
              legs.map((it, i) => <Leg key={i} icon={i === 0 ? ICON[pick.mode] : LEG_ICON[it.cat]} title={tr(it.label, ctx.lang)} sub={`${dur(it.min, ctx.lang)}${itemCost(it, ctx.party) ? ` · ${won(itemCost(it, ctx.party))}` : ''}`} line />)
            )}
            <Leg icon="📍" title={tr(plan.to, ctx.lang)} last />
            <View style={{ borderTopWidth: 1, borderTopColor: C.line, marginTop: 8, paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={{ fontWeight: '900', color: C.ink }}>
                ⏱ {L('합계', 'Total')} {dur(minutes, ctx.lang)}
              </Text>
              <Text style={{ fontWeight: '900', color: C.red }}>
                💰 {L('일행', 'Party')} {won(total)}
              </Text>
            </View>
          </Box>
          {plan.options.filter((o) => !o.bad && o.id !== pick.id).length > 0 && (
            <Text style={{ fontSize: 12, color: C.inkSoft }}>
              {L('다른 방법', 'Other ways')}
              {': '}
              {plan.options
                .filter((o) => !o.bad && o.id !== pick.id)
                .map((o) => `${ICON[o.mode]} ${tr(o.label, ctx.lang)} ${dur(o.min, ctx.lang)} · ${won(arrivalCost(o, ctx.party))}`)
                .join('  |  ')}
            </Text>
          )}
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <Btn kind="ghost" style={{ flex: 1 }} label={L('◀ 다시 고르기', '◀ Change')} onPress={() => (askFirst ? setFirst(null) : setPick(null))} />
            <Btn testID="arr-go" style={{ flex: 2 }} label={L('이대로 출발', "Let's go")} onPress={() => setDone(true)} />
          </View>
        </>
      )}

      {stage === 3 && pick && (
        <DoneCard
          title={L('출발!', 'Off you go!')}
          score={sc.final()}
          lang={ctx.lang}
          log={[`${ICON[pick.mode]} ${tr(pick.label, ctx.lang)} · ${dur(minutes, ctx.lang)} · ${won(total)}`, ...(first ? [first === 'lodging' ? L('🏨 숙소에 짐 맡기고 출발', '🏨 Bags at the lodging first') : L('📍 바로 관광지로 (물품보관함)', '📍 Straight to the first place (coin locker)')] : [])]}
          onContinue={finish}
        />
      )}
    </SimShell>
  );
}

function Leg({ icon, title, sub, line, last }: { icon: string; title: string; sub?: string; line?: boolean; last?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ width: 28, alignItems: 'center' }}>
        <Text style={{ fontSize: 18 }}>{icon}</Text>
        {!last && <View style={{ width: 3, flex: 1, minHeight: 10, backgroundColor: line ? C.blue : C.line, borderRadius: 2 }} />}
      </View>
      <View style={{ flex: 1, paddingBottom: last ? 0 : 8 }}>
        <Text style={{ fontWeight: line ? '700' : '900', color: C.ink }}>{title}</Text>
        {sub ? <Text style={{ fontSize: 12, color: C.inkSoft }}>{sub}</Text> : null}
      </View>
    </View>
  );
}
