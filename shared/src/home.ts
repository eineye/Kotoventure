/**
 * Sentences that depend on where the player comes from (their profile country): the flight to Korea
 * and whether their plugs fit Korean sockets. Flight times are typical nonstop times to Incheon.
 */
import type { L } from './types';

type City = [en: string, ko: string, ja: string, zh: string, es: string, vi: string, th: string];
/** country → main departure city and typical flight hours to Incheon (nonstop where one exists) */
const ORIGIN: Record<string, { city: City; h: number }> = {
  JP: { city: ['Tokyo', '도쿄', '東京', '东京', 'Tokio', 'Tokyo', 'โตเกียว'], h: 2.5 },
  CN: { city: ['Shanghai', '상하이', '上海', '上海', 'Shanghái', 'Thượng Hải', 'เซี่ยงไฮ้'], h: 2 },
  TW: { city: ['Taipei', '타이베이', '台北', '台北', 'Taipéi', 'Đài Bắc', 'ไทเป'], h: 2.5 },
  HK: { city: ['Hong Kong', '홍콩', '香港', '香港', 'Hong Kong', 'Hồng Kông', 'ฮ่องกง'], h: 3.5 },
  MO: { city: ['Macao', '마카오', 'マカオ', '澳门', 'Macao', 'Ma Cao', 'มาเก๊า'], h: 3.5 },
  MN: { city: ['Ulaanbaatar', '울란바토르', 'ウランバートル', '乌兰巴托', 'Ulán Bator', 'Ulaanbaatar', 'อูลานบาตอร์'], h: 3.5 },
  VN: { city: ['Hanoi', '하노이', 'ハノイ', '河内', 'Hanói', 'Hà Nội', 'ฮานอย'], h: 4.5 },
  PH: { city: ['Manila', '마닐라', 'マニラ', '马尼拉', 'Manila', 'Manila', 'มะนิลา'], h: 4 },
  TH: { city: ['Bangkok', '방콕', 'バンコク', '曼谷', 'Bangkok', 'Bangkok', 'กรุงเทพฯ'], h: 5.5 },
  KH: { city: ['Phnom Penh', '프놈펜', 'プノンペン', '金边', 'Nom Pen', 'Phnôm Pênh', 'พนมเปญ'], h: 5.5 },
  LA: { city: ['Vientiane', '비엔티안', 'ビエンチャン', '万象', 'Vientián', 'Viêng Chăn', 'เวียงจันทน์'], h: 5 },
  MM: { city: ['Yangon', '양곤', 'ヤンゴン', '仰光', 'Rangún', 'Yangon', 'ย่างกุ้ง'], h: 6 },
  SG: { city: ['Singapore', '싱가포르', 'シンガポール', '新加坡', 'Singapur', 'Singapore', 'สิงคโปร์'], h: 6.5 },
  MY: { city: ['Kuala Lumpur', '쿠알라룸푸르', 'クアラルンプール', '吉隆坡', 'Kuala Lumpur', 'Kuala Lumpur', 'กัวลาลัมเปอร์'], h: 6.5 },
  ID: { city: ['Jakarta', '자카르타', 'ジャカルタ', '雅加达', 'Yakarta', 'Jakarta', 'จาการ์ตา'], h: 7 },
  IN: { city: ['Delhi', '델리', 'デリー', '德里', 'Delhi', 'Delhi', 'เดลี'], h: 8 },
  KZ: { city: ['Almaty', '알마티', 'アルマトイ', '阿拉木图', 'Almaty', 'Almaty', 'อัลมาตี'], h: 6.5 },
  UZ: { city: ['Tashkent', '타슈켄트', 'タシケント', '塔什干', 'Taskent', 'Tashkent', 'ทาชเคนต์'], h: 7 },
  AE: { city: ['Dubai', '두바이', 'ドバイ', '迪拜', 'Dubái', 'Dubai', 'ดูไบ'], h: 9 },
  RU: { city: ['Moscow', '모스크바', 'モスクワ', '莫斯科', 'Moscú', 'Moskva', 'มอสโก'], h: 9 },
  AU: { city: ['Sydney', '시드니', 'シドニー', '悉尼', 'Sídney', 'Sydney', 'ซิดนีย์'], h: 10 },
  NZ: { city: ['Auckland', '오클랜드', 'オークランド', '奥克兰', 'Auckland', 'Auckland', 'โอ๊กแลนด์'], h: 12 },
  US: { city: ['Los Angeles', '로스앤젤레스', 'ロサンゼルス', '洛杉矶', 'Los Ángeles', 'Los Angeles', 'ลอสแอนเจลิส'], h: 13 },
  CA: { city: ['Vancouver', '밴쿠버', 'バンクーバー', '温哥华', 'Vancouver', 'Vancouver', 'แวนคูเวอร์'], h: 11 },
  MX: { city: ['Mexico City', '멕시코시티', 'メキシコシティ', '墨西哥城', 'Ciudad de México', 'Thành phố Mexico', 'เม็กซิโกซิตี'], h: 14 },
  GB: { city: ['London', '런던', 'ロンドン', '伦敦', 'Londres', 'London', 'ลอนดอน'], h: 14 },
  FR: { city: ['Paris', '파리', 'パリ', '巴黎', 'París', 'Paris', 'ปารีส'], h: 13.5 },
  DE: { city: ['Frankfurt', '프랑크푸르트', 'フランクフルト', '法兰克福', 'Fráncfort', 'Frankfurt', 'แฟรงก์เฟิร์ต'], h: 12 },
  ES: { city: ['Madrid', '마드리드', 'マドリード', '马德里', 'Madrid', 'Madrid', 'มาดริด'], h: 14 },
  IT: { city: ['Rome', '로마', 'ローマ', '罗马', 'Roma', 'Roma', 'โรม'], h: 13 },
  NL: { city: ['Amsterdam', '암스테르담', 'アムステルダム', '阿姆斯特丹', 'Ámsterdam', 'Amsterdam', 'อัมสเตอร์ดัม'], h: 12 },
  TR: { city: ['Istanbul', '이스탄불', 'イスタンブール', '伊斯坦布尔', 'Estambul', 'Istanbul', 'อิสตันบูล'], h: 11 },
};

/** Korean sockets: Type C/F, 220 V. Countries whose plugs fit without an adapter. */
const PLUG_FITS = new Set(['DE', 'FR', 'ES', 'IT', 'NL', 'BE', 'AT', 'PT', 'GR', 'PL', 'CZ', 'SK', 'HU', 'RO', 'BG', 'HR', 'SI', 'SE', 'NO', 'FI', 'DK', 'IS', 'LU', 'EE', 'LV', 'LT', 'RU', 'UA', 'BY', 'TR', 'KZ', 'UZ', 'MN', 'ID', 'VN', 'KR', 'CL', 'UY', 'EG', 'MA']);
/** countries with 100–127 V mains: check that the charger takes 220 V */
const LOW_VOLT = new Set(['US', 'CA', 'MX', 'JP', 'TW', 'PH', 'BR', 'CO', 'PE', 'EC', 'VE', 'CU', 'DO', 'PR', 'GT', 'HN', 'NI', 'CR', 'PA', 'SV']);

const hours = (h: number) => ({
  en: `${h % 1 ? h : String(h)}-hour`,
  ko: `${h % 1 ? `${Math.floor(h)}시간 반` : `${h}시간`}`,
  ja: `${h % 1 ? `${Math.floor(h)}時間半` : `${h}時間`}`,
  zh: `${h % 1 ? `${Math.floor(h)}个半小时` : `${h}个小时`}`,
  es: `${h % 1 ? String(h).replace('.', ',') : h} horas`,
  vi: `${h % 1 ? String(h).replace('.', ',') : h} giờ`,
  th: `${h % 1 ? `${Math.floor(h)} ชั่วโมงครึ่ง` : `${h} ชั่วโมง`}`,
});

/** "After a 2.5-hour flight from Tokyo you land at Incheon …" for the player's country. */
export function flightText(country: string | undefined): L {
  const o = country ? ORIGIN[country] : undefined;
  if (!o)
    return {
      en: 'After a long flight you land at Incheon International Airport. Signs are in Korean, English, Chinese and Japanese.',
      ko: '긴 비행 끝에 인천국제공항에 도착했어요. 안내판은 한국어·영어·중국어·일본어로 되어 있어요.',
      ja: '長いフライトを終えて仁川国際空港に到着しました。案内表示は韓国語・英語・中国語・日本語です。',
      zh: '经过长途飞行，你抵达了仁川国际机场。指示牌有韩语、英语、中文和日语。',
      es: 'Tras un largo vuelo aterrizas en el Aeropuerto Internacional de Incheon. Los carteles están en coreano, inglés, chino y japonés.',
      vi: 'Sau một chuyến bay dài, bạn hạ cánh xuống Sân bay Quốc tế Incheon. Biển chỉ dẫn có tiếng Hàn, tiếng Anh, tiếng Trung và tiếng Nhật.',
      th: 'หลังเที่ยวบินอันยาวนาน คุณก็มาถึงท่าอากาศยานนานาชาติอินชอน ป้ายบอกทางมีภาษาเกาหลี อังกฤษ จีน และญี่ปุ่น',
    };
  const h = hours(o.h);
  const night = o.h >= 8;
  const [en, ko, ja, zh, es, vi, th] = o.city;
  return {
    en: `After a ${h.en} ${night ? 'overnight ' : ''}flight from ${en} you land at Incheon International Airport. Signs are in Korean, English, Chinese and Japanese.`,
    ko: `${ko}에서 ${h.ko} ${night ? '야간 ' : ''}비행 끝에 인천국제공항에 도착했어요. 안내판은 한국어·영어·중국어·일본어로 되어 있어요.`,
    ja: `${ja}から${h.ja}の${night ? '夜行' : ''}フライトを終えて仁川国際空港に到着しました。案内表示は韓国語・英語・中国語・日本語です。`,
    zh: `从${zh}出发，经过${h.zh}的${night ? '夜间' : ''}飞行，你抵达了仁川国际机场。指示牌有韩语、英语、中文和日语。`,
    es: `Tras un vuelo ${night ? 'nocturno ' : ''}de ${h.es} desde ${es} aterrizas en el Aeropuerto Internacional de Incheon. Los carteles están en coreano, inglés, chino y japonés.`,
    vi: `Sau chuyến bay ${night ? 'đêm ' : ''}${h.vi} từ ${vi}, bạn hạ cánh xuống Sân bay Quốc tế Incheon. Biển chỉ dẫn có tiếng Hàn, tiếng Anh, tiếng Trung và tiếng Nhật.`,
    th: `หลังบิน${night ? 'กลางคืน' : ''}จาก${th} ${h.th} คุณก็มาถึงท่าอากาศยานนานาชาติอินชอน ป้ายบอกทางมีภาษาเกาหลี อังกฤษ จีน และญี่ปุ่น`,
  };
}

/** Whether the player's plug fits Korean sockets (and the voltage note). */
export function plugText(country: string | undefined): L {
  if (country && PLUG_FITS.has(country))
    return {
      en: 'You charge your phone – good news, your plug fits! Korean sockets have the same two round pins (Type C/F, 220 V) as at home.',
      ko: '휴대폰을 충전해요 – 다행히 플러그가 맞아요! 한국 콘센트는 고국과 같은 둥근 2핀(C/F 타입, 220V)이에요.',
      ja: 'スマホを充電します――よかった、プラグがそのまま使えます！韓国のコンセントは母国と同じ丸ピン2本（C/Fタイプ、220V）です。',
      zh: '你给手机充电——好消息，插头能用！韩国插座和你家乡一样是两个圆孔（C/F型，220V）。',
      es: 'Cargas el móvil y, buenas noticias, ¡tu enchufe encaja! Los enchufes coreanos tienen las mismas dos clavijas redondas (tipo C/F, 220 V) que en casa.',
      vi: 'Bạn sạc điện thoại – tin vui, phích cắm vừa luôn! Ổ cắm ở Hàn Quốc có hai chân tròn (loại C/F, 220 V) giống ở nhà.',
      th: 'คุณชาร์จโทรศัพท์ – ข่าวดี ปลั๊กเสียบได้เลย! เต้ารับในเกาหลีเป็นขากลมสองขา (แบบ C/F, 220 V) เหมือนที่บ้าน',
    };
  if (!country || country === 'OT')
    return {
      en: 'You charge your phone. Korean sockets are 220 V with two round pins (Type C/F) – if your plug is different, the front desk lends adapters.',
      ko: '휴대폰을 충전해요. 한국 콘센트는 220V 둥근 2핀(C/F 타입)이에요 – 플러그 모양이 다르면 프런트에서 어댑터를 빌려줘요.',
      ja: 'スマホを充電します。韓国のコンセントは220Vの丸ピン2本（C/Fタイプ）です――プラグの形が違えば、フロントで変換プラグを貸してくれます。',
      zh: '你给手机充电。韩国插座是220V的两个圆孔（C/F型）——如果你的插头不一样，前台可以借转换插头。',
      es: 'Cargas el móvil. Los enchufes coreanos son de 220 V con dos clavijas redondas (tipo C/F); si el tuyo es distinto, en recepción prestan adaptadores.',
      vi: 'Bạn sạc điện thoại. Ổ cắm ở Hàn Quốc là 220 V, hai chân tròn (loại C/F) – nếu phích cắm của bạn khác, lễ tân có cho mượn bộ chuyển đổi.',
      th: 'คุณชาร์จโทรศัพท์ เต้ารับในเกาหลีเป็น 220 V ขากลมสองขา (แบบ C/F) – ถ้าปลั๊กของคุณไม่ตรง ที่แผนกต้อนรับมีอะแดปเตอร์ให้ยืม',
    };
  const low = LOW_VOLT.has(country);
  return {
    en: `You charge your phone – wait, your plug doesn't fit! Korean sockets are 220 V with two round pins (Type C/F). You borrow an adapter from the front desk.${low ? ' Check the charger says 100–240 V – your home mains are lower.' : ''}`,
    ko: `휴대폰을 충전하려는데 – 앗, 플러그가 안 맞아요! 한국 콘센트는 220V 둥근 2핀(C/F 타입)이에요. 프런트에서 어댑터를 빌려요.${low ? ' 고국 전압이 낮으니 충전기에 100–240V 표시가 있는지도 확인하세요.' : ''}`,
    ja: `スマホを充電しようとしたら――あれ、プラグが合いません！韓国のコンセントは220Vの丸ピン2本（C/Fタイプ）です。フロントで変換プラグを借ります。${low ? '母国より電圧が高いので、充電器に100–240Vと書いてあるか確認しましょう。' : ''}`,
    zh: `你想给手机充电——咦，插头插不进去！韩国插座是220V的两个圆孔（C/F型）。你去前台借了转换插头。${low ? '你家乡电压较低，请确认充电器标有100–240V。' : ''}`,
    es: `Vas a cargar el móvil y… ¡tu enchufe no encaja! Los enchufes coreanos son de 220 V con dos clavijas redondas (tipo C/F). Pides un adaptador en recepción.${low ? ' Comprueba que el cargador diga 100–240 V: en tu país la tensión es más baja.' : ''}`,
    vi: `Bạn định sạc điện thoại – ơ, phích cắm không vừa! Ổ cắm ở Hàn Quốc là 220 V, hai chân tròn (loại C/F). Bạn mượn bộ chuyển đổi ở quầy lễ tân.${low ? ' Hãy kiểm tra sạc có ghi 100–240 V – điện ở nước bạn có điện áp thấp hơn.' : ''}`,
    th: `คุณจะชาร์จโทรศัพท์ – อ้าว ปลั๊กเสียบไม่ได้! เต้ารับในเกาหลีเป็น 220 V ขากลมสองขา (แบบ C/F) คุณจึงยืมอะแดปเตอร์จากแผนกต้อนรับ${low ? ' ตรวจดูด้วยว่าที่ชาร์จเขียนว่า 100–240 V เพราะไฟบ้านที่ประเทศคุณแรงดันต่ำกว่า' : ''}`,
  };
}

/** Text of a narration step that depends on the player's country. */
export function homeText(kind: 'flight' | 'plug', country: string | undefined): L {
  return kind === 'flight' ? flightText(country) : plugText(country);
}
