import { useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from "react-native";
import { LangContext, Text } from "../ui/Text";
import { CountryPicker } from "../ui/CountryPicker";
import { PinInput } from "../ui/PinSheet";
import { getJSON } from "../data/storage";
import {
  LAST_NICK,
  accountErrorText,
  accountsEnabled,
  nicknameStatus,
  type LastNickname,
  type NicknameStatus,
} from "../data/account";
import {
  MONTH_NAMES,
  PARTY_TYPES,
  tr,
  type PartyType,
} from "@kotoventure/shared";
import {
  AVATARS,
  Kachi,
  PartyArt,
  Traveller,
  avatarById,
} from "../art/Characters";
import { useStore } from "../data/store";
import { t } from "../i18n";
import { Btn, Chip, H, P } from "../ui/kit";
import { C, R, shadow } from "../ui/theme";

/** Languages offered at the start. Only fully translated ones can be chosen; others are announced. */
const LANGUAGES: { id: string; label: string; sub: string; ready: boolean }[] =
  [
    { id: "en", label: "English", sub: "English", ready: true },
    { id: "ko", label: "한국어", sub: "Korean", ready: true },
    { id: "ja", label: "日本語", sub: "Japanese", ready: true },
    { id: "zh", label: "简体中文", sub: "Chinese (Simplified)", ready: true },
    {
      id: "zh-TW",
      label: "繁體中文",
      sub: "Chinese (Traditional)",
      ready: false,
    },
    { id: "vi", label: "Tiếng Việt", sub: "Vietnamese", ready: true },
    { id: "th", label: "ภาษาไทย", sub: "Thai", ready: true },
    { id: "id", label: "Bahasa Indonesia", sub: "Indonesian", ready: false },
    { id: "es", label: "Español", sub: "Spanish", ready: true },
    { id: "fr", label: "Français", sub: "French", ready: false },
    { id: "de", label: "Deutsch", sub: "German", ready: false },
  ];

/** Simplest signup: nickname + country → party type → character. No email or password. */
export function Onboarding({ onDone }: { onDone: () => void }) {
  const { signUp, restore } = useStore();
  const [step, setStep] = useState(-1);
  // the nickname used last on this phone, nickname check, and "continue with nickname + PIN"
  const [last, setLast] = useState<LastNickname | null>(null);
  const [nickStatus, setNickStatus] = useState<NicknameStatus>("unknown");
  const [rNick, setRNick] = useState("");
  const [rPin, setRPin] = useState("");
  const [rErr, setRErr] = useState<string | null>(null);
  const [rBusy, setRBusy] = useState(false);
  useEffect(() => {
    getJSON<LastNickname>(LAST_NICK).then(setLast);
  }, []);
  const [lang, setLang] = useState<"en" | "ko" | "ja" | "zh" | "es" | "vi" | "th">("en");
  const [nickname, setNickname] = useState("");
  const [country, setCountry] = useState<string | null>(null);
  const [month, setMonth] = useState(() => new Date().getMonth() + 1);
  const [party, setParty] = useState<PartyType>("solo");
  const [avatar, setAvatar] = useState(AVATARS[0].id);
  const [busy, setBusy] = useState(false);
  const L = t(lang);
  const ko = lang === "ko";
  const lead = avatarById(avatar);

  // is the nickname already protected by someone's PIN?
  useEffect(() => {
    if (!accountsEnabled || !nickname.trim()) return;
    let live = true;
    const h = setTimeout(() => nicknameStatus(nickname).then((st) => live && setNickStatus(st)), 400);
    return () => {
      live = false;
      clearTimeout(h);
    };
  }, [nickname]);
  const taken = !!nickname.trim() && nickStatus === "taken";

  const openRestore = (nick = "") => {
    setRNick(nick);
    setRPin("");
    setRErr(null);
    setStep(9);
  };
  const doRestore = async () => {
    setRBusy(true);
    setRErr(null);
    const e = await restore(rNick, rPin, lang);
    setRBusy(false);
    if (e) return setRErr(accountErrorText(e, ko));
    onDone();
  };

  const finish = async () => {
    setBusy(true);
    await signUp({
      nickname: nickname.trim() || (ko ? "여행자" : "Traveller"),
      country: country ?? "OT",
      party,
      avatar,
      lang,
      month,
    });
    setBusy(false);
    onDone();
  };

  return (
    <LangContext.Provider value={lang}>
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: C.paper }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
          keyboardShouldPersistTaps="handled"
        >
          <View style={{ flexDirection: "row", gap: 6, marginBottom: 18 }}>
            {[-1, 0, 1, 2].map((i) => (
              <View
                key={i}
                style={{
                  flex: 1,
                  height: 6,
                  borderRadius: 3,
                  backgroundColor: i <= step ? C.red : C.line,
                }}
              />
            ))}
          </View>

          {step === -1 && (
            <View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <Kachi size={72} />
                <View
                  style={{
                    flex: 1,
                    backgroundColor: "#FFF",
                    padding: 12,
                    borderRadius: R.m,
                    ...shadow,
                  }}
                >
                  <P>🌐 Choose your language · 언어를 선택하세요</P>
                </View>
              </View>
              {last && (
                <View
                  testID="last-nickname"
                  style={{ marginTop: 16, backgroundColor: "#FFF8E1", borderRadius: R.m, padding: 12, gap: 8, borderLeftWidth: 4, borderLeftColor: C.yellow }}
                >
                  <Text style={{ fontWeight: "800", color: C.ink }}>
                    {ko ? `👋 이 휴대폰에서 전에 쓰던 닉네임: ${last.nickname}` : "👋 Nickname used before on this phone:"}
                    {ko ? "" : ` ${last.nickname}`}
                  </Text>
                  {last.hasPin && accountsEnabled ? (
                    <Btn testID="last-continue" small label={ko ? `${last.nickname}(으)로 이어하기 (PIN 입력)` : "Continue with it (enter PIN)"} onPress={() => openRestore(last.nickname)} />
                  ) : (
                    <>
                      <Text style={{ fontSize: 12, color: C.inkSoft }}>
                        {ko ? "PIN을 정하지 않아서 이전 기록은 불러올 수 없어요. 같은 닉네임으로 새로 시작할 수 있어요." : "It had no PIN, so its progress cannot be brought back. You can start again with the same nickname."}
                      </Text>
                      <Btn testID="last-reuse" small kind="ghost" label={ko ? "이 닉네임으로 새로 시작" : "Start again with this nickname"} onPress={() => { setNickname(last.nickname); setStep(0); }} />
                    </>
                  )}
                </View>
              )}
              {accountsEnabled && (
                <Pressable
                  testID="restore-open"
                  onPress={() => openRestore(last?.hasPin ? last.nickname : "")}
                  accessibilityRole="button"
                  style={{ marginTop: 14, alignSelf: "center", paddingVertical: 8, paddingHorizontal: 14 }}
                >
                  <Text style={{ color: C.blue, fontWeight: "900", fontSize: 15, textDecorationLine: "underline" }}>
                    🔑 {ko ? "이미 쓰던 닉네임이 있어요 (닉네임 + PIN으로 이어하기)" : "I already have a nickname (continue with nickname + PIN)"}
                  </Text>
                </Pressable>
              )}
              <View style={{ gap: 8, marginTop: 18 }}>
                {LANGUAGES.map((l) => {
                  const active = l.ready && lang === l.id;
                  return (
                    <Pressable
                      key={l.id}
                      testID={`lang-${l.id}`}
                      disabled={!l.ready}
                      onPress={() =>
                        setLang(l.id as "en" | "ko" | "ja" | "zh" | "es" | "vi" | "th")
                      }
                      accessibilityRole="button"
                      accessibilityState={{
                        selected: active,
                        disabled: !l.ready,
                      }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        backgroundColor: "#FFF",
                        borderRadius: R.m,
                        paddingVertical: 12,
                        paddingHorizontal: 14,
                        borderWidth: 3,
                        borderColor: active ? C.red : "transparent",
                        opacity: l.ready ? 1 : 0.45,
                        ...shadow,
                      }}
                    >
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{
                            fontWeight: "900",
                            fontSize: 17,
                            color: C.ink,
                          }}
                        >
                          {l.label}
                        </Text>
                        <Text style={{ color: C.inkSoft, fontSize: 12 }}>
                          {l.sub}
                        </Text>
                      </View>
                      <Text
                        style={{
                          fontWeight: "900",
                          color: active ? C.red : C.inkSoft,
                        }}
                      >
                        {l.ready
                          ? active
                            ? "✓"
                            : ""
                          : "Coming soon · 준비 중"}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <P dim style={{ fontSize: 12, marginTop: 10 }}>
                You can change the language later in the ‘Me’ tab. · 언어는
                나중에 ‘내 정보’ 탭에서 바꿀 수 있어요.
              </P>
              <Btn
                testID="lang-next"
                label={L.next}
                style={{ marginTop: 20 }}
                onPress={() => setStep(0)}
              />
            </View>
          )}

          {step === 9 && (
            <View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                <Kachi size={72} />
                <View style={{ flex: 1, backgroundColor: "#FFF", padding: 12, borderRadius: R.m, ...shadow }}>
                  <P>
                    {ko
                      ? "다시 만나 반가워요! 닉네임과 PIN을 넣으면 기록을 이 휴대폰으로 가져올게요."
                      : "Welcome back! Enter your nickname and PIN and I'll bring your progress to this phone."}
                  </P>
                </View>
              </View>
              <H style={{ marginTop: 24 }}>{L.nickname}</H>
              <TextInput
                testID="restore-nickname"
                value={rNick}
                onChangeText={setRNick}
                maxLength={20}
                autoCapitalize="none"
                style={{ marginTop: 8, backgroundColor: "#FFF", borderRadius: R.m, padding: 14, fontSize: 17, fontFamily: "Pretendard-Regular", borderWidth: 2, borderColor: C.line }}
              />
              <H style={{ marginTop: 18 }}>{ko ? "PIN (숫자 4자리)" : "PIN (4 digits)"}</H>
              <View style={{ marginTop: 8 }}>
                <PinInput testID="restore-pin" value={rPin} onChange={setRPin} />
              </View>
              {rErr && (
                <Text testID="restore-error" style={{ color: C.red, fontWeight: "800", marginTop: 10, textAlign: "center" }}>
                  {rErr}
                </Text>
              )}
              <P dim style={{ fontSize: 12, marginTop: 10 }}>
                {ko
                  ? "PIN은 ‘내 정보 → 내 기록 지키기’에서 정한 숫자예요. PIN이 없던 기록은 불러올 수 없어요."
                  : "The PIN is the number you set in ‘Me → Keep your progress safe’. Progress without a PIN cannot be brought back."}
              </P>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 22 }}>
                <Btn label={L.back} kind="ghost" style={{ flex: 1 }} onPress={() => setStep(-1)} />
                <Btn
                  testID="restore-go"
                  label={rBusy ? "…" : ko ? "이어하기" : "Continue"}
                  style={{ flex: 2 }}
                  disabled={rBusy || !rNick.trim() || rPin.length !== 4}
                  onPress={doRestore}
                />
              </View>
            </View>
          )}

          {step === 0 && (
            <View>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 12 }}
              >
                <Kachi size={72} />
                <View
                  style={{
                    flex: 1,
                    backgroundColor: "#FFF",
                    padding: 12,
                    borderRadius: R.m,
                    ...shadow,
                  }}
                >
                  <P>
                    {ko
                      ? "안녕하세요! 저는 까치예요. 여행 가이드를 맡을게요. 어떻게 불러 드릴까요?"
                      : "Annyeong! I'm Kachi, your magpie guide. What should I call you?"}
                  </P>
                </View>
              </View>
              <H style={{ marginTop: 24 }}>{L.nickname}</H>
              <TextInput
                value={nickname}
                onChangeText={setNickname}
                placeholder={ko ? "예: 김여행" : "e.g. Aussie Kim"}
                maxLength={20}
                style={{
                  marginTop: 8,
                  backgroundColor: "#FFF",
                  borderRadius: R.m,
                  padding: 14,
                  fontSize: 17,
                  fontFamily: 'Pretendard-Regular',
                  borderWidth: 2,
                  borderColor: C.line,
                }}
                returnKeyType="next"
              />
              {taken && (
                <View testID="nickname-taken" style={{ marginTop: 8, backgroundColor: "#FDECEC", borderRadius: R.m, padding: 10, gap: 6 }}>
                  <Text style={{ color: C.red, fontWeight: "800", fontSize: 13 }}>
                    {ko
                      ? "이미 PIN으로 보호된 닉네임이에요. 다른 닉네임을 쓰거나, 본인이라면 이어하기를 눌러 주세요."
                      : "This nickname is already protected by someone's PIN. Pick another one – or, if it's yours, continue with your PIN."}
                  </Text>
                  <Btn small kind="ghost" label={ko ? "🔑 이 닉네임으로 이어하기" : "🔑 Continue with this nickname"} onPress={() => openRestore(nickname)} />
                </View>
              )}
              <H style={{ marginTop: 22 }}>{L.country}</H>
              <CountryPicker value={country} onChange={setCountry} lang={lang} />
              <H style={{ marginTop: 22 }}>
                {ko ? "언제 한국에 가나요?" : "When are you visiting Korea?"}
              </H>
              <P dim style={{ fontSize: 13, marginTop: 2 }}>
                {ko
                  ? "여행하는 달의 날씨·명절 카드를 미션에서 알려 드려요."
                  : "Missions will show the weather and holiday cards for your travel month."}
              </P>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  gap: 8,
                  marginTop: 10,
                }}
              >
                {MONTH_NAMES.map((m, i) => (
                  <Chip
                    key={m.en}
                    testID={`month-${i + 1}`}
                    label={`${m.icon} ${ko ? m.ko : m.en.slice(0, 3)}`}
                    active={month === i + 1}
                    onPress={() => setMonth(i + 1)}
                    color={C.green}
                  />
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 28 }}>
                <Btn
                  label={L.back}
                  kind="ghost"
                  style={{ flex: 1 }}
                  onPress={() => setStep(-1)}
                />
                <Btn
                  testID="profile-next"
                  label={L.next}
                  style={{ flex: 2 }}
                  disabled={!country || taken}
                  onPress={() => setStep(1)}
                />
              </View>
              {!country && (
                <P dim style={{ fontSize: 12, marginTop: 6, textAlign: "right" }}>
                  {ko ? "나라를 선택하면 다음으로 넘어갈 수 있어요." : "Choose your country to continue."}
                </P>
              )}
            </View>
          )}

          {step === 1 && (
            <View>
              <H>{L.whoTravels}</H>
              <P dim style={{ marginTop: 4 }}>
                {ko
                  ? "여행 스타일에 맞는 미션을 추천해 드려요."
                  : "We'll recommend missions that fit your travel style."}
              </P>
              <View style={{ gap: 12, marginTop: 16 }}>
                {PARTY_TYPES.map((pt) => {
                  const active = party === pt.id;
                  return (
                    <Pressable
                      key={pt.id}
                      onPress={() => setParty(pt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        backgroundColor: "#FFF",
                        borderRadius: R.l,
                        padding: 10,
                        borderWidth: 3,
                        borderColor: active ? C.red : "transparent",
                        ...shadow,
                      }}
                    >
                      <PartyArt party={pt.id} lead={lead} size={130} />
                      <View style={{ flex: 1, marginLeft: 8 }}>
                        <H size={18}>
                          {tr(pt.name, lang)}{" "}
                          <Text style={{ color: C.inkSoft, fontSize: 14 }}>
                            · {tr(pt.name, ko ? "en" : "ko")}
                          </Text>
                        </H>
                        <P dim>{tr(pt.desc, lang)}</P>
                        <Text
                          style={{
                            color: C.inkSoft,
                            fontWeight: "800",
                            marginTop: 2,
                          }}
                        >
                          👥 {pt.size}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 24 }}>
                <Btn
                  label={L.back}
                  kind="ghost"
                  style={{ flex: 1 }}
                  onPress={() => setStep(0)}
                />
                <Btn
                  label={L.next}
                  style={{ flex: 2 }}
                  onPress={() => setStep(2)}
                />
              </View>
            </View>
          )}

          {step === 2 && (
            <View>
              <H>{L.pickCharacter}</H>
              <View style={{ alignItems: "center", marginVertical: 10 }}>
                <Traveller a={lead} size={120} wave />
                <H size={20}>{lead.name}</H>
              </View>
              <View
                style={{
                  flexDirection: "row",
                  flexWrap: "wrap",
                  justifyContent: "center",
                  gap: 10,
                }}
              >
                {AVATARS.map((a) => (
                  <Pressable
                    key={a.id}
                    onPress={() => setAvatar(a.id)}
                    accessibilityRole="button"
                    accessibilityLabel={a.name}
                    style={{
                      backgroundColor: "#FFF",
                      borderRadius: R.m,
                      padding: 4,
                      borderWidth: 3,
                      borderColor: avatar === a.id ? C.red : "transparent",
                      ...shadow,
                    }}
                  >
                    <Traveller a={a} size={58} />
                  </Pressable>
                ))}
              </View>
              <View style={{ flexDirection: "row", gap: 10, marginTop: 24 }}>
                <Btn
                  label={L.back}
                  kind="ghost"
                  style={{ flex: 1 }}
                  onPress={() => setStep(1)}
                />
                <Btn
                  label={busy ? "…" : L.letsGo}
                  style={{ flex: 2 }}
                  onPress={finish}
                  disabled={busy}
                />
              </View>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </LangContext.Provider>
  );
}
