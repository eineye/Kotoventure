/**
 * Arrival options: realistic ways (and fares) from where travellers land to where they want to go.
 * Most visitors land at Incheon (ICN); some at Gimpo (GMP) or a regional airport; very few by ferry.
 * Fares are typical 2026 examples (adult, KRW). Taxi fares are per car (up to 4 people) and include
 * expressway tolls; late-night surcharges come on top. Players are told to check before travelling.
 */
import type { ArrivalOption, ArrivalPlan, EstItem, L, PartyType, TransitPath } from './types';
import { transitFor } from './transit';

const o = (id: string, mode: ArrivalOption['mode'], en: string, ko: string, min: number, fare: number, extra: Partial<ArrivalOption> = {}): ArrivalOption => ({ id, mode, label: { en, ko }, min, fare, ...extra });

const TAXI_NOTE: L = { en: 'Per car (up to 4), tolls included; +20–40% late at night', ko: '차 1대 요금(최대 4명), 통행료 포함 · 심야 20~40% 할증' };
const LIMO_NOTE: L = { en: 'Luggage goes in the hold; stops near big hotels', ko: '큰 짐은 짐칸에 · 큰 호텔 근처에 정차' };
const AREX_NOTE: L = { en: 'Cheapest and on time; carry your bags on transfers', ko: '가장 싸고 시간이 정확해요 · 환승 때 짐을 들고 이동' };
const TOUT: ArrivalOption = o('tout', 'tout', 'A man in the arrivals hall offering a "taxi"', '도착 홀에서 "택시?" 하고 다가오는 사람', 60, 150000, {
  bad: true,
  perCar: true,
  note: { en: 'Unlicensed – overcharges and no insurance. Use the official taxi rank.', ko: '무허가 영업 – 바가지·보험 없음. 공식 택시 승강장을 이용하세요.' },
});

/** From Incheon Airport by area of the first place (first-leg times to central spots of the area). */
const ICN: Record<string, ArrivalOption[]> = {
  seoul: [
    o('arex', 'arex', 'AREX train + subway', '공항철도 + 지하철', 80, 5000, { note: AREX_NOTE }),
    o('limo', 'limo', 'Airport limousine bus', '공항 리무진버스', 80, 18000, { note: LIMO_NOTE }),
    o('taxi', 'taxi', 'Taxi (official rank)', '택시 (공식 승강장)', 65, 80000, { perCar: true, note: TAXI_NOTE }),
  ],
  incheon: [
    o('subway', 'subway', 'AREX + Incheon subway', '공항철도 + 인천 지하철', 60, 3500, { note: AREX_NOTE }),
    o('bus', 'bus', 'Airport bus', '공항버스', 50, 4000, { note: LIMO_NOTE }),
    o('taxi', 'taxi', 'Taxi (official rank)', '택시 (공식 승강장)', 40, 45000, { perCar: true, note: TAXI_NOTE }),
  ],
  gyeonggi: [
    o('limo', 'limo', 'Airport limousine bus', '공항 리무진버스', 95, 17000, { note: LIMO_NOTE }),
    o('arex', 'arex', 'AREX + subway / train', '공항철도 + 지하철·기차', 115, 6000, { note: AREX_NOTE }),
    o('taxi', 'taxi', 'Taxi (official rank)', '택시 (공식 승강장)', 80, 110000, { perCar: true, note: TAXI_NOTE }),
  ],
};
/** From Gimpo Airport into Seoul */
const GMP: ArrivalOption[] = [
  o('subway', 'subway', 'Subway (Line 5 / 9 / AREX)', '지하철 (5·9호선·공항철도)', 40, 1600, { note: { en: 'Cheapest; stations right under the terminal', ko: '가장 저렴 · 터미널 바로 아래 역' } }),
  o('bus', 'bus', 'Airport / city bus', '공항버스·시내버스', 50, 3000),
  o('taxi', 'taxi', 'Taxi (official rank)', '택시 (공식 승강장)', 35, 30000, { perCar: true, note: TAXI_NOTE }),
];

/** taxi estimate from a bus/subway ride: roughly 60% of the time, ~₩1,000 per minute of driving + base fare */
function taxiFrom(min: number): ArrivalOption {
  const drive = Math.max(10, Math.round((min * 0.6) / 5) * 5);
  return o('taxi', 'taxi', 'Taxi', '택시', drive, Math.max(6000, Math.round((4800 + drive * 1000) / 1000) * 1000), { perCar: true, note: TAXI_NOTE });
}
/** bus vs subway wording of the local ride */
function localOption(go: string, min: number, fare: number): ArrivalOption {
  const rail = /subway|metro|light rail|Line \d|AREX|train/i.test(go) && !/^bus|airport bus|limousine/i.test(go);
  // the mission's own wording (its Korean comes from the course translations)
  return { id: rail ? 'subway' : 'bus', mode: rail ? 'subway' : 'bus', label: { en: go }, min, fare };
}

export interface ArrivalInput {
  hub: string;
  hubName: L;
  area: string;
  first: L;
  lodging?: L;
  /** the mission's own way from the gateway to the first place (shown as the local option) */
  go: string;
  /** minutes and fare of that way */
  direct: [number, number];
  /** mission id: attaches the written transit directions (transit.ts) to the options */
  mission?: string;
}

/** An option following its directions: the time and fare come from the path. */
export function withTransit(op: ArrivalOption, path: TransitPath | undefined): ArrivalOption {
  if (!path) return op;
  return { ...op, transit: path, min: path.min, ...(path.fare ? { fare: path.fare } : {}) };
}

/** Arrival plan at the gateway of a mission. */
export function arrivalPlan(x: ArrivalInput): ArrivalPlan {
  let options: ArrivalOption[];
  if (x.hub === 'ICN') options = ICN[x.area] ?? ICN.seoul;
  else if (x.hub === 'GMP') options = GMP;
  else options = [localOption(x.go, x.direct[0], x.direct[1]), taxiFrom(x.direct[0])];
  // the mission's suggested way is the recommended one
  const pick = bestFor(x.go, options);
  options = options.map((op) => ({ ...op, best: op.id === pick }));
  if (x.mission) {
    const m = x.mission;
    // a record names the option; a single path is the mission's suggested way
    options = options.map((op) => (op.mode === 'taxi' ? op : withTransit(op, transitFor(m, op.id) ?? (op.best ? transitFor(m) : undefined))));
  }
  const airport = !/PORT/.test(x.hub);
  return { from: x.hubName, to: x.first, ...(x.lodging ? { lodging: x.lodging } : {}), options: airport ? [...options, TOUT] : options };
}

/** Local leg after a train / bus / flight to the region (entry routes). */
export function localArrival(from: L, to: L, label: L, leg: [number, number], lodging?: L, transit?: TransitPath): ArrivalPlan {
  const local = withTransit({ id: 'local', mode: 'bus', label, min: leg[0], fare: leg[1], best: true }, transit);
  return { from, to, ...(lodging ? { lodging } : {}), options: [local, taxiFrom(local.min)] };
}

function bestFor(go: string, options: ArrivalOption[]): string {
  const g = go.replace(/\([^)]*\)/g, '');
  const want = /limousine|airport bus/i.test(g) ? ['limo', 'bus'] : /bus/i.test(g) && !/subway|AREX|Line \d/i.test(g) ? ['bus', 'limo'] : /taxi/i.test(g) && !/bus|subway/i.test(g) ? ['taxi'] : ['arex', 'subway'];
  return (options.find((op) => want.includes(op.id)) ?? options[0]).id;
}

const SIZE: Record<PartyType, number> = { solo: 1, couple: 2, friends: 3, group: 6 };
/** what the party pays for an option */
export function arrivalCost(op: ArrivalOption, party: PartyType): number {
  const n = SIZE[party];
  return op.perCar ? op.fare * Math.ceil(n / 4) : op.fare * n;
}

/** The legs of the chosen way (and lodging-first / sight-first), for the route preview and the timeline. */
export function arrivalLegs(plan: ArrivalPlan, op: ArrivalOption, first: 'sight' | 'lodging'): EstItem[] {
  const ride: EstItem = { min: op.min, cat: 'move', label: { en: `${op.label.en} → ${first === 'lodging' && plan.lodging ? plan.lodging.en : plan.to.en}`, ko: `${op.label.ko} → ${first === 'lodging' && plan.lodging ? plan.lodging.ko ?? plan.lodging.en : plan.to.ko ?? plan.to.en}` }, cost: op.fare, perPerson: !op.perCar };
  if (first === 'lodging' && plan.lodging)
    return [
      ride,
      { min: 15, cat: 'task', label: { en: 'Drop the bags at the front desk', ko: '프런트에 짐 맡기기' } },
      { min: 20, cat: 'move', label: { en: `Local transport to ${plan.to.en}`, ko: `${plan.to.ko ?? plan.to.en}까지 이동` }, cost: 1500 },
    ];
  return [ride, { min: 10, cat: 'task', label: { en: 'Coin locker for the suitcase', ko: '물품보관함에 캐리어 맡기기' }, cost: 3000, perPerson: false }];
}
