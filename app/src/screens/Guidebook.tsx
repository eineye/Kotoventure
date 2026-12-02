import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '../ui/Text';
import { TOPICS, tr, type TopicId } from '@kotoventure/shared';
import { Prop } from '../art/props';
import { useStore } from '../data/store';
import { t } from '../i18n';
import { Chip, H, P } from '../ui/kit';
import { CardPopup } from '../ui/CardPopup';
import { C, R, shadow } from '../ui/theme';

/** Collection of all knowledge cards; locked until found in a mission. */
export function Guidebook() {
  const { content, profile, collectedCards } = useStore();
  const lang = profile?.lang ?? 'en';
  const L = t(lang);
  const [topic, setTopic] = useState<TopicId | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [owned, setOwned] = useState<'all' | 'got' | 'missing'>('all');
  const cards = content.cards.filter((c) => (!topic || c.topic === topic) && (owned === 'all' || (owned === 'got') === collectedCards.has(c.id)));
  const total = content.cards.length;
  const got = content.cards.filter((c) => collectedCards.has(c.id)).length;
  /** published missions that teach this card (choices, card steps or simulations) */
  const missionsWith = (cardId: string) =>
    content.courses
      .filter((co) => co.isPublished && co.scenes.some((sc) => sc.steps.some((st) => 'cardId' in st && st.cardId === cardId)))
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((co) => tr(co.title, lang));

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 30 }}>
        <H>📖 {L.guidebook}</H>
        <P dim>
          {got} / {total} {L.collected}
        </P>
        <View style={{ height: 8, backgroundColor: C.line, borderRadius: 4, marginTop: 6 }}>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.green, width: `${(got / Math.max(1, total)) * 100}%` }} />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 14, marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          <Chip label={lang === 'ko' ? '전체' : 'All'} active={!topic} onPress={() => setTopic(null)} />
          {TOPICS.map((tp) => (
            <Chip key={tp.id} label={`${tp.icon} ${tr(tp.name, lang)}`} color={tp.color} active={topic === tp.id} onPress={() => setTopic(tp.id)} />
          ))}
        </ScrollView>
        {/* collected / not yet – legend and filter */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {(
            [
              ['all', lang === 'ko' ? '전체' : 'All', total, C.ink, '#FFF'],
              ['got', lang === 'ko' ? '✓ 수집함' : '✓ Collected', got, C.green, '#E7F6EE'],
              ['missing', lang === 'ko' ? '🔒 아직' : '🔒 Not yet', total - got, C.inkSoft, '#ECE9E2'],
            ] as const
          ).map(([id, label, n, color, bg]) => {
            const on = owned === id;
            return (
              <Pressable
                key={id}
                testID={`guide-owned-${id}`}
                onPress={() => setOwned(id)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: bg, borderWidth: 2, borderColor: on ? color : 'transparent' }}
              >
                <Text style={{ fontWeight: '900', fontSize: 13, color }}>{label}</Text>
                <Text style={{ fontWeight: '900', fontSize: 12, color: '#FFF', backgroundColor: color, borderRadius: 999, paddingHorizontal: 7, overflow: 'hidden' }}>{n}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
          {cards.map((c, i) => {
            const has = collectedCards.has(c.id);
            const m = TOPICS.find((x) => x.id === c.topic)!;
            return (
              <Pressable
                key={c.id}
                testID={`guide-${c.id}`}
                onPress={() => setOpen(i)}
                accessibilityRole="button"
                accessibilityLabel={`${tr(c.title, lang)} – ${has ? (lang === 'ko' ? '수집함' : 'Collected') : lang === 'ko' ? '아직 수집 안 함' : 'Not collected yet'}`}
                style={
                  has
                    ? { width: '31%', flexGrow: 1, maxWidth: 160, backgroundColor: '#FFF', borderRadius: R.m, padding: 8, alignItems: 'center', borderWidth: 2, borderColor: C.green, borderTopWidth: 5, borderTopColor: m.color, ...shadow }
                    : { width: '31%', flexGrow: 1, maxWidth: 160, backgroundColor: '#ECE9E2', borderRadius: R.m, padding: 8, alignItems: 'center', borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B9B3A6' }
                }
              >
                {/* status badge */}
                <View
                  style={{ position: 'absolute', top: -7, right: -7, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: has ? C.green : '#9E978A', borderWidth: 2, borderColor: '#FFF', zIndex: 2 }}
                >
                  <Text style={{ color: '#FFF', fontSize: has ? 13 : 11, fontWeight: '900' }}>{has ? '✓' : '🔒'}</Text>
                </View>
                <View style={{ opacity: has ? 1 : 0.22 }}>
                  <Prop id={c.prop} size={64} />
                </View>
                <Text numberOfLines={2} style={{ textAlign: 'center', fontWeight: has ? '800' : '600', fontSize: 12, color: has ? C.ink : '#8A8375', marginTop: 4 }}>
                  {tr(c.title, lang)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <CardPopup
        cards={cards}
        index={open}
        lang={lang}
        onClose={() => setOpen(null)}
        onIndex={setOpen}
        locked={(c) => (collectedCards.has(c.id) ? null : missionsWith(c.id))}
      />
    </View>
  );
}
