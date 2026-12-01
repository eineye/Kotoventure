import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, TextInput, View } from 'react-native';
import { translateText } from '@kotoventure/shared';
import { COUNTRY_ROWS, type CountryRow } from '../data/countryNames';
import { Text } from './Text';
import { C, R } from './theme';

const LANG_COL: Record<string, number> = { en: 1, ko: 2, ja: 3, zh: 4, es: 5, vi: 6, th: 7 };
/** most common home countries of visitors to Korea – shown first */
const POPULAR = ['CN', 'JP', 'US', 'TW', 'HK', 'VN', 'PH', 'TH', 'SG', 'MY', 'ID', 'AU', 'MN', 'RU', 'CA', 'GB', 'DE', 'FR', 'IN'];
const OTHER = 'OT';

export const flagOf = (code: string) => (code === OTHER || code.length !== 2 ? '🌍' : String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)));

export function countryName(code: string | null | undefined, lang: string): string {
  if (!code) return '';
  if (code === OTHER) return ({ ko: '기타', ja: 'その他', zh: '其他', es: 'Otro', vi: 'Khác', th: 'อื่น ๆ' } as Record<string, string>)[lang] ?? 'Other';
  const row = COUNTRY_ROWS.find((r) => r[0] === code);
  return row ? row[LANG_COL[lang] ?? 1] : code;
}

/** "🇯🇵 Japan" for the profile line etc. */
export const countryLabel = (code: string | null | undefined, lang: string) => (code ? `${flagOf(code)} ${countryName(code, lang)}` : '');

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Country dropdown: a field that opens a searchable list (all countries and regions, names in the
 * player's language, popular ones first). Nothing is preselected.
 */
export function CountryPicker({ value, onChange, lang, testID = 'country-picker' }: { value: string | null; onChange: (code: string) => void; lang: string; testID?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ko = lang === 'ko';
  const col = LANG_COL[lang] ?? 1;
  const sorted = useMemo(() => [...COUNTRY_ROWS].sort((a, b) => a[col].localeCompare(b[col], lang)), [col, lang]);
  const list = useMemo((): (CountryRow | 'popular' | 'all' | 'other')[] => {
    const s = norm(q.trim());
    if (!s) {
      const pop = POPULAR.map((c) => COUNTRY_ROWS.find((r) => r[0] === c)).filter((r): r is CountryRow => !!r);
      return ['popular', ...pop, 'all', ...sorted, 'other'];
    }
    // match any language, the code, or the English name
    const hit = sorted.filter((r) => r[0].toLowerCase() === s || r.slice(1).some((n) => norm(n).includes(s)));
    return [...hit, 'other'];
  }, [q, sorted]);

  const pick = (code: string) => {
    onChange(code);
    setOpen(false);
    setQ('');
  };

  return (
    <>
      <Pressable
        testID={testID}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={ko ? '나라 선택' : 'Select your country'}
        style={{ marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFF', borderRadius: R.m, borderWidth: 2, borderColor: value ? C.blue : C.line, paddingHorizontal: 14, paddingVertical: 13 }}
      >
        <Text style={{ fontSize: 22 }}>{value ? flagOf(value) : '🌍'}</Text>
        <Text style={{ flex: 1, fontSize: 17, fontWeight: value ? '800' : '400', color: value ? C.ink : C.inkSoft }} numberOfLines={1}>
          {value ? countryName(value, lang) : ko ? '나라를 선택하세요' : 'Select your country'}
        </Text>
        <Text style={{ fontSize: 16, color: C.inkSoft, fontWeight: '900' }}>▾</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: C.paper }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 8, backgroundColor: C.navy }}>
            <Pressable testID="country-close" onPress={() => setOpen(false)} style={{ padding: 6 }} accessibilityRole="button" accessibilityLabel={ko ? '닫기' : 'Close'}>
              <Text style={{ color: '#FFF', fontSize: 22, fontWeight: '900' }}>✕</Text>
            </Pressable>
            <Text style={{ flex: 1, color: '#FFF', fontWeight: '900', fontSize: 17 }}>{ko ? '나라 선택' : 'Select your country'}</Text>
          </View>
          <View style={{ padding: 12, paddingBottom: 6 }}>
            <TextInput
              testID="country-search"
              value={q}
              onChangeText={setQ}
              autoFocus
              placeholder={ko ? '🔍 검색 (예: 일본, Japan)' : `🔍 ${translateText('Search (e.g. Japan)', lang)}`}
              placeholderTextColor={C.inkSoft}
              style={{ backgroundColor: '#FFF', borderRadius: R.m, borderWidth: 2, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16, fontFamily: 'Pretendard-Regular', color: C.ink }}
            />
          </View>
          <FlatList
            data={list}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(it, i) => (typeof it === 'string' ? `${it}-${i}` : `${it[0]}-${i}`)}
            initialNumToRender={30}
            renderItem={({ item }) => {
              if (item === 'popular' || item === 'all')
                return (
                  <Text style={{ paddingHorizontal: 16, paddingTop: 14, paddingBottom: 4, fontSize: 12, fontWeight: '900', color: C.inkSoft }}>
                    {item === 'popular' ? (ko ? '자주 찾는 나라' : 'Popular') : ko ? '전체 (가나다순)' : 'All countries (A–Z)'}
                  </Text>
                );
              const code = item === 'other' ? OTHER : item[0];
              const name = countryName(code, lang);
              const sub = item !== 'other' && lang !== 'en' ? item[1] : '';
              const on = value === code;
              return (
                <Pressable
                  testID={`country-${code}`}
                  onPress={() => pick(code)}
                  accessibilityRole="button"
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12, backgroundColor: on ? '#EEF4FF' : pressed ? '#F4F1EA' : 'transparent', borderBottomWidth: 1, borderBottomColor: C.line })}
                >
                  <Text style={{ fontSize: 24 }}>{flagOf(code)}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 16, fontWeight: '800', color: C.ink }}>{name}</Text>
                    {sub ? <Text style={{ fontSize: 12, color: C.inkSoft }}>{sub}</Text> : null}
                  </View>
                  {on ? <Text style={{ color: C.blue, fontWeight: '900', fontSize: 18 }}>✓</Text> : null}
                </Pressable>
              );
            }}
            ListEmptyComponent={<Text style={{ padding: 20, color: C.inkSoft }}>{ko ? '찾는 나라가 없어요.' : 'No match.'}</Text>}
          />
        </View>
      </Modal>
    </>
  );
}
