import { useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, Text as RNText, View, useWindowDimensions } from 'react-native';
import { Text } from '../ui/Text';
import { AREAS, PARTY_TYPES, recommend, tr, type Course } from '@kotoventure/shared';
import { Background } from '../art/backgrounds';
import { Traveller, avatarById } from '../art/Characters';
import { LogoMark } from '../art/Logo';
import { useStore } from '../data/store';
import { t } from '../i18n';
import { Chip, H, P, Stars } from '../ui/kit';
import { C, R, shadow } from '../ui/theme';
import { Guidebook } from './Guidebook';
import { Me } from './Me';
import { Kit } from './Kit';
import { UpdateBanner } from '../update';

const INCHEONIN_LOGO = require('../../assets/trek/incheonin-logo.png');
const INCHEONIN_SOURCE = 'Source: Incheonin – Paving the Way for Citizen Journalism (http://www.incheonin.com)';

export type Tab = 'missions' | 'guide' | 'kit' | 'me';

export function Home({ tab, setTab, openCourse, openPlanner, openTreks, openResult }: { tab: Tab; setTab: (t: Tab) => void; openCourse: (id: string) => void; openPlanner: () => void; openTreks: () => void; openResult: (id: string) => void }) {
  const { profile } = useStore();
  const L = t(profile?.lang);
  return (
    <View style={{ flex: 1, backgroundColor: C.paper }}>
      <UpdateBanner lang={profile?.lang} />
      <View style={{ flex: 1 }}>
        {tab === 'missions' && <Missions openCourse={openCourse} openPlanner={openPlanner} openTreks={openTreks} />}
        {tab === 'guide' && <Guidebook />}
        {tab === 'kit' && <Kit openResult={openResult} />}
        {tab === 'me' && <Me />}
      </View>
      <View style={{ flexDirection: 'row', backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: C.line, paddingBottom: 6 }}>
        {(
          [
            ['missions', '🗺️', L.home],
            ['guide', '📖', L.guidebook],
            ['kit', '🎒', profile?.lang === 'ko' ? '여행 키트' : 'Travel kit'],
            ['me', '🧳', L.me],
          ] as const
        ).map(([id, icon, label]) => (
          <Pressable key={id} onPress={() => setTab(id)} style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }} accessibilityRole="tab" accessibilityState={{ selected: tab === id }}>
            <Text style={{ fontSize: 22, opacity: tab === id ? 1 : 0.45 }}>{icon}</Text>
            <Text style={{ fontSize: 12, fontWeight: '800', color: tab === id ? C.red : C.inkSoft }}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function Missions({ openCourse, openPlanner, openTreks }: { openCourse: (id: string) => void; openPlanner: () => void; openTreks: () => void }) {
  const { content, profile, progress } = useStore();
  const lang = profile?.lang ?? 'en';
  const L = t(lang);
  const [cat, setCat] = useState<string | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const party = profile?.party ?? 'solo';
  const published = content.courses.filter((c) => c.isPublished && !c.id.startsWith('my-'));
  const mine = content.courses.filter((c) => c.id.startsWith('my-'));
  const recs = useMemo(() => recommend(published, party).slice(0, 3), [published, party]);
  const cats = content.categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const list = published.filter((c) => (!cat || c.categoryId === cat) && (!area || c.area === area)).sort((a, b) => a.sortOrder - b.sortOrder);
  const partyName = tr(PARTY_TYPES.find((p) => p.id === party)?.name, lang);

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <LogoMark size={40} />
        <View style={{ flex: 1 }}>
          <H size={20}>
            Koto<Text style={{ color: C.red }}>venture</Text>
          </H>
          <Text style={{ color: C.inkSoft, fontWeight: '700' }}>
            {profile?.nickname} · {partyName}
          </Text>
        </View>
        <Traveller a={avatarById(profile?.avatar)} size={40} />
      </View>

      {content.config.notice && (
        <View style={{ backgroundColor: '#FFF4D6', borderRadius: R.m, padding: 12, marginTop: 14, borderLeftWidth: 4, borderLeftColor: C.yellow }}>
          <P>📢 {tr(content.config.notice, lang)}</P>
        </View>
      )}

      <H style={{ marginTop: 20 }} size={19}>
        ⭐ {L.recommended} <Text style={{ color: C.inkSoft, fontSize: 14 }}>({partyName})</Text>
      </H>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10, marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
        {recs.map((c) => (
          <BigCard key={c.id} c={c} lang={lang} onPress={() => openCourse(c.id)} done={!!progress[c.id]?.completedAt} />
        ))}
      </ScrollView>

      <Pressable testID="open-planner" onPress={openPlanner} accessibilityRole="button" style={{ marginTop: 20, backgroundColor: C.navy, borderRadius: R.l, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, ...shadow }}>
        <Text style={{ fontSize: 30 }}>🧭</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 17 }}>{lang === 'ko' ? '나만의 여행 만들기' : 'Plan my own trip'}</Text>
          <Text style={{ color: '#CBD5E1', fontSize: 12, fontWeight: '700' }}>
            {lang === 'ko' ? '가고 싶은 곳과 일정을 직접 짜고 시뮬레이션해 보세요' : 'Choose your own places and days, then simulate the trip'}
          </Text>
        </View>
        <Text style={{ color: C.yellow, fontWeight: '900', fontSize: 20 }}>›</Text>
      </Pressable>
      <Pressable testID="open-treks" onPress={openTreks} accessibilityRole="button" style={{ marginTop: 12, backgroundColor: '#2F5E46', borderRadius: R.l, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12, ...shadow }}>
        <Text style={{ fontSize: 30 }}>🥾</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 17 }}>{lang === 'ko' ? '숨은 명소 트레킹' : 'Hidden-gem treks'}</Text>
          <Text style={{ color: '#D7E8DC', fontSize: 12, fontWeight: '700' }}>
            {lang === 'ko' ? '잘 알려지지 않은 곳을 오직 걸어서만 – 코스·지도·식사 안내' : 'Lesser-known places on foot only – route, map and food tips'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', maxWidth: '100%', backgroundColor: '#FFF', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3, marginTop: 6 }}>
            <Image source={INCHEONIN_LOGO} style={{ width: 45, height: 16 }} resizeMode="contain" />
            {lang === 'ko' ? (
              <Text style={{ fontSize: 11, fontWeight: '800', color: '#5A5A5F' }}>인천in 제공</Text>
            ) : (
              // the outlet's own English credit line – kept in English for every language
              <RNText style={{ flexShrink: 1, fontSize: 10, fontWeight: 'normal', color: '#5A5A5F', fontFamily: 'Pretendard-Bold' }}>{INCHEONIN_SOURCE}</RNText>
            )}
          </View>
        </View>
        <Text style={{ color: C.yellow, fontWeight: '900', fontSize: 20 }}>›</Text>
      </Pressable>
      {mine.length > 0 && (
        <>
          <H style={{ marginTop: 18 }} size={19}>
            🧳 {lang === 'ko' ? '내가 만든 여행' : 'My trips'}
          </H>
          <View style={{ gap: 12, marginTop: 10 }}>
            {mine.map((c) => (
              <RowCard key={c.id} c={c} lang={lang} onPress={() => openCourse(c.id)} />
            ))}
          </View>
        </>
      )}

      <H style={{ marginTop: 22 }} size={19}>
        🗺️ {L.allMissions}
      </H>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10, marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        <Chip testID="area-all" label={`📍 ${lang === 'ko' ? '전 지역' : 'All regions'}`} active={!area} onPress={() => setArea(null)} color={C.navy} />
        {AREAS.map((a) => {
          const n = published.filter((c) => c.area === a.id).length;
          return n ? <Chip key={a.id} testID={`area-${a.id}`} label={`${a.icon} ${tr(a.name, lang)} ${n}`} color={C.navy} active={area === a.id} onPress={() => setArea(a.id)} /> : null;
        })}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8, marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        <Chip label={lang === 'ko' ? '전체' : 'All'} active={!cat} onPress={() => setCat(null)} />
        {cats.map((c) => (
          <Chip key={c.id} label={`${c.icon} ${tr(c.name, lang)}`} color={c.color} active={cat === c.id} onPress={() => setCat(c.id)} />
        ))}
      </ScrollView>
      <View style={{ gap: 12, marginTop: 12 }}>
        {list.length === 0 && <P dim>{lang === 'ko' ? '이 조건의 미션이 없어요.' : 'No missions match these filters.'}</P>}
        {list.map((c) => (
          <RowCard key={c.id} c={c} lang={lang} onPress={() => openCourse(c.id)} />
        ))}
      </View>
    </ScrollView>
  );
}

function GatewayBadge({ c }: { c: Course }) {
  return (
    <View style={{ backgroundColor: C.navy, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3, alignSelf: 'flex-start' }}>
      <Text style={{ color: '#FFF', fontSize: 11, fontWeight: '900' }}>
        {c.entry.kind === 'airport' ? '✈' : '⚓'} {c.entry.code}
      </Text>
    </View>
  );
}

function BigCard({ c, lang, onPress, done }: { c: Course; lang: string; onPress: () => void; done: boolean }) {
  const { content, isUnlocked, profile } = useStore();
  const { width } = useWindowDimensions();
  const w = Math.min(width * 0.72, 300);
  const cat = content.categories.find((x) => x.id === c.categoryId);
  return (
    <Pressable onPress={onPress} style={{ width: w, backgroundColor: '#FFF', borderRadius: R.l, overflow: 'hidden', ...shadow }} accessibilityRole="button">
      <View style={{ height: 120 }}>
        <Background id={c.coverBg} width={w} height={120} />
        <View style={{ position: 'absolute', top: 8, left: 8 }}>
          <GatewayBadge c={c} />
        </View>
        {done && <Text style={{ position: 'absolute', top: 6, right: 8, fontSize: 22 }}>🏅</Text>}
        {!isUnlocked(c) && <Text style={{ position: 'absolute', top: 6, right: 8, fontSize: 22 }}>🔒</Text>}
      </View>
      <View style={{ padding: 12 }}>
        <Text style={{ color: cat?.color, fontWeight: '900', fontSize: 12 }}>
          {cat?.icon} {tr(cat?.name, lang)}
        </Text>
        <H size={17}>{tr(c.title, lang)}</H>
        <P dim style={{ fontSize: 13 }}>{tr(c.subtitle, lang)}</P>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <Stars n={c.partyFit[profile?.party ?? 'solo']} />
          <Text style={{ fontSize: 12, color: C.inkSoft, fontWeight: '700' }}>fit</Text>
        </View>
      </View>
    </Pressable>
  );
}

function RowCard({ c, lang, onPress }: { c: Course; lang: string; onPress: () => void }) {
  const { content, progress, isUnlocked } = useStore();
  const L = t(lang as any);
  const cat = content.categories.find((x) => x.id === c.categoryId);
  const p = progress[c.id];
  const pct = p ? (p.completedAt ? 1 : p.sceneIndex / c.scenes.length) : 0;
  return (
    <Pressable onPress={onPress} style={{ flexDirection: 'row', backgroundColor: '#FFF', borderRadius: R.l, overflow: 'hidden', ...shadow }} accessibilityRole="button">
      <View style={{ width: 104 }}>
        <Background id={c.coverBg} width={104} height={112} />
      </View>
      <View style={{ flex: 1, padding: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={{ color: cat?.color, fontWeight: '900', fontSize: 12 }}>
            {cat?.icon} {tr(cat?.name, lang)}
          </Text>
          <GatewayBadge c={c} />
        </View>
        <H size={16} style={{ marginTop: 2 }}>
          {!isUnlocked(c) ? '🔒 ' : ''}
          {tr(c.title, lang)}
        </H>
        <Text style={{ color: C.inkSoft, fontSize: 12, fontWeight: '700' }}>
          {tr(c.region, lang)} · {c.nights}
          {L.nights} {c.days}
          {L.days}
        </Text>
        <View style={{ height: 6, backgroundColor: C.line, borderRadius: 3, marginTop: 8 }}>
          <View style={{ height: 6, width: `${pct * 100}%`, backgroundColor: pct >= 1 ? C.green : C.orange, borderRadius: 3 }} />
        </View>
      </View>
    </Pressable>
  );
}
