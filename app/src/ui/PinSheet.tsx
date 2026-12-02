import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { translateText } from '@kotoventure/shared';
import { useStore } from '../data/store';
import { accountErrorText, type AccountError } from '../data/account';
import { Text } from './Text';
import { C } from './theme';

/** a 4-digit PIN field (numbers only, hidden) */
export function PinInput({ value, onChange, testID, autoFocus }: { value: string; onChange: (v: string) => void; testID?: string; autoFocus?: boolean }) {
  return (
    <TextInput
      testID={testID}
      value={value}
      onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, 4))}
      keyboardType="number-pad"
      secureTextEntry
      maxLength={4}
      autoFocus={autoFocus}
      placeholder="• • • •"
      placeholderTextColor="#B9B3A6"
      style={{ backgroundColor: '#FFF', borderRadius: 16, borderWidth: 2, borderColor: value.length === 4 ? C.blue : C.line, paddingVertical: 12, fontSize: 26, letterSpacing: 14, textAlign: 'center', fontFamily: 'Pretendard-Bold', color: C.ink }}
    />
  );
}

/** Set or change the PIN that protects the progress (nickname + PIN restore it on another phone). */
export function PinSheet({ visible, onClose, lang }: { visible: boolean; onClose: (saved: boolean) => void; lang: string }) {
  const { profile, setPin } = useStore();
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ko = lang === 'ko';
  const t = (en: string, k: string) => (ko ? k : lang !== 'en' ? translateText(en, lang) : en);
  const change = !!profile?.hasPin;

  const close = (saved: boolean) => {
    setA('');
    setB('');
    setErr(null);
    onClose(saved);
  };
  const save = async () => {
    if (a.length !== 4) return setErr(t('The PIN must be 4 digits.', 'PIN은 숫자 4자리예요.'));
    if (a !== b) return setErr(t('The two PINs are different.', '두 PIN이 서로 달라요.'));
    setBusy(true);
    const e: AccountError | null = await setPin(a);
    setBusy(false);
    if (e) return setErr(e === 'nickname_taken' || e === 'bad_pin' || e === 'offline' ? t(accountErrorText(e, false), accountErrorText(e, true)) : t(accountErrorText('failed', false), accountErrorText('failed', true)));
    close(true);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => close(false)} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <Pressable onPress={() => close(false)} style={{ flex: 1, backgroundColor: 'rgba(20,33,61,0.55)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Pressable testID="pin-sheet" style={{ width: '100%', maxWidth: 360, backgroundColor: C.paper, borderRadius: 28, padding: 22, borderWidth: 3, borderColor: '#FFF', gap: 10 }}>
            <Text style={{ fontSize: 20, fontWeight: '900', color: C.ink, textAlign: 'center' }}>🔐 {change ? t('Change PIN', 'PIN 바꾸기') : t('Keep your progress safe', '내 기록 지키기')}</Text>
            <Text style={{ fontSize: 14, color: C.inkSoft, textAlign: 'center', lineHeight: 20 }}>
              {t('With your nickname and a 4-digit PIN you can bring your progress back on another phone or after reinstalling. No email or password needed.', '닉네임과 숫자 4자리 PIN만 있으면 다른 휴대폰이나 앱을 다시 설치한 뒤에도 기록을 그대로 불러올 수 있어요. 이메일·비밀번호는 필요 없어요.')}
            </Text>
            <View style={{ backgroundColor: '#FFF', borderRadius: 14, paddingVertical: 8, alignItems: 'center' }}>
              <Text style={{ fontSize: 12, color: C.inkSoft, fontWeight: '800' }}>{t('Nickname', '닉네임')}</Text>
              <Text style={{ fontSize: 18, fontWeight: '900', color: C.ink }}>{profile?.nickname}</Text>
            </View>
            <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>{t('New PIN (4 digits)', '새 PIN (숫자 4자리)')}</Text>
            <PinInput testID="pin-a" value={a} onChange={setA} autoFocus />
            <Text style={{ fontSize: 13, fontWeight: '800', color: C.ink }}>{t('Enter it again', '한 번 더 입력')}</Text>
            <PinInput testID="pin-b" value={b} onChange={setB} />
            {err && <Text testID="pin-error" style={{ color: C.red, fontWeight: '800', fontSize: 13, textAlign: 'center' }}>{err}</Text>}
            <Text style={{ fontSize: 11, color: C.inkSoft, textAlign: 'center' }}>{t('Remember the PIN – it cannot be shown again.', 'PIN은 다시 보여 드릴 수 없으니 꼭 기억해 두세요.')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
              <Pressable testID="pin-cancel" onPress={() => close(false)} accessibilityRole="button" style={{ flex: 1, paddingVertical: 13, borderRadius: 999, backgroundColor: '#FFF', borderWidth: 2, borderColor: C.line, alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: C.ink }}>{t('Later', '나중에')}</Text>
              </Pressable>
              <Pressable testID="pin-save" disabled={busy} onPress={save} accessibilityRole="button" style={{ flex: 1, paddingVertical: 13, borderRadius: 999, backgroundColor: busy ? '#9AA8D8' : C.blue, alignItems: 'center' }}>
                <Text style={{ fontSize: 15, fontWeight: '900', color: '#FFF' }}>{busy ? '…' : t('Save PIN', 'PIN 저장')}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
