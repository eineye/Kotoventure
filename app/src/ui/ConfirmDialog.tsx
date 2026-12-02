import { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, View } from 'react-native';
import { Kachi } from '../art/Characters';
import { onAsk, type AskOptions } from './confirm';
import { Text } from './Text';
import { C } from './theme';

/** Yes/no questions (exit, sign out, reset…) as a rounded card in the app's style – Kachi and pill buttons. */
export function ConfirmDialog() {
  const [q, setQ] = useState<{ o: AskOptions; done: (yes: boolean) => void } | null>(null);
  const [pop] = useState(() => new Animated.Value(0));

  useEffect(() => {
    onAsk((o, done) => setQ({ o, done }));
    return () => onAsk(null);
  }, []);
  useEffect(() => {
    if (q) {
      pop.setValue(0);
      Animated.spring(pop, { toValue: 1, useNativeDriver: true, friction: 7, tension: 90 }).start();
    }
  }, [q, pop]);

  const answer = (yes: boolean) => {
    q?.done(yes);
    setQ(null);
  };
  const o = q?.o;
  const danger = o?.danger !== false;

  return (
    <Modal visible={!!q} transparent animationType="fade" onRequestClose={() => answer(false)} statusBarTranslucent>
      <Pressable testID="confirm-backdrop" onPress={() => answer(false)} style={{ flex: 1, backgroundColor: 'rgba(20,33,61,0.55)', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
        <Animated.View style={{ width: '100%', maxWidth: 340, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }], opacity: pop }}>
          {/* taps on the card don't close it */}
          <Pressable testID="confirm-dialog" accessibilityViewIsModal style={{ backgroundColor: C.paper, borderRadius: 28, paddingTop: 56, paddingHorizontal: 22, paddingBottom: 20, alignItems: 'center', borderWidth: 3, borderColor: '#FFF', shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 24, shadowOffset: { width: 0, height: 12 }, elevation: 12 }}>
            <View style={{ position: 'absolute', top: -44, width: 88, height: 88, borderRadius: 44, backgroundColor: '#FFF', borderWidth: 4, borderColor: C.yellow, alignItems: 'center', justifyContent: 'center' }}>
              <Kachi size={64} />
            </View>
            <Text style={{ fontSize: 20, fontWeight: '900', color: C.ink, textAlign: 'center' }}>{o?.title}</Text>
            <Text style={{ fontSize: 15, color: C.inkSoft, textAlign: 'center', marginTop: 8, lineHeight: 22 }}>{o?.message}</Text>
            {o?.extra && (
              <Pressable
                testID="confirm-extra"
                onPress={() => {
                  const go = o.extra!.onPress;
                  answer(false);
                  go();
                }}
                accessibilityRole="button"
                style={({ pressed }) => ({ marginTop: 16, alignSelf: 'stretch', paddingVertical: 12, borderRadius: 999, backgroundColor: pressed ? '#1A3FB0' : C.blue, alignItems: 'center' })}
              >
                <Text style={{ fontSize: 15, fontWeight: '900', color: '#FFF' }}>{o.extra.label}</Text>
              </Pressable>
            )}
            <View style={{ flexDirection: 'row', gap: 10, marginTop: o?.extra ? 10 : 22, alignSelf: 'stretch' }}>
              <Pressable
                testID="confirm-no"
                onPress={() => answer(false)}
                accessibilityRole="button"
                style={({ pressed }) => ({ flex: 1, paddingVertical: 14, borderRadius: 999, backgroundColor: pressed ? '#E4EAF6' : '#FFF', borderWidth: 2, borderColor: C.line, alignItems: 'center' })}
              >
                <Text style={{ fontSize: 16, fontWeight: '900', color: C.ink }}>{o?.no}</Text>
              </Pressable>
              <Pressable
                testID="confirm-yes"
                onPress={() => answer(true)}
                accessibilityRole="button"
                style={({ pressed }) => {
                  const bg = danger ? (pressed ? '#C42E31' : C.red) : pressed ? '#1A3FB0' : C.blue;
                  return { flex: 1, paddingVertical: 14, borderRadius: 999, backgroundColor: bg, alignItems: 'center', borderWidth: 2, borderColor: bg };
                }}
              >
                <Text style={{ fontSize: 16, fontWeight: '900', color: '#FFF' }}>{o?.yes}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Animated.View>
      </Pressable>
    </Modal>
  );
}
