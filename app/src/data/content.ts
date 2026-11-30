import { SEED_BUNDLE, type ContentBundle, type Course, type Scene } from '@kotoventure/shared';
import { supabase } from './supabase';
import { getJSON, setJSON } from './storage';

const CACHE_KEY = 'kv.content.v1';

/* DB row → domain mappers (snake_case → camelCase) */
const toCourse = (r: any, scenes: any[]): Course => ({
  id: r.id,
  categoryId: r.category_id,
  area: r.area ?? undefined,
  title: r.title,
  subtitle: r.subtitle,
  description: r.description,
  region: r.region,
  entry: r.entry,
  exit: r.exit,
  nights: r.nights,
  days: r.days,
  difficulty: r.difficulty,
  partyFit: r.party_fit,
  partyTips: r.party_tips ?? {},
  startBudget: r.start_budget,
  coverBg: r.cover_bg,
  access: r.access,
  productId: r.product_id ?? undefined,
  isPublished: r.is_published,
  version: r.version,
  sortOrder: r.sort_order,
  ...(r.season ? { season: r.season } : {}),
  ...(r.routes ? { routes: r.routes } : {}),
  scenes: scenes
    .filter((s) => s.course_id === r.id)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s): Scene => ({ id: s.id, day: s.day, title: s.title, location: s.location, bg: s.bg, steps: s.steps, ...(s.est ? { est: s.est } : {}), ...(s.requires ? { requires: s.requires } : {}), ...(s.photo ? { photo: s.photo } : {}) })),
});

async function fetchRemote(): Promise<ContentBundle> {
  const db = supabase!;
  const [cats, cards, courses, scenes, products, config, spots, treks] = await Promise.all([
    db.from('categories').select('*').order('sort_order'),
    db.from('cards').select('*'),
    db.from('courses').select('*').order('sort_order'),
    db.from('scenes').select('*'),
    db.from('products').select('*'),
    db.from('app_config').select('*').eq('key', 'main').maybeSingle(),
    db.from('spots').select('data').eq('status', 'published'),
    db.from('treks').select('data').eq('status', 'published'),
  ]);
  const err = cats.error || cards.error || courses.error || scenes.error || products.error;
  if (err) throw err;
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    categories: cats.data!.map((c: any) => ({ id: c.id, name: c.name, icon: c.icon, color: c.color, sortOrder: c.sort_order, isActive: c.is_active })),
    cards: cards.data!.map((c: any) => ({ id: c.id, topic: c.topic, title: c.title, body: c.body, prop: c.prop ?? undefined, phrase: c.phrase ?? undefined, tips: c.tips ?? [] })),
    courses: courses.data!.map((r: any) => toCourse(r, scenes.data!)),
    products: products.data!.map((p: any) => ({
      id: p.id,
      type: p.type,
      title: p.title,
      priceUsd: Number(p.price_usd),
      iosProductId: p.ios_product_id,
      androidProductId: p.android_product_id,
      courseIds: p.course_ids,
      isActive: p.is_active,
    })),
    config: config.data?.value ?? SEED_BUNDLE.config,
    // older databases have no spots table yet → keep the bundled picks
    spots: spots.error ? undefined : (spots.data ?? []).map((r: any) => r.data),
    treks: treks.error ? undefined : (treks.data ?? []).map((r: any) => r.data),
  };
}

/**
 * Older servers don't store scene timings (est), conditions (requires), photo queries, the season or
 * entry routes (before the 20261130 migration). Take them from the bundled copy of the same course,
 * scene by scene, so a server copy plays exactly like the app's.
 */
function backfill(c: Course, local: Course): Course {
  const byId = new Map(local.scenes.map((s) => [s.id, s]));
  return {
    ...c,
    ...(c.season || !local.season ? {} : { season: local.season }),
    ...(c.routes || !local.routes ? {} : { routes: local.routes }),
    scenes: c.scenes.map((s) => {
      const b = byId.get(s.id);
      if (!b) return s;
      return { ...s, ...(s.est || !b.est ? {} : { est: b.est }), ...(s.requires || !b.requires ? {} : { requires: b.requires }), ...(s.photo || !b.photo ? {} : { photo: b.photo }) };
    }),
  };
}

/**
 * The app ships with the latest missions (SEED_BUNDLE). A cached or server copy may be older
 * (e.g. the test DB was seeded before an app update) – then the bundled course wins, so a
 * new APK always shows its new missions. Courses/cards that only exist remotely are kept.
 */
export function mergeWithBundled(remote: ContentBundle): ContentBundle {
  const courses = remote.courses.map((c) => {
    const local = SEED_BUNDLE.courses.find((x) => x.id === c.id);
    if (local && local.version > c.version) return local;
    return local ? backfill(c, local) : c;
  });
  for (const local of SEED_BUNDLE.courses) if (!courses.some((c) => c.id === local.id)) courses.push(local);
  // older server copies still show the station-sign picture on the subway cards
  const cards = remote.cards.map((c) => (c.prop === 'subway-sign' && SEED_BUNDLE.cards.find((b) => b.id === c.id)?.prop === 'subway-train' ? { ...c, prop: 'subway-train' } : c));
  for (const card of SEED_BUNDLE.cards) if (!cards.some((c) => c.id === card.id)) cards.push(card);
  const spots = remote.spots && remote.spots.length ? remote.spots : SEED_BUNDLE.spots;
  const treks = remote.treks && remote.treks.length ? remote.treks : SEED_BUNDLE.treks;
  return { ...remote, courses: courses.sort((a, b) => a.sortOrder - b.sortOrder), cards, spots, treks };
}

/**
 * Returns content immediately from cache/seed, then (if Supabase is configured and online)
 * compares the server stamp and refreshes. `onUpdate` is called when newer content arrives.
 */
export async function loadContent(onUpdate: (b: ContentBundle) => void): Promise<ContentBundle> {
  const cached = await getJSON<{ stamp: string; bundle: ContentBundle }>(CACHE_KEY);
  const initial = cached?.bundle ? mergeWithBundled(cached.bundle) : SEED_BUNDLE;

  if (supabase) {
    (async () => {
      try {
        const { data: stamp } = await supabase.rpc('content_stamp');
        if (!stamp || stamp === cached?.stamp) return;
        const fresh = await fetchRemote();
        if (fresh.courses.length === 0) return; // empty DB → keep seed
        await setJSON(CACHE_KEY, { stamp, bundle: fresh });
        onUpdate(mergeWithBundled(fresh));
      } catch (e) {
        console.warn('[content] offline, using cached/seed content', e);
      }
    })();
  }
  return initial;
}
