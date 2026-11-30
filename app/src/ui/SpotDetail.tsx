import { Image, Linking, Modal, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { AREAS, SPOT_CHECKS_PUBLIC, SPOT_FEATURES, SPOT_KINDS, tr, type Course, type Spot } from '@kotoventure/shared';
import { useStore } from '../data/store';
import { Text } from './Text';
import { C, R } from './theme';

const openMap = (which: 'naver' | 'kakao', q: string) =>
  Linking.openURL(which === 'naver' ? `https://map.naver.com/p/search/${encodeURIComponent(q)}` : `https://map.kakao.com/link/search/${encodeURIComponent(q)}`).catch(() => {});

const PRICE: Record<1 | 2 | 3, [string, string]> = { 1: ['저렴', 'Cheap'], 2: ['보통', 'Moderate'], 3: ['비싼 편', 'Pricey'] };

function Row({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
      <Text style={{ fontSize: 16, width: 22, textAlign: 'center' }}>{icon}</Text>
      <Text style={{ width: 84, fontSize: 13, fontWeight: '900', color: C.inkSoft }}>{label}</Text>
      <Text style={{ flex: 1, fontSize: 14, color: C.ink }}>{children}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ backgroundColor: '#FFF', borderRadius: R.m, padding: 14, gap: 6 }}>
      <Text style={{ fontWeight: '900', fontSize: 16, color: C.ink }}>{title}</Text>
      {children}
    </View>
  );
}

/**
 * Everything the editor entered for a recommended place (except the internal note): photos,
 * intro, tip, hours, price, features, checks and the missions it belongs to. Scrolls vertically.
 */
export function SpotDetail({ spot, lang, visible, onClose, footer }: { spot: Spot; lang: string; visible: boolean; onClose: () => void; footer?: React.ReactNode }) {
  const { content, savedSpots, toggleSpot } = useStore();
  const { width } = useWindowDimensions();
  const ko = lang === 'ko';
  const kind = SPOT_KINDS.find((k) => k.id === spot.kind);
  const area = AREAS.find((a) => a.id === spot.area);
  const saved = savedSpots.includes(spot.id);
  const photos = (spot.photos ?? []).filter((p) => p.src);
  const photoW = Math.min(width, 640) - 28;
  const missions: Course[] = content.courses.filter((c) => (spot.courseIds.length ? spot.courseIds.includes(c.id) : !!c.area && c.area === spot.area) && !c.id.startsWith('my-'));

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: C.paper }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 10, backgroundColor: C.navy }}>
          <Pressable testID="spot-detail-close" onPress={onClose} style={{ padding: 6 }} accessibilityRole="button" accessibilityLabel={ko ? '닫기' : 'Close'}>
            <Text style={{ color: '#FFF', fontSize: 22, fontWeight: '900' }}>✕</Text>
          </Pressable>
          <Text style={{ flex: 1, color: '#FFF', fontWeight: '900', fontSize: 17 }} numberOfLines={1}>
            {tr(spot.name, lang)}
          </Text>
          <Pressable testID={`spot-detail-save-${spot.id}`} onPress={() => toggleSpot(spot.id)} hitSlop={8} style={{ padding: 6 }} accessibilityRole="button" accessibilityState={{ selected: saved }} accessibilityLabel={ko ? '가 보고 싶은 곳에 저장' : 'Save'}>
            <Text style={{ fontSize: 22, color: saved ? '#FF8A8A' : '#FFF' }}>{saved ? '♥' : '♡'}</Text>
          </Pressable>
        </View>

        <ScrollView testID="spot-detail" contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: 40, maxWidth: 640, width: '100%', alignSelf: 'center' }}>
          {/* photos, one under another */}
          {photos.length > 0 ? (
            photos.map((p, i) => (
              <View key={i} testID={`spot-detail-photo-${i}`}>
                <Image source={{ uri: p.src }} style={{ width: photoW, height: photoW / 1.5, borderRadius: R.m, backgroundColor: C.line }} resizeMode="cover" />
                {p.caption && tr(p.caption, lang) ? <Text style={{ fontSize: 12, color: C.inkSoft, marginTop: 4 }}>{tr(p.caption, lang)}</Text> : null}
              </View>
            ))
          ) : (
            <View testID="spot-detail-nophoto" style={{ height: photoW / 2.2, borderRadius: R.m, backgroundColor: '#EDE8DD', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontSize: 30 }}>{kind?.icon ?? '📷'}</Text>
              <Text style={{ color: C.inkSoft, fontWeight: '800', marginTop: 4 }}>{ko ? '사진 준비 중이에요' : 'Photos coming soon'}</Text>
            </View>
          )}

          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <View style={{ backgroundColor: spot.sponsored ? '#FFF4D6' : '#EEF4FF', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 }}>
                <Text style={{ fontSize: 12, fontWeight: '900', color: spot.sponsored ? '#9A6B00' : C.blue }}>{spot.sponsored ? (ko ? '제휴' : 'Partner') : ko ? '🐦 카치 추천' : "🐦 Kachi's pick"}</Text>
              </View>
              <Text style={{ fontSize: 12, color: C.inkSoft, fontWeight: '800' }}>
                {kind?.icon} {tr(kind?.name, lang)}
              </Text>
              {area && (
                <Text style={{ fontSize: 12, color: C.inkSoft, fontWeight: '800' }}>
                  · {area.icon} {tr(area.name, lang)}
                </Text>
              )}
            </View>
            <Text style={{ fontWeight: '900', fontSize: 22, color: C.ink }}>{tr(spot.name, lang)}</Text>
            {spot.sponsored && <Text style={{ fontSize: 11, color: '#9A6B00' }}>{ko ? '이 장소는 유료 제휴 장소예요.' : 'This is a paid partner listing.'}</Text>}
            <Text style={{ fontSize: 15, lineHeight: 23, color: C.ink }}>{tr(spot.intro, lang)}</Text>
          </View>

          {spot.tip && tr(spot.tip, lang) ? (
            <View style={{ backgroundColor: '#FFF8E1', borderRadius: R.m, padding: 12, borderLeftWidth: 4, borderLeftColor: '#E9B949' }}>
              <Text style={{ fontWeight: '900', color: '#9A6B00', fontSize: 13 }}>💡 {ko ? '현지인 팁' : 'Local tip'}</Text>
              <Text style={{ fontSize: 14, lineHeight: 21, color: C.ink, marginTop: 4 }}>{tr(spot.tip, lang)}</Text>
            </View>
          ) : null}

          <Section title={ko ? 'ℹ️ 정보' : 'ℹ️ Info'}>
            {spot.hours ? (
              <Row icon="🕘" label={ko ? '영업시간' : 'Hours'}>
                {spot.hours}
              </Row>
            ) : null}
            {spot.closed ? (
              <Row icon="🚫" label={ko ? '휴무' : 'Closed'}>
                {spot.closed}
              </Row>
            ) : null}
            {spot.priceRange ? (
              <Row icon="💰" label={ko ? '가격대' : 'Price'}>
                {'₩'.repeat(spot.priceRange)} {ko ? PRICE[spot.priceRange][0] : PRICE[spot.priceRange][1]}
              </Row>
            ) : null}
            <Row icon="📍" label={ko ? '지도 검색어' : 'Map search'}>
              {spot.addressKo}
            </Row>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <Pressable testID={`spot-detail-naver-${spot.id}`} onPress={() => openMap('naver', spot.addressKo)} accessibilityRole="link" style={{ flex: 1, backgroundColor: '#03C75A', borderRadius: R.s, paddingVertical: 10, alignItems: 'center' }}>
                <Text style={{ color: '#FFF', fontWeight: '900', fontSize: 14 }}>N {ko ? '네이버 지도' : 'Naver Map'}</Text>
              </Pressable>
              <Pressable testID={`spot-detail-kakao-${spot.id}`} onPress={() => openMap('kakao', spot.addressKo)} accessibilityRole="link" style={{ flex: 1, backgroundColor: '#FEE500', borderRadius: R.s, paddingVertical: 10, alignItems: 'center' }}>
                <Text style={{ color: '#3A1D1D', fontWeight: '900', fontSize: 14 }}>K {ko ? '카카오맵' : 'Kakao Map'}</Text>
              </Pressable>
            </View>
          </Section>

          {spot.features.length > 0 && (
            <Section title={ko ? '✨ 특징' : '✨ Good to know'}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {spot.features.map((f) => {
                  const d = SPOT_FEATURES.find((x) => x.id === f);
                  return d ? (
                    <View key={f} style={{ backgroundColor: '#F4F1EA', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 }}>
                      <Text style={{ fontSize: 13, color: C.ink }}>
                        {d.icon} {tr(d.name, lang)}
                      </Text>
                    </View>
                  ) : null;
                })}
              </View>
            </Section>
          )}

          {(spot.checks.length > 0 || spot.verifiedAt) && (
            <Section title={ko ? '✅ 카치가 확인한 것' : '✅ What we checked'}>
              {spot.checks.map((c) => (
                <Text key={c} style={{ fontSize: 14, color: C.ink }}>
                  ✔ {tr(SPOT_CHECKS_PUBLIC[c], lang)}
                </Text>
              ))}
              {spot.verifiedAt && (
                <Text style={{ fontSize: 12, color: C.inkSoft, marginTop: 2 }}>
                  {ko ? '마지막 확인' : 'Last checked'} {spot.verifiedAt}
                </Text>
              )}
              <Text style={{ fontSize: 11, color: C.inkSoft }}>{ko ? '가격·영업시간은 바뀔 수 있어요. 방문 전에 지도 앱에서 확인하세요.' : 'Prices and hours can change – check the map app before you go.'}</Text>
            </Section>
          )}

          {missions.length > 0 && (
            <Section title={ko ? '🗺️ 이 장소가 나오는 미션' : '🗺️ Missions with this place'}>
              {missions.slice(0, 12).map((c) => (
                <Text key={c.id} style={{ fontSize: 14, color: C.ink }}>
                  • {tr(c.title, lang)}
                </Text>
              ))}
            </Section>
          )}

          {footer}
        </ScrollView>
      </View>
    </Modal>
  );
}
