/**
 * Public-transport directions from where travellers land to the first place of a mission –
 * shown like a map app's transit result: total time, fare, a coloured bar per ride and, for each
 * ride, where to board and where to get off.
 *
 * Paths are written in a short form (see parse()) with Korean stop names; STOPS gives the English.
 * Times are typical door-to-door minutes from Terminal 1 / the arrivals hall (waiting not included),
 * fares are adult card fares (KRW, 2026 examples). Players are told to check a map app before leaving.
 */
import type { Course, L, SimStep, TransitLeg, TransitPath } from './types';

interface LineInfo {
  ko: string;
  en: string;
  color: string;
}

/** urban rail lines (subway, light rail, airport railroad) */
const LINES: Record<string, LineInfo> = {
  arex: { ko: '공항철도', en: 'AREX', color: '#0090D2' },
  '1': { ko: '1호선', en: 'Line 1', color: '#0052A4' },
  '2': { ko: '2호선', en: 'Line 2', color: '#00A84D' },
  '3': { ko: '3호선', en: 'Line 3', color: '#EF7C1C' },
  '4': { ko: '4호선', en: 'Line 4', color: '#00A5DE' },
  '5': { ko: '5호선', en: 'Line 5', color: '#996CAC' },
  '6': { ko: '6호선', en: 'Line 6', color: '#CD7C2F' },
  '9': { ko: '9호선', en: 'Line 9', color: '#BDB092' },
  sb: { ko: '수인분당선', en: 'Suin-Bundang Line', color: '#F5A200' },
  ui: { ko: '우이신설선', en: 'Ui-Sinseol Line', color: '#B0CE18' },
  gimpo: { ko: '김포골드라인', en: 'Gimpo Goldline', color: '#A17E46' },
  i1: { ko: '인천1호선', en: 'Incheon Line 1', color: '#7CA8D5' },
  b1: { ko: '부산 1호선', en: 'Busan Line 1', color: '#F06A00' },
  b2: { ko: '부산 2호선', en: 'Busan Line 2', color: '#81BF48' },
  bgl: { ko: '부산김해경전철', en: 'Busan–Gimhae LRT', color: '#8652A1' },
  d1: { ko: '대구 1호선', en: 'Daegu Line 1', color: '#D93F5C' },
  d3: { ko: '대구 3호선', en: 'Daegu Line 3', color: '#FFB100' },
  gw1: { ko: '광주 1호선', en: 'Gwangju Line 1', color: '#009088' },
  dj1: { ko: '대전 1호선', en: 'Daejeon Line 1', color: '#007448' },
};
/** trains */
const TRAINS: Record<string, LineInfo> = {
  ktx: { ko: 'KTX', en: 'KTX', color: '#1B3F8E' },
  'ktx-eum': { ko: 'KTX-이음', en: 'KTX-Eum', color: '#1B3F8E' },
  itx: { ko: 'ITX-청춘', en: 'ITX-Cheongchun', color: '#2E6DB4' },
  'itx-s': { ko: 'ITX-새마을', en: 'ITX-Saemaeul', color: '#2E6DB4' },
  flight: { ko: '국내선', en: 'Domestic flight', color: '#5B6B8C' },
};
/** bus types (the colour a map app gives each kind of bus) */
const BUSES: Record<string, LineInfo> = {
  air: { ko: '공항버스', en: 'Airport bus', color: '#1E9BD7' },
  blue: { ko: '간선', en: 'Trunk bus', color: '#3D5BAB' },
  green: { ko: '지선', en: 'Branch bus', color: '#53B332' },
  red: { ko: '급행', en: 'Express bus', color: '#E60012' },
  city: { ko: '시내버스', en: 'City bus', color: '#386DE8' },
  village: { ko: '마을버스', en: 'Village bus', color: '#7DBB42' },
  inter: { ko: '시외버스', en: 'Intercity bus', color: '#8E44AD' },
  rural: { ko: '농어촌버스', en: 'Rural bus', color: '#2F9E6B' },
};

/** English names of the stops used below */
const STOPS: Record<string, string> = {
  신촌: 'Sinchon',
  경복궁: 'Gyeongbokgung',
  안국: 'Anguk',
  을지로3가: 'Euljiro 3-ga',
  센텀시티: 'Centum City',
  부여시외버스터미널: 'Buyeo Intercity Bus Terminal',
  순천종합버스터미널: 'Suncheon Bus Terminal',
  순천만국가정원: 'Suncheonman Bay National Garden',
  인천공항1터미널: 'Incheon Int’l Airport T1',
  공덕: 'Gongdeok',
  서울역: 'Seoul Station',
  서울: 'Seoul',
  계양: 'Gyeyang',
  검암: 'Geomam',
  김포공항: 'Gimpo Airport',
  홍대입구: 'Hongik Univ.',
  디지털미디어시티: 'Digital Media City',
  명동: 'Myeongdong',
  명동역: 'Myeongdong Stn.',
  종로5가: 'Jongno 5-ga',
  종로3가: 'Jongno 3-ga',
  종각: 'Jonggak',
  광화문: 'Gwanghwamun',
  서대문역: 'Seodaemun Stn.',
  독립문: 'Dongnimmun',
  충무로: 'Chungmuro',
  이촌: 'Ichon',
  용산: 'Yongsan',
  청량리: 'Cheongnyangni',
  코엑스: 'COEX',
  삼성: 'Samseong',
  선릉: 'Seolleung',
  선정릉: 'Seonjeongneung',
  압구정로데오: 'Apgujeong Rodeo',
  망원: 'Mangwon',
  동대문역사문화공원: 'Dongdaemun History & Culture Park',
  성신여대입구: 'Sungshin Women’s Univ.',
  북한산우이: 'Bukhansan Ui',
  종합운동장: 'Sports Complex',
  잠실: 'Jamsil',
  여의도: 'Yeouido',
  합정: 'Hapjeong',
  합정역: 'Hapjeong Stn.',
  헤이리마을: 'Heyri Art Village',
  수원: 'Suwon',
  수원역: 'Suwon Stn.',
  팔달문: 'Paldalmun Gate',
  한국민속촌: 'Korean Folk Village',
  이천종합터미널: 'Icheon Bus Terminal',
  사기막골도예촌: 'Sagimakgol Pottery Village',
  가평: 'Gapyeong',
  춘천: 'Chuncheon',
  춘천시외버스터미널: 'Chuncheon Intercity Bus Terminal',
  잠진도: 'Jamjindo',
  실미유원지: 'Silmi Resort',
  부평: 'Bupyeong',
  인천: 'Incheon',
  구래: 'Gurae',
  구래역: 'Gurae Stn.',
  강화터미널: 'Ganghwa Bus Terminal',
  강화고인돌유적: 'Ganghwa Dolmen Site',
  센트럴파크: 'Central Park',
  '송도 센트럴파크': 'Songdo Central Park',
  용산역: 'Yongsan Stn.',
  전주: 'Jeonju',
  전주역: 'Jeonju Stn.',
  전주고속버스터미널: 'Jeonju Express Bus Terminal',
  '전동성당·한옥마을': 'Jeondong Cathedral · Hanok Village',
  청주공항: 'Cheongju Airport',
  오송: 'Osong',
  오송역: 'Osong Stn.',
  대전: 'Daejeon',
  대전역: 'Daejeon Stn.',
  중앙로: 'Jungangno',
  중앙로역: 'Jungangno Stn.',
  대전복합터미널: 'Daejeon Bus Terminal',
  공주종합버스터미널: 'Gongju Bus Terminal',
  청주시외버스터미널: 'Cheongju Intercity Bus Terminal',
  단양시외버스터미널: 'Danyang Bus Terminal',
  단양역: 'Danyang Stn.',
  청남대: 'Cheongnamdae',
  보령종합터미널: 'Boryeong Bus Terminal',
  대천역: 'Daecheon Stn.',
  대천해수욕장: 'Daecheon Beach',
  양양국제공항: 'Yangyang Int’l Airport',
  강릉시외버스터미널: 'Gangneung Intercity Bus Terminal',
  강릉역: 'Gangneung Stn.',
  오죽헌: 'Ojukheon',
  속초시외버스터미널: 'Sokcho Intercity Bus Terminal',
  '설악산 소공원': 'Seoraksan Sogongwon',
  양양종합여객터미널: 'Yangyang Bus Terminal',
  죽도해변: 'Jukdo Beach',
  광주송정역: 'Gwangju-Songjeong Stn.',
  농성: 'Nongseong',
  운천: 'Uncheon',
  광주종합버스터미널: 'Gwangju U-Square Terminal',
  보성버스터미널: 'Boseong Bus Terminal',
  대한다원: 'Daehan Dawon',
  남원역: 'Namwon Stn.',
  남원공용버스터미널: 'Namwon Bus Terminal',
  구례공영버스터미널: 'Gurye Bus Terminal',
  화엄사: 'Hwaeomsa Temple',
  여수공항: 'Yeosu Airport',
  여수엑스포역: 'Yeosu-EXPO Stn.',
  대구국제공항: 'Daegu Int’l Airport',
  아양교: 'Ayanggyo',
  아양교역: 'Ayanggyo Stn.',
  동대구: 'Dongdaegu',
  동대구역: 'Dongdaegu Stn.',
  동대구복합환승센터: 'Dongdaegu Transfer Center',
  명덕: 'Myeongdeok',
  서문시장: 'Seomun Market',
  성당못: 'Seongdangmot',
  서부정류장: 'Daegu Seobu Terminal',
  해인사: 'Haeinsa Temple',
  안동터미널: 'Andong Bus Terminal',
  안동역: 'Andong Stn.',
  하회마을: 'Hahoe Village',
  공항: 'Airport',
  사상: 'Sasang',
  서면: 'Seomyeon',
  자갈치: 'Jagalchi',
  부산역: 'Busan Stn.',
  서부산터미널: 'Busan Seobu Bus Terminal',
  통영종합버스터미널: 'Tongyeong Bus Terminal',
  중앙시장: 'Jungang Market',
  '경성대·부경대': 'Kyungsung Univ.·Pukyong Nat’l Univ.',
  '경성대·부경대역': 'Kyungsung Univ. Stn.',
  이기대: 'Igidae Park',
  제주국제공항: 'Jeju Int’l Airport',
  함덕: 'Hamdeok',
  거문오름: 'Geomunoreum',
  '서귀포 중앙로터리': 'Seogwipo Jungang Rotary',
  세화: 'Sehwa',
  제주버스터미널: 'Jeju Bus Terminal',
  '4·3평화공원': 'Jeju 4·3 Peace Park',
  협재해수욕장: 'Hyeopjae Beach',
  애월: 'Aewol',
  신경주: 'Singyeongju',
  신경주역: 'Singyeongju Stn.',
  대릉원: 'Daereungwon',
  양양: 'Yangyang',
  광주: 'Gwangju',
  대구: 'Daegu',
  부산: 'Busan',
  청주: 'Cheongju',
  속초: 'Sokcho',
  강릉: 'Gangneung',
  보령: 'Boryeong',
  공주: 'Gongju',
  단양: 'Danyang',
  보성: 'Boseong',
  구례: 'Gurye',
  안동: 'Andong',
  통영: 'Tongyeong',
};

/** Map positions [lng, lat] of the stops (and of the airports and terminals routes start from). */
const COORDS: Record<string, [number, number]> = {
  '신촌': [126.9368, 37.5551],
  '경복궁': [126.9731, 37.5757],
  '안국': [126.9856, 37.5765],
  '을지로3가': [126.9917, 37.5663],
  '센텀시티': [129.1316, 35.1693],
  '부여시외버스터미널': [126.9103, 36.279],
  '순천종합버스터미널': [127.4925, 34.9595],
  '순천만국가정원': [127.5037, 34.9293],
  '인천공항1터미널': [126.4524, 37.4475],
  '인천국제공항': [126.4505, 37.4602],
  '공덕': [126.9515, 37.5442],
  '서울역': [126.9707, 37.5547],
  '서울': [126.9707, 37.5547],
  '계양': [126.7372, 37.5714],
  '검암': [126.6745, 37.5692],
  '김포공항': [126.8013, 37.5622],
  '김포국제공항': [126.8013, 37.5622],
  '홍대입구': [126.9246, 37.5572],
  '디지털미디어시티': [126.8995, 37.577],
  '명동': [126.986, 37.5609],
  '명동역': [126.986, 37.5609],
  '종로5가': [127.0019, 37.5709],
  '종로3가': [126.9917, 37.5715],
  '종각': [126.9831, 37.5703],
  '광화문': [126.9768, 37.571],
  '서대문역': [126.9666, 37.5658],
  '독립문': [126.9578, 37.5745],
  '충무로': [126.994, 37.5612],
  '이촌': [126.9745, 37.5221],
  '용산': [126.9648, 37.5299],
  '용산역': [126.9648, 37.5299],
  '청량리': [127.0471, 37.5803],
  '청량리역': [127.0471, 37.5803],
  '코엑스': [127.0592, 37.512],
  '삼성': [127.0632, 37.5088],
  '선릉': [127.049, 37.5045],
  '선정릉': [127.0435, 37.5103],
  '압구정로데오': [127.0403, 37.5273],
  '망원': [126.9104, 37.556],
  '동대문역사문화공원': [127.0074, 37.5652],
  '성신여대입구': [127.0166, 37.5926],
  '북한산우이': [127.0122, 37.6629],
  '종합운동장': [127.0738, 37.511],
  '잠실': [127.1, 37.5133],
  '여의도': [126.9246, 37.5216],
  '합정': [126.9139, 37.5495],
  '합정역': [126.9139, 37.5495],
  '헤이리마을': [126.6967, 37.7869],
  '수원': [127.0001, 37.2659],
  '수원역': [127.0001, 37.2659],
  '팔달문': [127.0172, 37.2774],
  '한국민속촌': [127.118, 37.2588],
  '이천종합터미널': [127.4417, 37.2808],
  '사기막골도예촌': [127.4085, 37.3028],
  '가평': [127.5104, 37.8146],
  '춘천': [127.7166, 37.8847],
  '춘천시외버스터미널': [127.7176, 37.8628],
  '잠진도': [126.415, 37.404],
  '실미유원지': [126.417, 37.388],
  '부평': [126.7233, 37.4895],
  '인천': [126.6169, 37.4766],
  '구래': [126.6265, 37.645],
  '구래역': [126.6265, 37.645],
  '강화터미널': [126.4877, 37.747],
  '강화고인돌유적': [126.4373, 37.7717],
  '센트럴파크': [126.6345, 37.3921],
  '송도 센트럴파크': [126.6385, 37.3925],
  '전주': [127.1617, 35.8497],
  '전주역': [127.1617, 35.8497],
  '전주고속버스터미널': [127.1338, 35.8333],
  '전동성당·한옥마을': [127.1497, 35.8136],
  '청주공항': [127.4986, 36.7166],
  '청주국제공항': [127.4986, 36.7166],
  '오송': [127.3275, 36.6203],
  '오송역': [127.3275, 36.6203],
  '대전': [127.4348, 36.3323],
  '대전역': [127.4348, 36.3323],
  '중앙로': [127.4269, 36.3287],
  '중앙로역': [127.4269, 36.3287],
  '대전복합터미널': [127.437, 36.35],
  '대전 버스터미널': [127.437, 36.35],
  '공주종합버스터미널': [127.1236, 36.4646],
  '청주시외버스터미널': [127.431, 36.6262],
  '청주 버스터미널': [127.431, 36.6262],
  '단양시외버스터미널': [128.3655, 36.9842],
  '단양역': [128.3445, 36.9667],
  '청남대': [127.492, 36.459],
  '보령종합터미널': [126.6113, 36.35],
  '대천역': [126.6026, 36.3476],
  '대천해수욕장': [126.513, 36.316],
  '양양국제공항': [128.6689, 38.0612],
  '강릉시외버스터미널': [128.8803, 37.7642],
  '강릉 버스터미널': [128.8803, 37.7642],
  '강릉역': [128.8987, 37.7637],
  '오죽헌': [128.8786, 37.7794],
  '속초시외버스터미널': [128.5914, 38.2048],
  '속초 버스터미널': [128.5914, 38.2048],
  '설악산 소공원': [128.4956, 38.1706],
  '양양종합여객터미널': [128.6195, 38.0747],
  '죽도해변': [128.7569, 37.9714],
  '광주송정역': [126.7928, 35.1374],
  '농성': [126.8835, 35.152],
  '운천': [126.858, 35.1502],
  '광주종합버스터미널': [126.879, 35.16],
  '광주 버스터미널': [126.879, 35.16],
  '보성버스터미널': [127.08, 34.77],
  '대한다원': [127.087, 34.715],
  '남원역': [127.354, 35.4102],
  '남원공용버스터미널': [127.387, 35.413],
  '구례공영버스터미널': [127.463, 35.204],
  '화엄사': [127.495, 35.256],
  '여수공항': [127.6168, 34.8423],
  '여수엑스포역': [127.746, 34.753],
  '대구국제공항': [128.6375, 35.8992],
  '아양교': [128.6461, 35.8846],
  '아양교역': [128.6461, 35.8846],
  '동대구': [128.6283, 35.8793],
  '동대구역': [128.6283, 35.8793],
  '동대구복합환승센터': [128.626, 35.877],
  '대구 버스터미널': [128.626, 35.877],
  '명덕': [128.593, 35.8573],
  '서문시장': [128.5813, 35.8694],
  '성당못': [128.5547, 35.8445],
  '서부정류장': [128.554, 35.841],
  '해인사': [128.098, 35.801],
  '안동터미널': [128.699, 36.566],
  '안동역': [128.6981, 36.5638],
  '하회마을': [128.518, 36.539],
  '공항': [128.9469, 35.1731],
  '김해국제공항': [128.9469, 35.1731],
  '사상': [128.9832, 35.1626],
  '서면': [129.0592, 35.1579],
  '자갈치': [129.027, 35.0975],
  '부산역': [129.0413, 35.1151],
  '서부산터미널': [128.983, 35.164],
  '부산 버스터미널': [128.983, 35.164],
  '통영종합버스터미널': [128.403, 34.8838],
  '중앙시장': [128.4232, 34.8455],
  '경성대·부경대': [129.1003, 35.1378],
  '경성대·부경대역': [129.1003, 35.1378],
  '이기대': [129.122, 35.122],
  '제주국제공항': [126.493, 33.507],
  '함덕': [126.669, 33.543],
  '거문오름': [126.718, 33.454],
  '서귀포 중앙로터리': [126.562, 33.2505],
  '세화': [126.858, 33.525],
  '제주버스터미널': [126.516, 33.5],
  '4·3평화공원': [126.611, 33.443],
  '협재해수욕장': [126.24, 33.394],
  '애월': [126.329, 33.463],
  '신경주': [129.2032, 35.798],
  '신경주역': [129.2032, 35.798],
  '대릉원': [129.212, 35.839],
};
/** map position of a stop by its Korean name, if known */
export const stopCoord = (ko?: string): [number, number] | undefined => (ko ? COORDS[ko.trim()] : undefined);

/** A line, train or bus type the admin can pick: fills the leg's mode, name, type and colour. */
export interface TransitPreset {
  id: string;
  mode: TransitLeg['mode'];
  ko: string;
  en: string;
  color: string;
  /** buses: the preset is a bus type; the number is typed separately */
  bus?: boolean;
}
export const TRANSIT_PRESETS: TransitPreset[] = [
  ...Object.entries(LINES).map(([id, l]) => ({ id, mode: 'subway' as const, ...l })),
  ...Object.entries(TRAINS).map(([id, l]) => ({ id, mode: (id === 'flight' ? 'flight' : 'train') as TransitLeg['mode'], ...l })),
  ...Object.entries(BUSES).map(([id, l]) => ({ id, mode: 'bus' as const, ...l, bus: true })),
];
/** total minutes of a path (legs added up) */
export const pathMinutes = (p: TransitPath) => p.legs.reduce((a, l) => a + (Number(l.min) || 0), 0);
/** English of a known stop name, else undefined */
export const knownStop = (ko: string): string | undefined => STOPS[ko.trim()];

/** stop name with its English (unknown names are reported by stopsMissing()) */
export function stopName(ko: string): L & { ko: string } {
  return { en: STOPS[ko] ?? ko, ko };
}
const MISSING = new Set<string>();

/**
 * Short form, legs separated by "|":
 *   ₩4550            fare of the whole path (first token)
 *   w10              walk 10 minutes
 *   S:<line> A>B m n subway / light rail from A to B, m minutes, n stops
 *   T:<train> A>B m  train (KTX, ITX…) or domestic flight
 *   B:<kind>:<no> A>B m n   bus of a kind (air, blue, green, red, city, village, inter, rural)
 */
export function parsePath(s: string): TransitPath {
  const legs: TransitLeg[] = [];
  let fare = 0;
  for (const raw of s.split('|').map((x) => x.trim()).filter(Boolean)) {
    let m: RegExpMatchArray | null;
    if ((m = raw.match(/^₩(\d+)$/))) fare = Number(m[1]);
    else if ((m = raw.match(/^w(\d+)$/))) legs.push({ mode: 'walk', min: Number(m[1]) });
    else if ((m = raw.match(/^([STB]):(\S+) (.+?)>(.+?) (\d+)(?: (\d+))?$/))) {
      const [, t, id, a, b, min, stops] = m;
      let info: LineInfo | undefined;
      let line: L;
      let kind: L | undefined;
      if (t === 'B') {
        const [k, no] = id.split(':');
        info = BUSES[k];
        line = { en: no, ko: no };
        kind = info ? { en: info.en, ko: info.ko } : undefined;
      } else {
        info = (t === 'S' ? LINES : TRAINS)[id];
        line = info ? { en: info.en, ko: info.ko } : { en: id, ko: id };
      }
      if (!info) throw new Error(`transit: unknown line "${id}" in "${raw}"`);
      for (const n of [a, b]) if (!STOPS[n]) MISSING.add(n);
      legs.push({
        mode: t === 'S' ? 'subway' : t === 'B' ? 'bus' : id === 'flight' ? 'flight' : 'train',
        line, ...(kind ? { kind } : {}), color: info.color,
        from: stopName(a), to: stopName(b), min: Number(min), ...(stops ? { stops: Number(stops) } : {}),
      });
    } else throw new Error(`transit: cannot read "${raw}"`);
  }
  return { legs, min: legs.reduce((a, l) => a + l.min, 0), fare };
}

/** Joins paths (e.g. Incheon → Seoul Station, KTX, then the local ride); walks that meet are merged. */
export function joinPaths(...paths: (TransitPath | undefined)[]): TransitPath {
  const legs: TransitLeg[] = [];
  for (const p of paths)
    for (const l of p?.legs ?? []) {
      const last = legs[legs.length - 1];
      if (l.mode === 'walk' && last?.mode === 'walk') legs[legs.length - 1] = { ...last, min: last.min + l.min };
      else legs.push(l);
    }
  return { legs, min: legs.reduce((a, l) => a + l.min, 0), fare: paths.reduce((a, p) => a + (p?.fare ?? 0), 0) };
}

/** a single plain leg when no exact directions are written (e.g. "local bus / subway, 30 min") */
export function plainPath(min: number, fare: number, label: L): TransitPath {
  return { legs: [{ mode: 'bus', line: label, color: BUSES.city.color, min }], min, fare, rough: true };
}

/* ───────────── airport railroad from Terminal 1 (minutes, stops) ───────────── */
const AREX: Record<string, [number, number]> = { 계양: [30, 6], 검암: [24, 5], 김포공항: [36, 7], 디지털미디어시티: [47, 9], 홍대입구: [51, 10], 공덕: [55, 11], 서울역: [60, 12] };
/** walk to the AREX platform at Terminal 1 and ride to a station */
const AX = (to: keyof typeof AREX) => `w10 | S:arex 인천공항1터미널>${to} ${AREX[to][0]} ${AREX[to][1]}`;
const toMyeongdong = `${AX('서울역')} | w5 | S:4 서울역>명동 4 2`;
const limo = (no: string, to: string, min: number, stops: number) => `w5 | B:air:${no} 인천공항1터미널>${to} ${min} ${stops}`;

/**
 * Directions by mission id. A string is the way the mission suggests (attached to the suggested
 * option); a record names the arrival option it belongs to. "<mission>@rail" / "@bus" is the local
 * ride from the train station / bus terminal of an entry route (regional missions).
 */
const DATA: Record<string, string | Record<string, string>> = {
  /* lodging → the next place (keyed "<scene id>@stay"; departures back to the airport are built from the way in) */
  'sc-12@stay': '₩4250 | w5 | S:arex 홍대입구>인천공항1터미널 52 9 | w10',
  'bf-4@stay': '₩1600 | w5 | S:b1 자갈치>서면 16 9 | w5',
  'bf-9@stay': '₩1850 | w5 | S:b2 센텀시티>사상 30 18 | w5 | S:bgl 사상>공항 10 3 | w5',
  'kc-3@stay': '₩1500 | w5 | S:2 홍대입구>을지로3가 17 8 | w4 | S:3 을지로3가>안국 4 2 | w8',
  'kc-8@stay': '₩1550 | w5 | S:2 신촌>홍대입구 2 1 | w5 | S:arex 홍대입구>김포공항 15 4 | w7',
  'se-palaces-s3@stay': '₩1500 | w5 | S:3 경복궁>안국 2 1 | w10',
  'cc-baekje-s3@stay': '₩4700 | w10 | B:inter:부여 공주종합버스터미널>부여시외버스터미널 50 1 | w15',
  'jl-boseong-s3@stay': '₩7000 | w5 | B:rural:농어촌 대한다원>보성버스터미널 15 5 | w5 | B:inter:순천 보성버스터미널>순천종합버스터미널 60 1 | w5 | B:city:66 순천종합버스터미널>순천만국가정원 20 8 | w5',
  /* Seoul from Incheon (options: AREX, limousine) */
  'seoul-classic': { arex: `₩4550 | ${toMyeongdong} | w3`, limo: `₩18000 | ${limo('6015', '명동역', 75, 9)} | w3` },
  'se-gwangjang': { arex: `₩4550 | ${AX('서울역')} | w5 | S:1 서울역>종로5가 9 4 | w4`, limo: `₩18000 | ${limo('6002', '종로5가', 85, 10)} | w4` },
  'se-palaces': { arex: `₩4450 | ${AX('공덕')} | w5 | S:5 공덕>광화문 8 4 | w12`, limo: `₩18000 | ${limo('6002', '광화문', 75, 7)} | w12` },
  'se-kbeauty': { limo: `₩18000 | ${limo('6015', '명동역', 75, 9)} | w5`, arex: `₩4550 | ${toMyeongdong} | w5` },
  'se-museums': { arex: `₩4550 | ${AX('서울역')} | w5 | S:4 서울역>이촌 8 4 | w8` },
  'se-kpop': {
    limo: `₩18000 | w5 | B:air:6103 인천공항1터미널>코엑스 80 6 | w6 | S:2 삼성>선릉 2 1 | w4 | S:sb 선릉>압구정로데오 5 3 | w3`,
    arex: `₩4750 | ${AX('김포공항')} | w6 | S:9 김포공항>선정릉 37 10 | w4 | S:sb 선정릉>압구정로데오 4 2 | w5`,
  },
  'se-namsan': { limo: `₩18000 | ${limo('6015', '명동역', 75, 9)} | w12`, arex: `₩4550 | ${AX('서울역')} | w5 | S:4 서울역>충무로 6 3 | w5` },
  'se-temple': { arex: `₩4550 | ${AX('서울역')} | w5 | S:1 서울역>종각 5 2 | w7`, limo: `₩18000 | ${limo('6002', '광화문', 75, 7)} | w10` },
  'se-citywall': { arex: `₩4550 | ${AX('서울역')} | w5 | S:1 서울역>종로3가 7 3 | w5 | S:3 종로3가>독립문 6 3 | w15`, limo: `₩18000 | ${limo('6002', '서대문역', 70, 6)} | w20` },
  /* Seoul from Gimpo (subway) */
  'se-mangwon': { subway: '₩1550 | w7 | S:arex 김포공항>디지털미디어시티 11 2 | w4 | S:6 디지털미디어시티>망원 5 3 | w8' },
  'se-bukhansan': { subway: '₩1750 | w7 | S:5 김포공항>동대문역사문화공원 47 24 | w5 | S:4 동대문역사문화공원>성신여대입구 7 4 | w5 | S:ui 성신여대입구>북한산우이 22 12 | w20' },
  'se-hanriver': { subway: '₩1850 | w7 | S:9 김포공항>종합운동장 45 16 | w5 | S:2 종합운동장>잠실 4 2 | w8' },
  'se-hanbok': { subway: '₩1650 | w7 | S:5 김포공항>광화문 41 21 | w12' },
  'se-bike': { subway: '₩1550 | w7 | S:9 김포공항>여의도 18 6 | w5' },
  'se-bbq': { subway: '₩1550 | w7 | S:5 김포공항>공덕 33 17 | w5' },
  'se-jongmyo': { subway: '₩1650 | w7 | S:5 김포공항>종로3가 43 22 | w5' },
  'kculture-experience': '₩1550 | w7 | S:arex 김포공항>홍대입구 15 4 | w5',
  /* Gyeonggi & Incheon */
  'gg-hwaseong': { limo: '₩15000 | w5 | B:air:4400 인천공항1터미널>수원역 85 6 | w3 | B:city:11 수원역>팔달문 15 7 | w10', arex: `₩4950 | ${AX('서울역')} | w5 | S:1 서울역>수원 60 19 | w3 | B:city:11 수원역>팔달문 15 7 | w10` },
  'gg-icheon': { limo: '₩17000 | w5 | B:air:이천 인천공항1터미널>이천종합터미널 110 2 | w3 | B:city:114 이천종합터미널>사기막골도예촌 20 10 | w5' },
  'gg-folkvillage': { limo: '₩15000 | w5 | B:air:4400 인천공항1터미널>수원역 85 6 | w5 | B:city:10-5 수원역>한국민속촌 35 15 | w3', arex: `₩6350 | ${AX('서울역')} | w5 | S:1 서울역>수원 60 19 | w5 | B:city:10-5 수원역>한국민속촌 35 15 | w3` },
  'gg-gapyeong': { arex: `₩14450 | ${AX('서울역')} | w5 | S:1 서울역>청량리 17 9 | w10 | T:itx 청량리>가평 45 | w15` },
  'gg-paju': { bus: '₩3000 | w7 | S:arex 김포공항>홍대입구 15 4 | w5 | S:2 홍대입구>합정 2 1 | w5 | B:red:2200 합정역>헤이리마을 50 15 | w5' },
  'ic-islands': { bus: '₩2650 | w5 | B:city:222 인천공항1터미널>잠진도 30 10 | w3 | B:village:무의1 잠진도>실미유원지 15 6 | w10' },
  'ic-chinatown': { subway: `₩3550 | ${AX('계양')} | w5 | S:i1 계양>부평 17 10 | w5 | S:1 부평>인천 22 9 | w7` },
  'ic-ganghwa': { bus: `₩5150 | ${AX('김포공항')} | w5 | S:gimpo 김포공항>구래 25 9 | w3 | B:city:3000 구래역>강화터미널 30 10 | w3 | B:city:30 강화터미널>강화고인돌유적 20 9 | w5` },
  'ic-songdo': { bus: '₩4000 | w5 | B:air:6707A 인천공항1터미널>송도 센트럴파크 45 4 | w5', subway: `₩3350 | ${AX('계양')} | w5 | S:i1 계양>센트럴파크 55 27 | w5` },
  /* far regions straight from Incheon */
  'jl-jeonju': {
    arex: `₩39350 | ${AX('서울역')} | w5 | S:1 서울역>용산 5 2 | w10 | T:ktx 용산>전주 100 | w5 | B:city:119 전주역>전동성당·한옥마을 25 12 | w5`,
    limo: '₩36000 | w5 | B:air:전주 인천공항1터미널>전주고속버스터미널 200 1 | w3 | B:city:119 전주고속버스터미널>전동성당·한옥마을 20 9 | w5',
  },
  'gw-chuncheon': {
    arex: `₩14450 | ${AX('서울역')} | w5 | S:1 서울역>청량리 17 9 | w10 | T:itx 청량리>춘천 70 | w20`,
    limo: '₩24000 | w5 | B:air:춘천 인천공항1터미널>춘천시외버스터미널 150 2 | w25',
  },
  /* Chungcheong from Cheongju Airport */
  'cc-daejeon': '₩10950 | w5 | B:red:747 청주공항>오송역 35 8 | w10 | T:ktx 오송>대전 20 | w5 | S:dj1 대전역>중앙로 2 1 | w5',
  'cc-daejeon@rail': '₩1500 | w5 | S:dj1 대전역>중앙로 2 1 | w5',
  'cc-daejeon@bus': '₩1500 | w5 | B:city:102 대전복합터미널>중앙로역 25 12 | w5',
  'cc-baekje': '₩10600 | w5 | B:red:747 청주공항>오송역 35 8 | w5 | B:inter:공주 오송역>공주종합버스터미널 40 1 | w20',
  'cc-baekje@rail': '₩5800 | w5 | B:inter:공주 오송역>공주종합버스터미널 40 1 | w20',
  'cc-baekje@bus': '₩8500 | w3 | B:inter:공주 청주시외버스터미널>공주종합버스터미널 70 1 | w20',
  'cc-danyang': '₩16600 | w5 | B:red:747 청주공항>청주시외버스터미널 40 15 | w3 | B:inter:단양 청주시외버스터미널>단양시외버스터미널 110 1 | w15',
  'cc-danyang@rail': '₩1500 | w5 | B:rural:농어촌 단양역>단양시외버스터미널 10 4 | w15',
  'cc-cheongju': '₩3000 | w5 | B:red:747 청주공항>청주시외버스터미널 40 15 | w3 | B:city:311 청주시외버스터미널>청남대 60 25 | w5',
  'cc-cheongju@rail': '₩3000 | w5 | B:red:747 오송역>청주시외버스터미널 25 8 | w3 | B:city:311 청주시외버스터미널>청남대 60 25 | w5',
  'cc-cheongju@bus': '₩1500 | w3 | B:city:311 청주시외버스터미널>청남대 60 25 | w5',
  'cc-boryeong': '₩19000 | w5 | B:red:747 청주공항>청주시외버스터미널 40 15 | w3 | B:inter:보령 청주시외버스터미널>보령종합터미널 140 1 | w3 | B:city:100 보령종합터미널>대천해수욕장 20 10 | w5',
  'cc-boryeong@rail': '₩1500 | w5 | B:city:100 대천역>대천해수욕장 20 10 | w5',
  /* Gangwon from Yangyang Airport */
  'gw-gangneung': '₩6000 | w3 | B:inter:강릉 양양국제공항>강릉시외버스터미널 40 1 | w3 | B:city:202 강릉시외버스터미널>오죽헌 20 10 | w3',
  'gw-gangneung@rail': '₩1500 | w3 | B:city:202 강릉역>오죽헌 20 10 | w3',
  'gw-gangneung@bus': '₩1500 | w3 | B:city:202 강릉시외버스터미널>오죽헌 20 10 | w3',
  'gw-seorak': '₩5500 | w3 | B:inter:속초 양양국제공항>속초시외버스터미널 35 1 | w5 | B:city:7 속초시외버스터미널>설악산 소공원 35 20 | w10',
  'gw-seorak@rail': '₩10500 | w3 | B:city:202 강릉역>강릉시외버스터미널 15 7 | w3 | B:inter:속초 강릉시외버스터미널>속초시외버스터미널 60 1 | w5 | B:city:7 속초시외버스터미널>설악산 소공원 35 20 | w10',
  'gw-seorak@bus': '₩1500 | w5 | B:city:7 속초시외버스터미널>설악산 소공원 35 20 | w10',
  'gw-sokcho': '₩4000 | w3 | B:inter:속초 양양국제공항>속초시외버스터미널 35 1 | w12',
  'gw-sokcho@rail': '₩9000 | w3 | B:city:202 강릉역>강릉시외버스터미널 15 7 | w3 | B:inter:속초 강릉시외버스터미널>속초시외버스터미널 60 1 | w12',
  'gw-sokcho@bus': 'w12',
  'gw-surf': '₩3000 | w3 | B:rural:9 양양국제공항>양양종합여객터미널 15 6 | w3 | B:rural:9-1 양양종합여객터미널>죽도해변 25 12 | w5',
  'gw-surf@rail': '₩8600 | w3 | B:city:202 강릉역>강릉시외버스터미널 15 7 | w3 | B:inter:양양 강릉시외버스터미널>양양종합여객터미널 50 1 | w3 | B:rural:9-1 양양종합여객터미널>죽도해변 25 12 | w5',
  'gw-surf@bus': '₩7100 | w3 | B:inter:양양 강릉시외버스터미널>양양종합여객터미널 50 1 | w3 | B:rural:9-1 양양종합여객터미널>죽도해변 25 12 | w5',
  /* Jeolla (from the KTX station / Gwangju terminal) */
  'jl-boseong@rail': '₩10800 | w5 | S:gw1 광주송정역>농성 12 7 | w10 | B:inter:보성 광주종합버스터미널>보성버스터미널 80 1 | w3 | B:rural:농어촌 보성버스터미널>대한다원 15 5 | w5',
  'jl-boseong@bus': '₩9300 | w3 | B:inter:보성 광주종합버스터미널>보성버스터미널 80 1 | w3 | B:rural:농어촌 보성버스터미널>대한다원 15 5 | w5',
  'jl-jirisan@rail': '₩6200 | w5 | B:city:남원 남원역>남원공용버스터미널 15 6 | w3 | B:inter:구례 남원공용버스터미널>구례공영버스터미널 40 1 | w3 | B:rural:농어촌 구례공영버스터미널>화엄사 15 6 | w10',
  'jl-jirisan@bus': '₩9500 | w3 | B:inter:구례 광주종합버스터미널>구례공영버스터미널 80 1 | w3 | B:rural:농어촌 구례공영버스터미널>화엄사 15 6 | w10',
  'jl-gwangju@rail': '₩1400 | w5 | S:gw1 광주송정역>운천 15 9 | w10',
  'jl-gwangju@bus': '₩1400 | w10 | S:gw1 농성>운천 4 2 | w10',
  'jl-yeosu': '₩2500 | w3 | B:air:공항버스 여수공항>여수엑스포역 40 8 | w20',
  'jl-yeosu@rail': 'w20',
  /* Gyeongsang */
  'gs-daegu': '₩1500 | w3 | B:city:급행1 대구국제공항>아양교역 8 3 | w3 | S:d1 아양교>명덕 15 8 | w5 | S:d3 명덕>서문시장 5 3 | w3',
  'gs-daegu@rail': '₩1500 | w5 | S:d1 동대구>명덕 11 6 | w5 | S:d3 명덕>서문시장 5 3 | w3',
  'gs-daegu@bus': '₩1500 | w8 | S:d1 동대구>명덕 11 6 | w5 | S:d3 명덕>서문시장 5 3 | w3',
  'gs-andong': '₩11000 | w3 | B:city:급행1 대구국제공항>동대구역 15 6 | w5 | B:inter:안동 동대구복합환승센터>안동터미널 80 1 | w3 | B:city:246 안동터미널>하회마을 45 20 | w5',
  'gs-andong@rail': '₩1500 | w3 | B:city:246 안동역>하회마을 50 22 | w5',
  'gs-haeinsa': '₩9300 | w3 | B:city:급행1 대구국제공항>아양교역 8 3 | w3 | S:d1 아양교>성당못 27 15 | w5 | B:inter:해인사 서부정류장>해인사 80 1 | w10',
  'gs-haeinsa@rail': '₩9300 | w5 | S:d1 동대구>성당못 23 12 | w5 | B:inter:해인사 서부정류장>해인사 80 1 | w10',
  'gs-haeinsa@bus': '₩9300 | w8 | S:d1 동대구>성당못 23 12 | w5 | B:inter:해인사 서부정류장>해인사 80 1 | w10',
  'busan-food': '₩1850 | w5 | S:bgl 공항>사상 10 3 | w5 | S:b2 사상>서면 17 8 | w5 | S:b1 서면>자갈치 16 9 | w5',
  'gs-tongyeong': '₩12500 | w5 | S:bgl 공항>사상 10 3 | w5 | B:inter:통영 서부산터미널>통영종합버스터미널 100 1 | w3 | B:city:200 통영종합버스터미널>중앙시장 20 10 | w5',
  'gs-tongyeong@rail': '₩12500 | w5 | S:b1 부산역>서면 12 6 | w5 | S:b2 서면>사상 17 8 | w5 | B:inter:통영 서부산터미널>통영종합버스터미널 100 1 | w3 | B:city:200 통영종합버스터미널>중앙시장 20 10 | w5',
  'gs-tongyeong@bus': '₩11000 | w3 | B:inter:통영 서부산터미널>통영종합버스터미널 100 1 | w3 | B:city:200 통영종합버스터미널>중앙시장 20 10 | w5',
  'gs-coast': '₩1850 | w5 | S:bgl 공항>사상 10 3 | w5 | S:b2 사상>경성대·부경대 33 15 | w3 | B:city:27 경성대·부경대역>이기대 15 7 | w5',
  'gs-coast@rail': '₩1650 | w5 | S:b1 부산역>서면 12 6 | w5 | S:b2 서면>경성대·부경대 14 7 | w3 | B:city:27 경성대·부경대역>이기대 15 7 | w5',
  'gs-coast@bus': '₩1650 | w5 | S:b2 사상>경성대·부경대 33 15 | w3 | B:city:27 경성대·부경대역>이기대 15 7 | w5',
  'gyeongju-heritage': `₩55250 | ${AX('서울역')} | w10 | T:ktx 서울>신경주 130 | w5 | B:city:70 신경주역>대릉원 25 9 | w5`,
  /* Jeju */
  'jj-geomun': '₩3000 | w3 | B:red:101 제주국제공항>함덕 35 6 | w3 | B:green:704-2 함덕>거문오름 20 8 | w10',
  'jj-seogwipo': '₩5500 | w3 | B:air:600 제주국제공항>서귀포 중앙로터리 80 10 | w5',
  'jj-haenyeo': '₩3000 | w3 | B:red:101 제주국제공항>세화 55 9 | w15',
  'jj-43': '₩1200 | w3 | B:blue:315 제주국제공항>제주버스터미널 10 3 | w3 | B:green:43-1 제주버스터미널>4·3평화공원 30 15 | w3',
  'jj-west': '₩1200 | w3 | B:blue:202 제주국제공항>협재해수욕장 70 40 | w3',
  'jeju-adventure': '₩1200 | w3 | B:blue:202 제주국제공항>애월 35 18 | w5',
};

const CACHE = new Map<string, TransitPath | null>();
function read(key: string, option?: string): TransitPath | undefined {
  const d = DATA[key];
  const s = typeof d === 'string' ? (option === undefined || option === '*' ? d : undefined) : d?.[option ?? ''];
  if (!s) return undefined;
  const k = `${key}:${option ?? ''}`;
  if (!CACHE.has(k)) CACHE.set(k, parsePath(s));
  return CACHE.get(k) ?? undefined;
}

/**
 * Directions for a mission's arrival option (option id) – or, with option "*", the way the
 * mission suggests. Undefined when none are written.
 */
export function transitFor(mission: string, option = '*'): TransitPath | undefined {
  return read(mission, option);
}
/** local ride from an entry route's train station ("rail") or bus terminal ("bus") */
export function localTransit(mission: string, at: 'rail' | 'bus'): TransitPath | undefined {
  return read(`${mission}@${at}`);
}
/** the long-distance part of an entry route as a path (AREX to the train, the train, the airport bus …) */
export const ICN_TO = {
  seoul: () => parsePath(AX('서울역')),
  yongsan: () => parsePath(`${AX('서울역')} | w5 | S:1 서울역>용산 5 2`),
  cheongnyangni: () => parsePath(`${AX('서울역')} | w5 | S:1 서울역>청량리 17 9`),
  gimpo: () => parsePath(AX('김포공항')),
};
/** one ride (train / flight / bus) of an entry route; a bus is named by where it goes ("to Daejeon") */
export function ride(kind: 'train' | 'flight' | 'bus', line: string, from: L & { ko: string }, to: L & { ko: string }, min: number, fare: number, dest?: L & { ko: string }): TransitPath {
  const info = kind === 'bus' ? BUSES.air : TRAINS[line] ?? TRAINS.ktx;
  const leg: TransitLeg = {
    mode: kind,
    line: kind === 'bus' ? { en: `to ${(dest ?? to).en}`, ko: `${(dest ?? to).ko}행` } : { en: info.en, ko: info.ko },
    ...(kind === 'bus' ? { kind: { en: info.en, ko: info.ko } } : {}),
    color: info.color, from, to, min,
  };
  return { legs: [leg], min, fare };
}
/** time spent in a station or airport (ticket, check-in) shown between rides */
export function waitPath(min: number, label: L): TransitPath {
  return { legs: [{ mode: 'wait', line: label, min }], min, fare: 0 };
}
export const TRAIN_IDS: Record<string, string> = { KTX: 'ktx', 'KTX-Eum': 'ktx-eum', 'ITX-Saemaeul': 'itx-s', 'ITX-Cheongchun': 'itx' };

/** every mission key that has directions (for the validator) */
export function transitKeys(): string[] {
  return Object.keys(DATA);
}
/** stop names without English (for the validator) – parses every path first */
export function stopsMissing(): string[] {
  for (const [k, d] of Object.entries(DATA)) {
    if (typeof d === 'string') parsePath(d);
    else for (const s of Object.values(d)) parsePath(s);
    void k;
  }
  return [...MISSING];
}

export interface Directions {
  from: L;
  to: L;
  /** the ways with directions, the suggested one first */
  ways: { label: L; path: TransitPath; best: boolean }[];
}
/** where a path ends (the last stop ridden to) */
function lastStop(p: TransitPath): L | undefined {
  return [...p.legs].reverse().find((l) => l.to)?.to;
}
/**
 * Public-transport directions from where the mission lands to its first place: the chosen entry
 * route's whole way, else the arrival options that have directions, else the course's own path.
 */
export function arrivalDirections(c: Course, routeId?: string): Directions | undefined {
  const route = c.routes?.find((r) => r.id === routeId) ?? c.routes?.[0];
  const sim = c.scenes[0]?.steps.find((s): s is SimStep => s.type === 'sim' && s.sim === 'arrival');
  const plan = sim?.config?.arrival;
  if (route?.transit) {
    const to = route.arrival?.to ?? lastStop(route.transit);
    return to ? { from: route.via.name, to, ways: [{ label: route.label, path: route.transit, best: true }] } : undefined;
  }
  const ways = (plan?.options ?? []).filter((o) => o.transit && !o.bad).map((o) => ({ label: o.label, path: o.transit!, best: !!o.best }));
  if (plan && ways.length) return { from: plan.from, to: plan.to, ways: ways.sort((a, b) => Number(b.best) - Number(a.best)) };
  const own = c.transit;
  const to = own && lastStop(own);
  return own && to ? { from: c.entry.name, to, ways: [{ label: c.entry.name, path: own, best: true }] } : undefined;
}

/** A stop on the route map. */
export interface MapStop {
  lng: number;
  lat: number;
  name: L;
  /** start of the trip, a transfer, or the last stop */
  role: 'start' | 'transfer' | 'end';
  color: string;
}
/** A drawn piece of the route map: a ride in its line colour, or a walk between two stops. */
export interface MapSegment {
  a: [number, number];
  b: [number, number];
  color: string;
  mode: TransitLeg['mode'];
  /** walking between stops that are apart */
  walk?: boolean;
}
/**
 * The route of a path on a map: the stops (start, transfers, end) and one segment per ride, with
 * walks drawn where you change between stops that are apart. Null when fewer than two rides'
 * stops have a known position (the map is then not shown).
 */
export function transitMap(p: TransitPath): { stops: MapStop[]; segments: MapSegment[] } | null {
  const rides = p.legs.filter((l) => l.mode !== 'walk' && l.mode !== 'wait');
  const at = (l: TransitLeg, end: 'from' | 'to') => (end === 'from' ? l.fromAt ?? stopCoord(l.from?.ko) : l.toAt ?? stopCoord(l.to?.ko));
  const stops: MapStop[] = [];
  const segments: MapSegment[] = [];
  const same = (a?: [number, number], b?: [number, number]) => !!a && !!b && Math.abs(a[0] - b[0]) < 0.002 && Math.abs(a[1] - b[1]) < 0.002;
  let prev: [number, number] | undefined;
  rides.forEach((l, i) => {
    const a = at(l, 'from');
    const b = at(l, 'to');
    const color = l.color ?? '#14213D';
    if (a) {
      if (prev && !same(prev, a)) segments.push({ a: prev, b: a, color: '#8A8F9C', mode: 'walk', walk: true });
      if (!prev || !same(prev, a)) stops.push({ lng: a[0], lat: a[1], name: l.from ?? { en: '' }, role: i === 0 ? 'start' : 'transfer', color });
      else if (stops.length) stops[stops.length - 1] = { ...stops[stops.length - 1], role: stops.length === 1 ? 'start' : 'transfer', color };
    }
    if (a && b) segments.push({ a, b, color, mode: l.mode });
    if (b) {
      stops.push({ lng: b[0], lat: b[1], name: l.to ?? { en: '' }, role: i === rides.length - 1 ? 'end' : 'transfer', color });
      prev = b;
    } else prev = undefined;
  });
  if (stops.length) stops[0] = { ...stops[0], role: 'start' };
  if (stops.length > 1) stops[stops.length - 1] = { ...stops[stops.length - 1], role: 'end' };
  return segments.filter((x) => !x.walk).length && stops.length >= 2 ? { stops, segments } : null;
}

/** every stop name used by the written paths without a map position (for the validator) */
export function stopsWithoutPosition(): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    for (const l of parsePath(s).legs) for (const n of [l.from?.ko, l.to?.ko]) if (n && !COORDS[n]) out.add(n);
  };
  for (const d of Object.values(DATA)) typeof d === 'string' ? add(d) : Object.values(d).forEach(add);
  return [...out];
}

/* ───────────── lodging → next place ───────────── */

/** The way back: rides in reverse order (a ticket or check-in wait stays before its ride), stops swapped. */
export function reversePath(p: TransitPath): TransitPath {
  const units: TransitLeg[][] = [];
  let wait: TransitLeg[] = [];
  for (const l of p.legs) {
    if (l.mode === 'wait') wait.push(l);
    else if (l.mode === 'walk') units.push([...wait, l]), (wait = []);
    else units.push([...wait, l]), (wait = []);
  }
  if (wait.length) units.push(wait);
  const flip = (l: TransitLeg): TransitLeg => {
    if (l.mode === 'walk' || l.mode === 'wait') return l;
    const { from, to, fromAt, toAt, ...rest } = l;
    const out: TransitLeg = { ...rest, ...(to ? { from: to } : {}), ...(from ? { to: from } : {}), ...(toAt ? { fromAt: toAt } : {}), ...(fromAt ? { toAt: fromAt } : {}) };
    // buses named after where they go ("대전행", intercity "공주") now go the other way
    if (l.mode === 'bus' && from && (l.line?.ko.endsWith('행') || l.kind?.ko === BUSES.inter.ko)) out.line = { en: `to ${from.en.replace(/ (Station|Intercity Bus Terminal|Bus Terminal)$/, '')}`, ko: `${from.ko.replace(/(역|시외버스터미널|종합버스터미널|공용버스터미널|버스터미널)$/, '')}행` };
    return out;
  };
  const legs = units.reverse().flatMap((u) => u.map(flip));
  return { legs, min: p.min, fare: p.fare, ...(p.rough ? { rough: true } : {}) };
}

/** A move from the lodging to the next place, with the stop the lodging is near. */
export interface StayMove {
  /** the lodging (its scene's location, e.g. "게스트하우스") */
  stay: L;
  /** the station or stop the lodging is near */
  near?: L;
  to: L;
  ways: { label: L; path: TransitPath; best: boolean }[];
}

const rideLegs = (p: TransitPath) => p.legs.filter((l) => l.mode !== 'walk' && l.mode !== 'wait');
const isStay = (s: Course['scenes'][number]) => !!s.est?.items.some((x) => x.cat === 'stay');
const isNearby = (s: Course['scenes'][number]) => s.bg === 'pharmacy' || s.location.ko === '근처 약국';

/**
 * Public-transport moves from each night's lodging to the next place you go (keyed by that
 * scene's id). Written paths come first; otherwise the way back to the airport on the last day is
 * the way in, reversed, from the stop next to the first place (where the lodging is assumed).
 */
export function stayMoves(c: Course, routeId?: string): Record<string, StayMove> {
  const out: Record<string, StayMove> = {};
  const sc = c.scenes;
  const firstStay = sc.findIndex(isStay);
  sc.forEach((s, i) => {
    if (!isStay(s)) return;
    const j = sc.findIndex((n, k) => k > i && !isNearby(n));
    if (j < 0) return;
    const next = sc[j];
    const own = DATA[`${next.id}@stay`];
    if (typeof own === 'string') {
      const path = parsePath(own);
      const near = rideLegs(path)[0]?.from;
      out[next.id] = { stay: s.location, ...(near ? { near } : {}), to: next.location, ways: [{ label: next.location, path, best: true }] };
      return;
    }
    // back to the airport (or port) you came in by, on the last day, from the first night's lodging
    if (i !== firstStay || j !== sc.length - 1) return;
    const route = c.routes?.find((r) => r.id === routeId) ?? c.routes?.[0];
    const via = route?.via ?? c.entry;
    if (c.exit.code !== via.code) return;
    const d = arrivalDirections(c, routeId);
    if (!d) return;
    const ways = d.ways.flatMap((w) => {
      const legs = w.path.legs.slice();
      const lastWalk = legs[legs.length - 1]?.mode === 'walk' ? legs.pop()! : undefined;
      const body = { ...w.path, legs, min: w.path.min - (lastWalk?.min ?? 0) };
      if (!rideLegs(body).length) return [];
      const back = reversePath(body);
      const walk = Math.max(5, lastWalk?.min ?? 0);
      return [{ label: w.label, best: w.best, path: { ...back, legs: [{ mode: 'walk' as const, min: walk }, ...back.legs], min: back.min + walk } }];
    });
    const near = ways[0] && rideLegs(ways[0].path)[0]?.from;
    if (ways.length) out[next.id] = { stay: s.location, ...(near ? { near } : {}), to: next.location, ways };
  });
  return out;
}

/**
 * The course with the lodging → next place moves timed by their suggested way: a scene whose
 * schedule has a single move gets that way's time and fare.
 */
export function withStayMoves(c: Course, routeId?: string): Course {
  const moves = stayMoves(c, routeId);
  if (!Object.keys(moves).length) return c;
  return {
    ...c,
    scenes: c.scenes.map((s) => {
      const m = moves[s.id];
      const best = m?.ways.find((w) => w.best) ?? m?.ways[0];
      const items = s.est?.items ?? [];
      if (!best || items.filter((x) => x.cat === 'move').length !== 1) return s;
      return { ...s, est: { ...s.est!, items: items.map((x) => (x.cat === 'move' ? { ...x, min: best.path.min, cost: best.path.fare, perPerson: true } : x)) } };
    }),
  };
}
