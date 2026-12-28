import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  SEED_BUNDLE,
  buildTrip,
  type TripSpec,
  type ContentBundle,
  type Course,
  type CourseProgress,
  type PartyType,
  type Product,
  withRouteSpots,
  withEntryRoute,
  withStayMoves,
  type LastRun,
  type RunStats,
  type RouteSpot,
} from '@kotoventure/shared';
import { loadContent } from './content';
import { LangContext } from '../ui/Text';
import { buyProduct } from './purchases';
import { dropKey, getJSON, setJSON } from './storage';
import { supabase } from './supabase';
import { LAST_NICK, changeNicknameOnServer, deviceId, restoreOnServer, setPinOnServer, type AccountError, type LastNickname } from './account';

export interface Profile {
  id: string;
  nickname: string;
  country: string;
  party: PartyType;
  avatar: string;
  /** ja/zh/es/vi/th are translated at runtime from English (shared/src/i18n) */
  lang: 'en' | 'ko' | 'ja' | 'zh' | 'es' | 'vi' | 'th';
  /** month of the planned trip (1–12): seasonal knowledge cards and weather follow it */
  month?: number;
  /** guide = instant feedback; real = results revealed in a nightly summary */
  mode?: 'guide' | 'real';
  /** nickname + PIN protect the progress (can be restored on another phone) */
  hasPin?: boolean;
}

interface State {
  ready: boolean;
  content: ContentBundle;
  profile: Profile | null;
  progress: Record<string, CourseProgress>;
  entitlements: string[];
  /** trips the player planned themselves (built into playable courses) */
  trips: TripSpec[];
  /** spots the player saved ("want to go") */
  savedSpots: string[];
  /** Kachi's picks the player added to a mission route: courseId → picks */
  routeSpots: Record<string, RouteSpot[]>;
  /** how the player arrives for regional missions: courseId → entry route id */
  entryRoutes: Record<string, string>;
}

interface Api extends State {
  toggleSpot(id: string): void;
  /** add a pick to a mission on a day (day 0 removes it) */
  setRouteSpot(courseId: string, spotId: string, day: number): void;
  setEntryRoute(courseId: string, routeId: string): void;
  saveTrip(t: TripSpec): void;
  deleteTrip(id: string): void;
  signUp(p: Omit<Profile, 'id' | 'lang'> & { lang?: Profile['lang'] }): Promise<void>;
  updateProfile(patch: Partial<Profile>): void;
  saveProgress(p: CourseProgress): void;
  resetProgress(courseId?: string): void;
  isUnlocked(c: Course): boolean;
  productFor(c: Course): Product | undefined;
  purchase(p: Product): Promise<boolean>;
  collectedCards: Set<string>;
  signOut(): Promise<void>;
  /** bring a PIN-protected account to this phone (nickname + PIN) */
  restore(nickname: string, pin: string, lang: Profile['lang']): Promise<AccountError | null>;
  /** set or change the PIN (claims the nickname) */
  setPin(pin: string): Promise<AccountError | null>;
  /** change the nickname (checked against PIN-protected nicknames) */
  rename(nickname: string): Promise<AccountError | null>;
}

const K = { profile: 'kv.profile', progress: 'kv.progress', ent: 'kv.entitlements', trips: 'kv.trips', spots: 'kv.savedSpots', route: 'kv.routeSpots', entry: 'kv.entryRoutes' };
const Ctx = createContext<Api | null>(null);

const localId = () => 'local-' + Math.random().toString(36).slice(2, 10);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [s, setS] = useState<State>({ ready: false, content: SEED_BUNDLE, profile: null, progress: {}, entitlements: ['app_base'], trips: [], savedSpots: [], routeSpots: {}, entryRoutes: {} });

  /** pull progress & purchases from the server (other device / reinstall / restored account) */
  const syncRemote = useCallback(async (profile: Profile) => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    const [ents, prog, me] = await Promise.all([
      supabase.from('entitlements').select('product_id'),
      supabase.from('progress').select('*'),
      supabase.from('profiles').select('has_pin').eq('id', profile.id).maybeSingle(),
    ]);
    // the PIN may have been set on another phone (or the column is missing on older servers)
    const hasPin = !!(me.data as { has_pin?: boolean } | null)?.has_pin;
    if (hasPin !== !!profile.hasPin && !me.error)
      setS((x) => {
        if (!x.profile) return x;
        const p2 = { ...x.profile, hasPin };
        setJSON(K.profile, p2);
        return { ...x, profile: p2 };
      });
    setS((x) => {
      const merged = { ...x.progress };
      for (const r of prog.data ?? []) {
        const local = merged[r.course_id];
        // keep whichever copy went further (other device / reinstall)
        const remoteAhead = (r.best_score ?? 0) > (local?.bestScore ?? 0) || (!!r.completed_at && !local?.completedAt);
        if (!local || remoteAhead) {
          merged[r.course_id] = {
            courseId: r.course_id,
            ...unpackStats(r.stats, r.course_version),
            sceneIndex: r.scene_index,
            stepIndex: r.step_index,
            cards: r.cards,
            phrases: r.phrases,
            completedAt: r.completed_at ?? undefined,
            bestScore: r.best_score ?? undefined,
            plays: r.plays,
          };
        }
      }
      const remoteEnt = (ents.data ?? []).map((e: any) => e.product_id);
      return { ...x, progress: merged, entitlements: Array.from(new Set([...x.entitlements, ...remoteEnt])) };
    });
    supabase.from('profiles').update({ last_seen_at: new Date().toISOString() }).eq('id', profile.id).then(() => {});
    deviceId().then((device_id) => supabase?.from('profiles').update({ device_id }).eq('id', profile.id).then(() => {}));
  }, []);

  /* boot: cached content + local profile, then remote sync */
  useEffect(() => {
    (async () => {
      const content = await loadContent((fresh) => setS((x) => ({ ...x, content: fresh })));
      const profile = await getJSON<Profile>(K.profile);
      const progress = (await getJSON<Record<string, CourseProgress>>(K.progress)) ?? {};
      const ent = (await getJSON<string[]>(K.ent)) ?? ['app_base'];
      const trips = (await getJSON<TripSpec[]>(K.trips)) ?? [];
      const savedSpots = (await getJSON<string[]>(K.spots)) ?? [];
      const routeSpots = (await getJSON<Record<string, RouteSpot[]>>(K.route)) ?? {};
      const entryRoutes = (await getJSON<Record<string, string>>(K.entry)) ?? {};
      setS({ ready: true, content, profile, progress, entitlements: ent, trips, savedSpots, routeSpots, entryRoutes });

      if (profile) await syncRemote(profile);
    })();
  }, [syncRemote]);

  const signUp = useCallback(async ({ lang = 'en', ...p }: Omit<Profile, 'id' | 'lang'> & { lang?: Profile['lang'] }) => {
    let id = localId();
    if (supabase) {
      // Simplest possible signup: anonymous account + nickname/country/party as metadata.
      const { data, error } = await supabase.auth.signInAnonymously({
        options: { data: { nickname: p.nickname, country: p.country, party_type: p.party, avatar: p.avatar } },
      });
      if (!error && data.user) {
        id = data.user.id;
        const uid = id;
        deviceId().then((device_id) => supabase?.from('profiles').update({ device_id }).eq('id', uid).then(() => {}));
      } else console.warn('[auth] anonymous sign-in failed, continuing offline', error);
    }
    const profile: Profile = { ...p, id, lang };
    await setJSON(K.profile, profile);
    setS((x) => ({ ...x, profile }));
  }, []);

  const updateProfile = useCallback((patch: Partial<Profile>) => {
    setS((x) => {
      if (!x.profile) return x;
      const profile = { ...x.profile, ...patch };
      setJSON(K.profile, profile);
      if (supabase && !profile.id.startsWith('local-')) {
        supabase
          .from('profiles')
          .update({ nickname: profile.nickname, country: profile.country, party_type: profile.party, avatar: profile.avatar })
          .eq('id', profile.id)
          .then(() => {});
      }
      return { ...x, profile };
    });
  }, []);

  const saveProgress = useCallback((p: CourseProgress) => {
    setS((x) => {
      const progress = { ...x.progress, [p.courseId]: p };
      setJSON(K.progress, progress);
      if (supabase && x.profile && !x.profile.id.startsWith('local-') && !p.courseId.startsWith('my-')) {
        supabase
          .from('progress')
          .upsert({
            user_id: x.profile.id,
            course_id: p.courseId,
            // the column is an integer; route / added-pick variants keep their exact version in stats
            course_version: Math.floor(p.courseVersion),
            scene_index: p.sceneIndex,
            step_index: p.stepIndex,
            stats: { ...p.stats, _v: p.courseVersion, ...(p.last ? { _last: p.last } : {}) },
            cards: p.cards,
            phrases: p.phrases,
            best_score: p.bestScore ?? null,
            plays: p.plays,
            completed_at: p.completedAt ?? null,
          })
          .then(({ error }) => error && console.warn('[progress] sync failed', error.message));
      }
      return { ...x, progress };
    });
  }, []);

  const resetProgress = useCallback((courseId?: string) => {
    setS((x) => {
      const progress = courseId ? Object.fromEntries(Object.entries(x.progress).filter(([k]) => k !== courseId)) : {};
      setJSON(K.progress, progress);
      return { ...x, progress };
    });
  }, []);

  const productFor = useCallback((c: Course) => s.content.products.find((p) => p.id === c.productId), [s.content.products]);

  const isUnlocked = useCallback(
    (c: Course) => c.access === 'base' || (!!c.productId && s.entitlements.includes(c.productId)),
    [s.entitlements],
  );

  const purchase = useCallback(async (p: Product) => {
    const ok = await buyProduct(p);
    if (ok) {
      setS((x) => {
        const entitlements = Array.from(new Set([...x.entitlements, p.id]));
        setJSON(K.ent, entitlements);
        return { ...x, entitlements };
      });
    }
    return ok;
  }, []);

  const signOut = useCallback(async () => {
    const me = s.profile;
    if (me) await setJSON(LAST_NICK, { nickname: me.nickname, hasPin: !!me.hasPin } satisfies LastNickname);
    if (supabase) await supabase.auth.signOut();
    await Promise.all([dropKey(K.profile), dropKey(K.progress), dropKey(K.ent), dropKey(K.trips)]);
    setS((x) => ({ ...x, profile: null, progress: {}, entitlements: ['app_base'], trips: [] }));
  }, [s.profile]);

  const restore = useCallback(
    async (nickname: string, pin: string, lang: Profile['lang']): Promise<AccountError | null> => {
      if (!supabase) return 'offline';
      // a fresh anonymous session on this phone receives the restored account
      const { data: sess } = await supabase.auth.getSession();
      let uid = sess.session?.user.id;
      if (!uid) {
        const { data, error } = await supabase.auth.signInAnonymously();
        if (error || !data.user) return 'failed';
        uid = data.user.id;
      }
      const r = await restoreOnServer(nickname, pin);
      if (typeof r === 'string') return r;
      const profile: Profile = {
        id: uid,
        nickname: r.nickname,
        country: r.country ?? 'OT',
        party: (r.party as PartyType) ?? 'solo',
        avatar: r.avatar ?? 'alex',
        lang,
        hasPin: true,
      };
      await setJSON(K.profile, profile);
      setS((x) => ({ ...x, profile }));
      await syncRemote(profile);
      return null;
    },
    [syncRemote],
  );

  const setPin = useCallback(async (pin: string) => {
    const e = await setPinOnServer(pin);
    if (!e)
      setS((x) => {
        if (!x.profile) return x;
        const profile = { ...x.profile, hasPin: true };
        setJSON(K.profile, profile);
        return { ...x, profile };
      });
    return e;
  }, []);

  const rename = useCallback(async (nickname: string) => {
    const n = nickname.trim();
    if (!n || n.length > 20) return 'bad_nickname' as const;
    const e = s.profile && !s.profile.id.startsWith('local-') ? await changeNicknameOnServer(n) : null;
    if (!e)
      setS((x) => {
        if (!x.profile) return x;
        const profile = { ...x.profile, nickname: n };
        setJSON(K.profile, profile);
        return { ...x, profile };
      });
    return e;
  }, [s.profile]);

  const saveTrip = useCallback((t: TripSpec) => {
    setS((x) => {
      const trips = [t, ...x.trips.filter((y) => y.id !== t.id)];
      setJSON(K.trips, trips);
      return { ...x, trips };
    });
  }, []);
  const deleteTrip = useCallback((id: string) => {
    setS((x) => {
      const trips = x.trips.filter((y) => y.id !== id);
      setJSON(K.trips, trips);
      const progress = Object.fromEntries(Object.entries(x.progress).filter(([k]) => k !== id));
      setJSON(K.progress, progress);
      return { ...x, trips, progress };
    });
  }, []);

  // the player's own trips are built into courses and listed with the others
  const tripCourses = useMemo(() => s.trips.map((t, i) => buildTrip(t, 1000 + i)).filter((c): c is Course => !!c), [s.trips]);
  const content = useMemo(() => {
    const all = tripCourses.length ? [...s.content.courses, ...tripCourses] : s.content.courses;
    // picks the player added to a route become extra scenes of that mission
    const courses = all.map((c0) => {
      // the chosen way in (regional missions), then the picks the player added
      const c = s.entryRoutes[c0.id] ? withEntryRoute(c0, s.entryRoutes[c0.id]) : c0;
      const c2 = s.routeSpots[c.id]?.length ? withRouteSpots(c, s.routeSpots[c.id], s.content.spots) : c;
      // lodging → next place moves take the time and fare of their suggested public-transport way
      return withStayMoves(c2, s.entryRoutes[c0.id]);
    });
    return { ...s.content, courses };
  }, [s.content, tripCourses, s.routeSpots, s.entryRoutes]);

  const setEntryRoute = useCallback((courseId: string, routeId: string) => {
    setS((x) => {
      const entryRoutes = { ...x.entryRoutes, [courseId]: routeId };
      setJSON(K.entry, entryRoutes);
      return { ...x, entryRoutes };
    });
  }, []);

  const toggleSpot = useCallback((id: string) => {
    setS((x) => {
      const savedSpots = x.savedSpots.includes(id) ? x.savedSpots.filter((y) => y !== id) : [...x.savedSpots, id];
      setJSON(K.spots, savedSpots);
      return { ...x, savedSpots };
    });
  }, []);

  const setRouteSpot = useCallback((courseId: string, spotId: string, day: number) => {
    setS((x) => {
      const cur = (x.routeSpots[courseId] ?? []).filter((r) => r.spotId !== spotId);
      const next = day > 0 ? [...cur, { spotId, day }] : cur;
      const routeSpots = { ...x.routeSpots, [courseId]: next };
      setJSON(K.route, routeSpots);
      return { ...x, routeSpots };
    });
  }, []);

  const collectedCards = useMemo(() => new Set(Object.values(s.progress).flatMap((p) => p.cards)), [s.progress]);

  const api: Api = { ...s, content, toggleSpot, setRouteSpot, setEntryRoute, saveTrip, deleteTrip, signUp, updateProfile, saveProgress, resetProgress, isUnlocked, productFor, purchase, collectedCards, signOut, restore, setPin, rename };
  return (
    <Ctx.Provider value={api}>
      <LangContext.Provider value={s.profile?.lang ?? 'en'}>{children}</LangContext.Provider>
    </Ctx.Provider>
  );
}

/** Server rows keep the exact course version and the last finished run inside the stats JSON. */
function unpackStats(raw: any, column: number): Pick<CourseProgress, 'stats' | 'courseVersion' | 'last'> {
  const { _v, _last, ...stats } = raw ?? {};
  return { stats: stats as RunStats, courseVersion: typeof _v === 'number' ? _v : column, ...(_last ? { last: _last as LastRun } : {}) };
}

export function useStore() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useStore outside StoreProvider');
  return v;
}
