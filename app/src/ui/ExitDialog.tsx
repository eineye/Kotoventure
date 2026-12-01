import { useEffect, useState } from 'react';
import { Animated, BackHandler, Modal, Pressable, View } from 'react-native';
import { translateText } from '@kotoventure/shared';
import { Kachi } from '../art/Characters';
import { onExitRequest } from './exit';
import { Text } from './Text';
import { C } from './theme';

/** The "close the app?" question as a rounded card in the app's style (Kachi, pill buttons). */
export function ExitDialog() {
  const [lang, setLang] = useState<string | undefined>();
  const [open, setOpen] = useState(false);
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    onExitRequest((l) => {
      setLang(l);
      setOpen(true);
    });
    return () => onExitRequest(null);
  }, []);
  useEffect(() => {
    if (open) {
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 7, tension: 90 }).start();
    }
  }, [open, pop]);

  const t = (en: string, ko: string) => (lang === 'ko' ? ko : lang && lang !== 'en' ? translateText(en, lang) : en);
  const close = () => setOpen(false);
  const exit = () => {
    setOpen(false);
    BackHandler.exitApp();
  };

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={close} statusBarTranslucent>
      <Pressable testID="exit-backdrop" onPress={close} style={{ flex: 1, backgroundColor: 'rgba(20,33,61,0.55)', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <Animated.View
          style={{ width: '100%', maxWidth: 340, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }], opacity: pop }}
        >
          {/* stop taps on the card from closing it */}
          <Pressable testID="exit-dialog" accessibilityViewIsModal style={{ backgroundColor: C.paper, borderRadius: 28, paddingTop: 56, paddingHorizontal: 22, paddingBottom: 20, alignItems: 'center', borderWidth: 3, borderColor: '#FFF', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}>
            {/* Kachi peeking over the top edge */}
            <View style={{ position: 'absolute', top: -44, width: 88, height: 88, borderRadius: 44, backgroundColor: '#FFF', borderWidth: 4, borderColor: C.yellow, alignItems: 'center', justifyContent: 'center' }}>
              <Kachi size={64} />
            </View>
            <Text style={{ fontSize: 20, fontWeight: '900', color: C.ink, textAlign: 'center' }}>{t('Exit app', '앱 종료')}</Text>
            <Text style={{ fontSize: 15, color: C.inkSoft, textAlign: 'center', marginTop: 8, lineHeight: 22 }}>{t('Do you want to close the app?', '앱을 종료할까요?')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 22, alignSelf: 'stretch' }}>
              <Pressable
                testID="exit-no"
                onPress={close}
                accessibilityRole="button"
                style={({ pressed }) => ({ flex: 1, paddingVertical: 14, borderRadius: 999, backgroundColor: pressed ? '#E4EAF6' : '#FFF', borderWidth: 2, borderColor: C.line, alignItems: 'center' })}
              >
                <Text style={{ fontSize: 16, fontWeight: '900', color: C.ink }}>{t('No', '아니오')}</Text>
              </Pressable>
              <Pressable
                testID="exit-yes"
                onPress={exit}
                accessibilityRole="button"
                style={({ pressed }) => ({ flex: 1, paddingVertical: 14, borderRadius: 999, backgroundColor: pressed ? '#C42E31' : C.red, alignItems: 'center', borderWidth: 2, borderColor: pressed ? '#C42E31' : C.red })}
              >
                <Text style={{ fontSize: 16, fontWeight: '900', color: '#FFF' }}>{t('Yes', '예')}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}
