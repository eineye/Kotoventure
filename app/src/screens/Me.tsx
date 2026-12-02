import { useState } from 'react';
import { CountryPicker, countryLabel } from '../ui/CountryPicker';
import { ask } from '../ui/confirm';
import { PinSheet } from '../ui/PinSheet';
import { accountErrorText, accountsEnabled } from '../data/account';
import { UpdateCheck } from '../update';
import { KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { confirmExit } from '../ui/exit';
import { Text } from '../ui/Text';
import { MONTH_NAMES, PARTY_TYPES, translateText, tr } from '@kotoventure/shared';
import { AVATARS, Traveller, avatarById } from '../art/Characters';
import { useStore } from '../data/store';
import { isDemoMode } from '../data/supabase';
import { t } from '../i18n';
import { Btn, Chip, H, P, Panel, won } from '../ui/kit';
import { C, R } from '../ui/theme';

export function Me() {
  const { profile, updateProfile, content, resetProgress, signOut } = useStore();
  const lang = profile?.lang ?? 'en';
  const L = t(lang);
  const ko = lang === 'ko';
  const tt = (en: string, k: string) => (ko ? k : lang !== 'en' ? translateText(en, lang) : en);
  const [editing, setEditing] = useState(false);
  const [pinOpen, setPinOpen] = useState(false);

  const confirmReset = async () => {
    if (await ask({ title: tt('Reset all progress?', '진행 기록을 모두 지울까요?'), message: tt('Scores, collected cards and mission progress on this phone are cleared.', '이 휴대폰의 점수, 모은 카드, 미션 진행 기록이 모두 지워져요.'), no: tt('Cancel', '취소'), yes: tt('Reset', '초기화') })) resetProgress();
  };
  const confirmSignOut = async () => {
    const safe = !!profile?.hasPin;
    const yes = await ask({
      title: tt('Sign out?', '로그아웃할까요?'),
      message: safe
        ? tt('Your progress stays on the server. Next time choose “I already have a nickname” and enter your nickname and PIN.', '기록은 서버에 남아 있어요. 다음에 ‘이미 쓰던 닉네임이 있어요’를 누르고 닉네임과 PIN을 입력하면 이어서 할 수 있어요.')
        : tt('You have no PIN yet, so this progress cannot be brought back after signing out. Set a PIN first to keep it.', '아직 PIN이 없어서, 로그아웃하면 지금 기록을 다시 불러올 수 없어요. 기록을 지키려면 먼저 PIN을 정하세요.'),
      no: tt('Cancel', '취소'),
      yes: tt('Sign out', '로그아웃'),
      ...(safe || !accountsEnabled ? {} : { extra: { label: tt('🔐 Set a PIN first', '🔐 먼저 PIN 정하기'), onPress: () => setPinOpen(true) } }),
    });
    if (yes) signOut();
  };
  const [amount, setAmount] = useState('100');
  const [cur, setCur] = useState(Object.keys(content.config.fxRates)[0] ?? 'USD');
  if (!profile) return null;
  const rate = content.config.fxRates[cur] ?? 0;

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
      <Panel style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Traveller a={avatarById(profile.avatar)} size={64} wave />
        <View style={{ flex: 1 }}>
          <H>{profile.nickname}</H>
          <P dim>
            {countryLabel(profile.country, lang)} · {tr(PARTY_TYPES.find((p) => p.id === profile.party)?.name, lang)}
            {profile.month ? ` · ${lang === "ko" ? MONTH_NAMES[profile.month - 1].ko : MONTH_NAMES[profile.month - 1].en}` : ""}
          </P>
          <Text style={{ fontSize: 11, color: isDemoMode ? C.orange : C.green, fontWeight: '800', marginTop: 4 }}>
            ● {isDemoMode ? L.demoMode : L.online}
            {profile.hasPin ? `  ·  🔐 ${tt('Protected by PIN', 'PIN으로 보호 중')}` : ''}
          </Text>
        </View>
        <Pressable testID="profile-edit" onPress={() => setEditing(true)} accessibilityRole="button" style={{ alignSelf: 'flex-start', backgroundColor: '#EEF4FF', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 }}>
          <Text style={{ color: C.blue, fontWeight: '900', fontSize: 13 }}>✏️ {tt('Edit', '수정')}</Text>
        </Pressable>
      </Panel>

      {accountsEnabled && (
        <Panel style={{ gap: 6, borderWidth: profile.hasPin ? 0 : 2, borderColor: C.yellow }}>
          <H size={17}>🔐 {tt('Keep your progress safe', '내 기록 지키기')}</H>
          <P dim style={{ fontSize: 13 }}>
            {profile.hasPin
              ? tt('Your nickname and PIN bring this progress back on another phone or after reinstalling.', '닉네임과 PIN으로 다른 휴대폰이나 재설치 후에도 이 기록을 불러올 수 있어요.')
              : tt('Set a 4-digit PIN. With your nickname and PIN you can continue on another phone or after reinstalling – no sign-up.', '숫자 4자리 PIN을 정해 두세요. 닉네임과 PIN으로 다른 휴대폰이나 재설치 후에도 이어서 할 수 있어요 (가입 필요 없음).')}
          </P>
          <Btn testID="pin-open" small kind={profile.hasPin ? 'ghost' : 'primary'} label={profile.hasPin ? tt('Change PIN', 'PIN 바꾸기') : tt('Set a PIN', 'PIN 정하기')} onPress={() => setPinOpen(true)} style={{ alignSelf: 'flex-start', marginTop: 4 }} />
        </Panel>
      )}
      <PinSheet visible={pinOpen} onClose={() => setPinOpen(false)} lang={lang} />
      <EditProfile visible={editing} onClose={() => setEditing(false)} lang={lang} />

      <Panel>
        <H size={17}>{L.language}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          <Chip label="English" active={lang === 'en'} onPress={() => updateProfile({ lang: 'en' })} />
          <Chip label="한국어" active={lang === 'ko'} onPress={() => updateProfile({ lang: 'ko' })} />
          <Chip label="日本語" active={lang === 'ja'} onPress={() => updateProfile({ lang: 'ja' })} />
          <Chip label="简体中文" active={lang === 'zh'} onPress={() => updateProfile({ lang: 'zh' })} />
          <Chip label="Español" active={lang === 'es'} onPress={() => updateProfile({ lang: 'es' })} />
          <Chip label="Tiếng Việt" active={lang === 'vi'} onPress={() => updateProfile({ lang: 'vi' })} />
          <Chip label="ภาษาไทย" active={lang === 'th'} onPress={() => updateProfile({ lang: 'th' })} />
        </View>
        <H size={17} style={{ marginTop: 14 }}>
          📅 {lang === 'ko' ? '여행하는 달' : 'Travel month'}
        </H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {MONTH_NAMES.map((m, i) => (
            <Chip key={m.en} testID={`me-month-${i + 1}`} label={`${m.icon} ${lang === 'ko' ? m.ko : m.en.slice(0, 3)}`} active={profile.month === i + 1} onPress={() => updateProfile({ month: i + 1 })} color={C.green} />
          ))}
        </View>
        <H size={17} style={{ marginTop: 14 }}>
          {L.party}
        </H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {PARTY_TYPES.map((p) => (
            <Chip key={p.id} label={tr(p.name, lang)} active={profile.party === p.id} onPress={() => updateProfile({ party: p.id })} color={C.red} />
          ))}
        </View>
        <H size={17} style={{ marginTop: 14 }}>
          {L.character}
        </H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {AVATARS.map((a) => (
            <Pressable key={a.id} onPress={() => updateProfile({ avatar: a.id })} style={{ borderRadius: R.m, borderWidth: 3, borderColor: profile.avatar === a.id ? C.red : 'transparent' }}>
              <Traveller a={a} size={40} />
            </Pressable>
          ))}
        </View>
      </Panel>

      <Panel>
        <H size={17}>🆘 {L.emergency}</H>
        {content.config.emergencyNumbers.map((e) => (
          <Pressable key={e.number} onPress={() => Linking.openURL(`tel:${e.number}`)} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>
            <Text style={{ color: C.ink, fontWeight: '700', flex: 1 }}>{tr(e.label, lang)}</Text>
            <Text style={{ color: C.red, fontWeight: '900', fontSize: 18 }}>{e.number}</Text>
          </Pressable>
        ))}
      </Panel>

      <Panel>
        <H size={17}>💱 {L.fx}</H>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {Object.keys(content.config.fxRates).map((k) => (
            <Chip key={k} label={k} active={cur === k} onPress={() => setCur(k)} color={C.green} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
          <TextInput
            value={amount}
            onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))}
            keyboardType="decimal-pad"
            style={{ borderWidth: 2, borderColor: C.line, borderRadius: R.s, padding: 8, width: 100, fontSize: 16, fontFamily: 'Pretendard-Regular', backgroundColor: '#FFF' }}
          />
          <Text style={{ fontWeight: '800', color: C.ink }}>{cur} ≈</Text>
          <Text style={{ fontWeight: '900', color: C.green, fontSize: 18 }}>{won((parseFloat(amount) || 0) * rate)}</Text>
        </View>
        <P dim style={{ fontSize: 12, marginTop: 6 }}>
          {L.fxNote} ({content.config.fxUpdatedAt})
        </P>
      </Panel>

      <UpdateCheck lang={lang} />
      <Btn testID="reset-all" kind="ghost" label={L.resetAll} onPress={confirmReset} />
      <Btn testID="sign-out" kind="danger" label={L.signOut} onPress={confirmSignOut} />
      {Platform.OS === 'android' && <Btn testID="exit-app" kind="ghost" label={lang === 'ko' ? '앱 종료' : 'Exit app'} onPress={() => confirmExit(lang)} />}
      <P dim style={{ textAlign: 'center', fontSize: 12 }}>
        Kotoventure – Korea Touring Mission Adventure v1.0.0{'\n'}
        {lang === 'ko' ? '빌드' : 'Build'} {process.env.EXPO_PUBLIC_BUILD_ID || 'dev'}
      </P>
    </ScrollView>
  );
}

/** Change nickname and country (a PIN-protected nickname must stay unique). */
function EditProfile({ visible, onClose, lang }: { visible: boolean; onClose: () => void; lang: string }) {
  const { profile, rename, updateProfile } = useStore();
  const ko = lang === 'ko';
  const tt = (en: string, k: string) => (ko ? k : lang !== 'en' ? translateText(en, lang) : en);
  const [nick, setNick] = useState(profile?.nickname ?? '');
  const [country, setCountry] = useState<string | null>(profile?.country ?? null);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  // refill the fields each time the sheet opens
  if (visible !== wasOpen) {
    setWasOpen(visible);
    if (visible) {
      setNick(profile?.nickname ?? '');
      setCountry(profile?.country ?? null);
      setErr(null);
    }
  }
  const save = async () => {
    setBusy(true);
    const e = nick.trim() !== profile?.nickname ? await rename(nick) : null;
    setBusy(false);
    if (e) return setErr(tt(accountErrorText(e, false), accountErrorText(e, true)));
    if (country && country !== profile?.country) updateProfile({ country });
    onClose();
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(20,33,61,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Pressable testID="edit-profile" style={{ width: '100%', maxWidth: 360, backgroundColor: C.paper, borderRadius: 28, padding: 22, borderWidth: 3, borderColor: '#FFF', gap: 6 }}>
            <Text style={{ fontSize: 20, fontWeight: '900', color: C.ink, textAlign: 'center' }}>✏️ {tt('Edit profile', '프로필 수정')}</Text>
            <P dim style={{ fontSize: 12, textAlign: 'center' }}>{tt('Change these here instead of starting a new account – your progress stays.', '새로 시작하지 말고 여기서 바꾸세요 – 진행 기록은 그대로 남아요.')}</P>
            <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink, marginTop: 8 }}>{tt('Nickname', '닉네임')}</Text>
            <TextInput testID="edit-nickname" value={nick} onChangeText={setNick} maxLength={20} style={{ backgroundColor: '#FFF', borderRadius: R.m, padding: 12, fontSize: 17, fontFamily: 'Pretendard-Regular', borderWidth: 2, borderColor: C.line }} />
            <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink, marginTop: 8 }}>{tt('Country', '나라')}</Text>
            <CountryPicker value={country} onChange={setCountry} lang={lang} testID="edit-country" />
            {err && <Text testID="edit-error" style={{ color: C.red, fontWeight: '800', fontSize: 13, textAlign: 'center', marginTop: 6 }}>{err}</Text>}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Pressable onPress={onClose} accessibilityRole="button" style={{ flex: 1, paddingVertical: 13, borderRadius: 999, backgroundColor: '#FFF', borderWidth: 2, borderColor: C.line, alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: C.ink }}>{tt('Cancel', '취소')}</Text>
              </Pressable>
              <Pressable testID="edit-save" disabled={busy || !nick.trim()} onPress={save} accessibilityRole="button" style={{ flex: 1, paddingVertical: 13, borderRadius: 999, backgroundColor: busy || !nick.trim() ? '#9AA8D8' : C.blue, alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: '#FFF' }}>{busy ? '…' : tt('Save', '저장')}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
