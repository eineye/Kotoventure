import type { AppConfig, Category, PartyType, Product, TopicId, L } from './types';

export const TOPICS: { id: TopicId; name: L; icon: string; color: string }[] = [
  { id: 'transport', name: { en: 'Transport', ko: '교통' }, icon: '🚇', color: '#2D6CDF' },
  { id: 'lodging', name: { en: 'Lodging', ko: '숙박' }, icon: '🏨', color: '#7A4FD6' },
  { id: 'food', name: { en: 'Food', ko: '음식' }, icon: '🍚', color: '#E8772E' },
  { id: 'money', name: { en: 'Money', ko: '돈' }, icon: '💴', color: '#1E9E6A' },
  { id: 'payment', name: { en: 'Payment', ko: '결제' }, icon: '💳', color: '#0E8C8C' },
  { id: 'etiquette', name: { en: 'Etiquette', ko: '생활예절' }, icon: '🙇', color: '#D94A7A' },
  { id: 'law', name: { en: 'Law & Safety', ko: '법규' }, icon: '⚖️', color: '#4A5568' },
  { id: 'weather', name: { en: 'Weather', ko: '날씨' }, icon: '⛅', color: '#1FA2C7' },
  { id: 'medical', name: { en: 'Medical', ko: '의료' }, icon: '🏥', color: '#D63A3A' },
];

export const PARTY_TYPES: { id: PartyType; name: L; desc: L; size: string }[] = [
  { id: 'solo', name: { en: 'Solo', ko: '개인' }, desc: { en: 'Just me and my backpack', ko: '나 혼자 자유여행' }, size: '1' },
  { id: 'couple', name: { en: 'Couple', ko: '커플' }, desc: { en: 'Two of us, romantic mode', ko: '둘만의 여행' }, size: '2' },
  { id: 'friends', name: { en: 'Friends', ko: '2인 이상' }, desc: { en: '2–5 friends, max fun', ko: '친구들과 함께' }, size: '2-5' },
  { id: 'group', name: { en: 'Group / Family', ko: '단체·가족' }, desc: { en: '6+ people, family or tour group', ko: '가족·단체 여행' }, size: '6+' },
];

export const CATEGORIES: Category[] = [
  { id: 'sightseeing', name: { en: 'Sightseeing', ko: '관광' }, icon: '🏯', color: '#2D6CDF', sortOrder: 1, isActive: true },
  { id: 'food', name: { en: 'Food Trip', ko: '식도락' }, icon: '🍜', color: '#E8772E', sortOrder: 2, isActive: true },
  { id: 'culture', name: { en: 'Culture', ko: '문화' }, icon: '🏮', color: '#B83280', sortOrder: 3, isActive: true },
  { id: 'adventure', name: { en: 'Adventure', ko: '모험' }, icon: '🧗', color: '#2F855A', sortOrder: 4, isActive: true },
  { id: 'experience', name: { en: 'Experience', ko: '체험' }, icon: '🎤', color: '#6B46C1', sortOrder: 5, isActive: true },
];

const AREA_LABEL = { seoul: ['Seoul', '서울'], gyeonggi: ['Gyeonggi', '경기'], incheon: ['Incheon', '인천'], chungcheong: ['Chungcheong', '충청'], gangwon: ['Gangwon', '강원'], jeolla: ['Jeolla', '전라'], gyeongsang: ['Gyeongsang', '경상'], jeju: ['Jeju', '제주'] } as const;

export const AREAS: { id: import('./types').Area; name: L; icon: string }[] = [
  { id: 'seoul', name: { en: 'Seoul', ko: '서울' }, icon: '🏙️' },
  { id: 'gyeonggi', name: { en: 'Gyeonggi', ko: '경기' }, icon: '🏯' },
  { id: 'incheon', name: { en: 'Incheon', ko: '인천' }, icon: '✈️' },
  { id: 'chungcheong', name: { en: 'Chungcheong', ko: '충청' }, icon: '🏞️' },
  { id: 'gangwon', name: { en: 'Gangwon', ko: '강원' }, icon: '⛰️' },
  { id: 'jeolla', name: { en: 'Jeolla', ko: '전라' }, icon: '🍲' },
  { id: 'gyeongsang', name: { en: 'Gyeongsang', ko: '경상' }, icon: '🌊' },
  { id: 'jeju', name: { en: 'Jeju', ko: '제주' }, icon: '🍊' },
];

export const PRODUCTS: Product[] = [
  {
    id: 'app_base',
    type: 'paid_app',
    title: { en: 'Kotoventure (paid app, $0.99)', ko: 'Kotoventure 앱 구매 ($0.99)' },
    priceUsd: 0.99,
    iosProductId: '(paid app – set price in App Store Connect)',
    androidProductId: '(paid app – set price in Play Console)',
    courseIds: ['seoul-classic', 'busan-food', 'gyeongju-heritage', 'jeju-adventure', 'kculture-experience'],
    isActive: true,
  },
  ...(['seoul', 'gyeonggi', 'incheon', 'chungcheong', 'gangwon', 'jeolla', 'gyeongsang', 'jeju'] as const).map(
    (area): Product => ({
      id: `pack_${area}`,
      type: 'course_pack',
      title: { en: `Mission Pack: ${AREA_LABEL[area][0]}`, ko: `미션팩: ${AREA_LABEL[area][1]}` },
      priceUsd: area === 'seoul' ? 2.99 : 1.99,
      iosProductId: `com.kotoventure.pack.${area}`,
      androidProductId: `pack_${area}`,
      courseIds: [], // filled from the courses' productId in index.ts
      isActive: false, // all missions are free for now – activate to sell region packs
    }),
  ),
  {
    id: 'pack_dmz_east',
    type: 'course_pack',
    title: { en: 'Mission Pack: DMZ & East Coast (coming soon)', ko: '미션팩: DMZ & 동해안 (예정)' },
    priceUsd: 1.99,
    iosProductId: 'com.kotoventure.pack.dmzeast',
    androidProductId: 'pack_dmz_east',
    courseIds: [],
    isActive: false,
  },
];

export const DEFAULT_CONFIG: AppConfig = {
  // Reference values only – the admin should update these. Players are always told to check a live rate.
  fxRates: { USD: 1400, AUD: 910, EUR: 1520, GBP: 1800, JPY: 9.3, CNY: 195, TWD: 44, VND: 0.055, THB: 41, PHP: 24, SGD: 1080, INR: 16.4, CAD: 1010, BRL: 255 },
  fxUpdatedAt: '2026-11-01',
  emergencyNumbers: [
    { label: { en: 'Police', ko: '경찰' }, number: '112' },
    { label: { en: 'Fire / Ambulance', ko: '화재·구급' }, number: '119' },
    { label: { en: 'Travel hotline (24h, multilingual)', ko: '관광통역안내' }, number: '1330' },
    { label: { en: 'Immigration info', ko: '외국인종합안내' }, number: '1345' },
  ],
  notice: { en: 'Welcome to Korea! Tap a mission to start your trip.', ko: '한국에 오신 것을 환영합니다!' },
  minAppVersion: '1.0.0',
};
