import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  SEED_BUNDLE,
  type AppConfig,
  type Category,
  type ContentBundle,
  type Course,
  type KnowledgeCard,
  type Product,
  type Spot,
  type Trek,
} from '@kotoventure/shared';

export interface MemberProgress {
  course_id: string;
  scene_index: number;
  best_score: number | null;
  plays: number;
  completed_at: string | null;
}

export interface Member {
  id: string;
  nickname: string;
  country: string | null;
  party_type: string | null;
  avatar: string | null;
  role: 'user' | 'admin';
  is_banned: boolean;
  memo: string | null;
  created_at: string;
  last_seen_at: string | null;
  /** nickname is protected by a PIN (can be restored on another phone) */
  has_pin?: boolean;
  /** random id of the install – accounts with the same one were made on the same phone */
  device_id?: string | null;
  /** wrong PIN tries in a row, lock end, last PIN change (members with a PIN) */
  pin_failed?: number;
  pin_locked_until?: string | null;
  pin_updated_at?: string | null;
  entitlements: { product_id: string; source: string }[];
  progress: MemberProgress[];
}

export type CourseStats = Record<string, { players: number; completions: number; avg: number | null }>;

/** Server errors that mean "a newer SQL migration has not been run yet" → say which file to run. */
const MIGRATION_HINTS: [RegExp, string][] = [
  [/cards_topic_check/, '지식카드의 새 주제(💳 결제)를 서버가 아직 몰라요. Supabase SQL Editor에서 supabase/migrations/20261204000000_payment_topic.sql 을 먼저 실행한 뒤 다시 눌러 주세요.'],
];
export function explainDbError(msg: string): string {
  const hit = MIGRATION_HINTS.find(([re]) => re.test(msg));
  return hit ? `${hit[1]} (원래 오류: ${msg})` : msg;
}

/** Data access for the admin. Two implementations: Supabase (real DB) and Demo (browser localStorage). */
export interface Repo {
  mode: 'supabase' | 'demo';
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  session(): Promise<{ email: string } | null>;
  loadContent(): Promise<ContentBundle>;
  saveCategory(c: Category): Promise<void>;
  deleteCategory(id: string): Promise<void>;
  saveCard(c: KnowledgeCard): Promise<void>;
  deleteCard(id: string): Promise<void>;
  saveProduct(p: Product): Promise<void>;
  deleteProduct(id: string): Promise<void>;
  saveCourse(c: Course, previousId?: string): Promise<void>;
  deleteCourse(id: string): Promise<void>;
  saveConfig(cfg: AppConfig): Promise<void>;
  saveSpot(s: Spot): Promise<void>;
  deleteSpot(id: string): Promise<void>;
  saveTrek(t: Trek): Promise<void>;
  deleteTrek(id: string): Promise<void>;
  /** Store a (resized) photo and return what goes in `src`: a Storage URL (Supabase) or the data URL itself (demo). */
  uploadPhoto(dataUrl: string, folder: 'spots' | 'treks', ownerId: string): Promise<string>;
  /** Delete photos this app stored (other srcs are ignored). Best effort. */
  removePhotos(srcs: string[]): Promise<void>;
  listMembers(): Promise<Member[]>;
  updateMember(id: string, patch: { role: string; is_banned: boolean; memo: string | null }): Promise<void>;
  deleteMember(id: string): Promise<void>;
  /** set a new 4-digit PIN for a member (only its bcrypt hash is stored) */
  setMemberPin(id: string, pin: string): Promise<void>;
  /** clear wrong tries and the 15-minute lock */
  unlockMemberPin(id: string): Promise<void>;
  /** remove the PIN (nickname no longer protected, cannot be restored) */
  clearMemberPin(id: string): Promise<void>;
  grant(userId: string, productId: string): Promise<void>;
  revoke(userId: string, productId: string): Promise<void>;
  resetProgress(userId: string, courseId: string): Promise<void>;
  courseStats(): Promise<CourseStats>;
  /** Supabase only: whether scene timings/conditions are stored (null = unknown yet) */
  readonly savesExtras?: boolean | null;
}

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

export const PHOTO_BUCKET = 'photos';
/** path inside the photos bucket for a URL this app stored there, else null */
export const storagePath = (src: string): string | null => {
  const m = src.match(new RegExp(`/storage/v1/object/public/${PHOTO_BUCKET}/(.+)$`));
  return m ? decodeURIComponent(m[1].split('?')[0]) : null;
};

/* ───────────────────────────── Supabase ───────────────────────────── */
class SupabaseRepo implements Repo {
  mode = 'supabase' as const;
  constructor(private db: SupabaseClient) {}

  private ok<T>(r: { error: any; data?: any }): T {
    if (r.error) throw new Error(explainDbError(r.error.message));
    return r.data as T;
  }

  async signIn(email: string, password: string) {
    this.ok(await this.db.auth.signInWithPassword({ email, password }));
    const { data } = await this.db.rpc('is_admin');
    if (!data) {
      await this.db.auth.signOut();
      throw new Error('관리자 권한이 없는 계정입니다 (profiles.role = admin 필요).');
    }
  }
  async signOut() {
    await this.db.auth.signOut();
  }
  async session() {
    const { data } = await this.db.auth.getSession();
    return data.session ? { email: data.session.user.email ?? '' } : null;
  }

  async loadContent(): Promise<ContentBundle> {
    const [cats, cards, courses, scenes, products, config, spots, treks] = await Promise.all([
      this.db.from('categories').select('*').order('sort_order'),
      this.db.from('cards').select('*').order('id'),
      this.db.from('courses').select('*').order('sort_order'),
      this.db.from('scenes').select('*').order('sort_order'),
      this.db.from('products').select('*').order('id'),
      this.db.from('app_config').select('*').eq('key', 'main').maybeSingle(),
      this.db.from('spots').select('data'),
      this.db.from('treks').select('data'),
    ]);
    const sc = this.ok<any[]>(scenes);
    return {
      version: 1,
      generatedAt: new Date().toISOString(),
      categories: this.ok<any[]>(cats).map((c) => ({ id: c.id, name: c.name, icon: c.icon, color: c.color, sortOrder: c.sort_order, isActive: c.is_active })),
      cards: this.ok<any[]>(cards).map((c) => ({ id: c.id, topic: c.topic, title: c.title, body: c.body, prop: c.prop ?? undefined, phrase: c.phrase ?? undefined, tips: c.tips ?? [] })),
      products: this.ok<any[]>(products).map((p) => ({
        id: p.id, type: p.type, title: p.title, priceUsd: Number(p.price_usd), iosProductId: p.ios_product_id ?? '', androidProductId: p.android_product_id ?? '', courseIds: p.course_ids ?? [], isActive: p.is_active,
      })),
      courses: this.ok<any[]>(courses).map((r) => ({
        id: r.id, categoryId: r.category_id, area: r.area ?? undefined, title: r.title, subtitle: r.subtitle, description: r.description, region: r.region,
        entry: r.entry, exit: r.exit, nights: r.nights, days: r.days, difficulty: r.difficulty, partyFit: r.party_fit, partyTips: r.party_tips ?? {},
        startBudget: r.start_budget, coverBg: r.cover_bg, access: r.access, productId: r.product_id ?? undefined, isPublished: r.is_published,
        version: r.version, sortOrder: r.sort_order,
        ...(r.season ? { season: r.season } : {}),
        ...(r.routes ? { routes: r.routes } : {}),
        scenes: sc
          .filter((s) => s.course_id === r.id)
          .map((s) => ({ id: s.id, day: s.day, title: s.title, location: s.location, bg: s.bg, steps: s.steps, ...(s.est ? { est: s.est } : {}), ...(s.requires ? { requires: s.requires } : {}), ...(s.photo ? { photo: s.photo } : {}) })),
      })),
      config: (config.data?.value as AppConfig) ?? SEED_BUNDLE.config,
      spots: spots.error ? [] : (spots.data ?? []).map((r: any) => r.data as Spot),
      treks: treks.error ? [] : (treks.data ?? []).map((r: any) => r.data as Trek),
    };
  }

  async saveCategory(c: Category) {
    this.ok(await this.db.from('categories').upsert({ id: c.id, name: c.name, icon: c.icon, color: c.color, sort_order: c.sortOrder, is_active: c.isActive }));
  }
  async deleteCategory(id: string) {
    this.ok(await this.db.from('categories').delete().eq('id', id));
  }
  async saveCard(c: KnowledgeCard) {
    this.ok(await this.db.from('cards').upsert({ id: c.id, topic: c.topic, title: c.title, body: c.body, prop: c.prop ?? null, phrase: c.phrase ?? null, tips: c.tips ?? [] }));
  }
  async deleteCard(id: string) {
    this.ok(await this.db.from('cards').delete().eq('id', id));
  }
  async saveProduct(p: Product) {
    this.ok(
      await this.db.from('products').upsert({
        id: p.id, type: p.type, title: p.title, price_usd: p.priceUsd, ios_product_id: p.iosProductId, android_product_id: p.androidProductId, course_ids: p.courseIds, is_active: p.isActive,
      }),
    );
  }
  async deleteProduct(id: string) {
    this.ok(await this.db.from('products').delete().eq('id', id));
  }
  /** true once the 20261130 migration (scene est/requires/photo, course season/routes) has run */
  private extras: boolean | null = null;
  async saveCourse(c: Course, previousId?: string) {
    if (previousId && previousId !== c.id) this.ok(await this.db.from('courses').update({ id: c.id }).eq('id', previousId));
    const base = {
      id: c.id, category_id: c.categoryId, area: c.area ?? null, title: c.title, subtitle: c.subtitle, description: c.description, region: c.region,
      entry: c.entry, exit: c.exit, nights: c.nights, days: c.days, difficulty: c.difficulty, party_fit: c.partyFit, party_tips: c.partyTips,
      start_budget: c.startBudget, cover_bg: c.coverBg, access: c.access, product_id: c.productId || null, is_published: c.isPublished,
      version: c.version, sort_order: c.sortOrder,
    };
    const scenes = (withExtras: boolean) =>
      c.scenes.map((s, i) => ({
        id: s.id, course_id: c.id, sort_order: i, day: s.day, title: s.title, location: s.location, bg: s.bg, steps: s.steps,
        ...(withExtras ? { est: s.est ?? null, requires: s.requires ?? null, photo: s.photo ?? null } : {}),
      }));
    // older databases have no extra columns yet: save without them (run the 20261130 migration to keep timings & conditions)
    const tryExtras = this.extras !== false;
    const row: Record<string, unknown> = tryExtras ? { ...base, season: c.season ?? null, routes: c.routes ?? null } : base;
    let r = await this.db.from('courses').upsert(row);
    if (r.error && tryExtras && /column/i.test(r.error.message)) {
      this.extras = false;
      r = await this.db.from('courses').upsert(base);
    } else if (!r.error && tryExtras) this.extras = true;
    this.ok(r);
    const ids = c.scenes.map((s) => s.id);
    const existing = this.ok<any[]>(await this.db.from('scenes').select('id').eq('course_id', c.id));
    const stale = existing.map((e) => e.id).filter((id) => !ids.includes(id));
    if (stale.length) this.ok(await this.db.from('scenes').delete().eq('course_id', c.id).in('id', stale));
    if (c.scenes.length) this.ok(await this.db.from('scenes').upsert(scenes(this.extras === true)));
  }
  /** whether the server keeps scene timings & conditions (null = not known yet) */
  get savesExtras() {
    return this.extras;
  }
  async deleteCourse(id: string) {
    this.ok(await this.db.from('courses').delete().eq('id', id));
  }
  async saveConfig(cfg: AppConfig) {
    this.ok(await this.db.from('app_config').upsert({ key: 'main', value: cfg }));
  }
  async saveSpot(s: Spot) {
    this.ok(await this.db.from('spots').upsert({ id: s.id, status: s.status, area: s.area, sponsored: s.sponsored, data: s }));
  }
  async deleteSpot(id: string) {
    this.ok(await this.db.from('spots').delete().eq('id', id));
  }
  async saveTrek(t: Trek) {
    this.ok(await this.db.from('treks').upsert({ id: t.id, status: t.status, area: t.area, data: t }));
  }
  async deleteTrek(id: string) {
    this.ok(await this.db.from('treks').delete().eq('id', id));
  }
  async uploadPhoto(dataUrl: string, folder: 'spots' | 'treks', ownerId: string) {
    const blob = await (await fetch(dataUrl)).blob();
    const ext = blob.type === 'image/png' ? 'png' : blob.type === 'image/webp' ? 'webp' : 'jpg';
    const path = `${folder}/${ownerId || 'new'}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const r = await this.db.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000', upsert: false });
    if (r.error) throw new Error(/bucket not found/i.test(r.error.message) ? '사진 저장소(photos 버킷)가 없어요. supabase/migrations/20261201000000_photo_storage.sql 을 먼저 실행해 주세요.' : `사진 업로드 실패: ${r.error.message}`);
    return this.db.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
  }
  async removePhotos(srcs: string[]) {
    const paths = srcs.map(storagePath).filter((x): x is string => !!x);
    if (paths.length) await this.db.storage.from(PHOTO_BUCKET).remove(paths);
  }
  async listMembers(): Promise<Member[]> {
    const [profiles, ents, prog, pins] = await Promise.all([
      this.db.from('profiles').select('*').order('created_at', { ascending: false }).limit(1000),
      this.db.from('entitlements').select('user_id, product_id, source'),
      this.db.from('progress').select('user_id, course_id, scene_index, best_score, plays, completed_at'),
      this.db.rpc('admin_pin_status'),
    ]);
    const e = this.ok<any[]>(ents);
    const p = this.ok<any[]>(prog);
    // PIN state needs supabase/migrations/20261203000000_admin_pin.sql (empty until it is run)
    const pin = new Map<string, any>(((pins.error ? [] : pins.data) as any[] ?? []).map((x) => [x.user_id, x]));
    return this.ok<any[]>(profiles).map((m) => ({
      ...m,
      pin_failed: pin.get(m.id)?.failed ?? 0,
      pin_locked_until: pin.get(m.id)?.locked_until ?? null,
      pin_updated_at: pin.get(m.id)?.updated_at ?? null,
      entitlements: e.filter((x) => x.user_id === m.id),
      progress: p.filter((x) => x.user_id === m.id),
    }));
  }
  async updateMember(id: string, patch: { role: string; is_banned: boolean; memo: string | null }) {
    this.ok(await this.db.rpc('admin_update_member', { p_id: id, p_role: patch.role, p_banned: patch.is_banned, p_memo: patch.memo }));
  }
  async deleteMember(id: string) {
    this.ok(await this.db.from('profiles').delete().eq('id', id));
  }

  private pinOk(r: { error: { message: string } | null }) {
    if (!r.error) return;
    const m = r.error.message;
    if (/admin_set_pin|admin_unlock_pin|admin_clear_pin|function .* does not exist|Could not find the function/i.test(m)) throw new Error('PIN 관리 기능이 아직 서버에 없어요. supabase/migrations/20261203000000_admin_pin.sql 을 먼저 실행해 주세요.');
    if (m.includes('nickname_taken')) throw new Error('같은 닉네임을 다른 회원이 PIN으로 사용 중이에요. 먼저 닉네임을 바꿔 주세요.');
    if (m.includes('bad_pin')) throw new Error('PIN은 숫자 4자리예요.');
    if (m.includes('no_nickname')) throw new Error('닉네임이 없는 회원이에요.');
    throw new Error(m);
  }
  async setMemberPin(id: string, pin: string) {
    this.pinOk(await this.db.rpc('admin_set_pin', { p_id: id, p_pin: pin }));
  }
  async unlockMemberPin(id: string) {
    this.pinOk(await this.db.rpc('admin_unlock_pin', { p_id: id }));
  }
  async clearMemberPin(id: string) {
    this.pinOk(await this.db.rpc('admin_clear_pin', { p_id: id }));
  }
  async grant(userId: string, productId: string) {
    this.ok(await this.db.from('entitlements').upsert({ user_id: userId, product_id: productId, source: 'admin' }, { onConflict: 'user_id,product_id' }));
  }
  async revoke(userId: string, productId: string) {
    this.ok(await this.db.from('entitlements').delete().eq('user_id', userId).eq('product_id', productId));
  }
  async resetProgress(userId: string, courseId: string) {
    this.ok(await this.db.from('progress').delete().eq('user_id', userId).eq('course_id', courseId));
  }
  async courseStats(): Promise<CourseStats> {
    const rows = this.ok<any[]>(await this.db.from('admin_course_stats').select('*'));
    return Object.fromEntries(rows.map((r) => [r.course_id, { players: r.players, completions: r.completions, avg: r.avg_best_score }]));
  }
}

/* ───────────────────────────── Demo (localStorage) ───────────────────────────── */
const LS = { bundle: 'kv.admin.bundle', members: 'kv.admin.members', session: 'kv.admin.session' };

const demoMembers = (): Member[] => {
  const now = Date.now();
  const mk = (i: number, nickname: string, country: string, party: string, extra: Partial<Member> = {}): Member => ({
    id: `0000000${i}-demo-4000-8000-00000000000${i}`,
    nickname,
    country,
    party_type: party,
    avatar: ['alex', 'mina', 'kofi', 'lena', 'raj', 'yui'][i % 6],
    role: 'user',
    is_banned: false,
    memo: null,
    created_at: new Date(now - i * 86400000 * 3).toISOString(),
    last_seen_at: new Date(now - i * 3600000 * 5).toISOString(),
    entitlements: [{ product_id: 'app_base', source: 'store' }],
    progress: [],
    ...extra,
  });
  return [
    mk(1, 'Admin', 'KR', 'solo', { role: 'admin', memo: 'demo admin' }),
    mk(2, 'Aussie Kim', 'AU', 'couple', { has_pin: true, device_id: 'd-demo0001', pin_updated_at: new Date(now - 86400000).toISOString(), progress: [{ course_id: 'seoul-classic', scene_index: 12, best_score: 812, plays: 2, completed_at: new Date(now - 86400000).toISOString() }] }),
    mk(3, 'Yuki', 'JP', 'friends', { has_pin: true, device_id: 'd-demo0001', pin_failed: 5, pin_locked_until: new Date(now + 600000).toISOString(), pin_updated_at: new Date(now - 86400000 * 2).toISOString(), progress: [{ course_id: 'busan-food', scene_index: 4, best_score: null, plays: 1, completed_at: null }] }),
    mk(4, 'Carlos', 'BR', 'group'),
    mk(5, 'Mei', 'TW', 'solo', { entitlements: [{ product_id: 'app_base', source: 'test' }], progress: [{ course_id: 'jeju-adventure', scene_index: 8, best_score: 905, plays: 1, completed_at: new Date(now - 7200000).toISOString() }] }),
    mk(6, 'Spammer', 'OT', 'solo', { is_banned: true, memo: '부적절한 닉네임' }),
  ];
};

class DemoRepo implements Repo {
  mode = 'demo' as const;
  private get<T>(k: string, fallback: () => T): T {
    try {
      const v = localStorage.getItem(k);
      if (v) return JSON.parse(v) as T;
    } catch {
      /* ignore */
    }
    const f = fallback();
    this.set(k, f);
    return f;
  }
  private set(k: string, v: unknown) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {
      /* ignore */
    }
  }
  private bundle() {
    const b = this.get<ContentBundle>(LS.bundle, () => clone(SEED_BUNDLE));
    // bundles saved before spots existed get the starter picks
    if (!b.spots) b.spots = clone(SEED_BUNDLE.spots ?? []);
    if (!b.treks) b.treks = clone(SEED_BUNDLE.treks ?? []);
    return b;
  }
  private mutate(fn: (b: ContentBundle) => void) {
    const b = this.bundle();
    fn(b);
    this.set(LS.bundle, b);
  }
  private members() {
    return this.get<Member[]>(LS.members, demoMembers);
  }
  private mutMembers(fn: (m: Member[]) => Member[]) {
    this.set(LS.members, fn(this.members()));
  }
  private upsertBy<T extends { id: string }>(list: T[], item: T) {
    const i = list.findIndex((x) => x.id === item.id);
    if (i >= 0) list[i] = item;
    else list.push(item);
  }

  async signIn(email: string) {
    this.set(LS.session, { email: email || 'admin@example.com' });
  }
  async signOut() {
    this.set(LS.session, null);
  }
  async session() {
    return this.get<{ email: string } | null>(LS.session, () => null);
  }
  async loadContent() {
    return this.bundle();
  }
  async saveCategory(c: Category) {
    this.mutate((b) => this.upsertBy(b.categories, c));
  }
  async deleteCategory(id: string) {
    this.mutate((b) => {
      if (b.courses.some((c) => c.categoryId === id)) throw new Error('이 카테고리를 사용하는 코스가 있습니다.');
      b.categories = b.categories.filter((c) => c.id !== id);
    });
  }
  async saveCard(c: KnowledgeCard) {
    this.mutate((b) => this.upsertBy(b.cards, c));
  }
  async deleteCard(id: string) {
    this.mutate((b) => (b.cards = b.cards.filter((c) => c.id !== id)));
  }
  async saveProduct(p: Product) {
    this.mutate((b) => this.upsertBy(b.products, p));
  }
  async deleteProduct(id: string) {
    this.mutate((b) => (b.products = b.products.filter((c) => c.id !== id)));
  }
  async saveCourse(c: Course, previousId?: string) {
    this.mutate((b) => {
      if (previousId && previousId !== c.id) b.courses = b.courses.filter((x) => x.id !== previousId);
      this.upsertBy(b.courses, c);
    });
  }
  async deleteCourse(id: string) {
    this.mutate((b) => (b.courses = b.courses.filter((c) => c.id !== id)));
  }
  async saveConfig(cfg: AppConfig) {
    this.mutate((b) => (b.config = cfg));
  }
  async saveSpot(s: Spot) {
    this.mutate((b) => this.upsertBy((b.spots ??= []), s));
  }
  async deleteSpot(id: string) {
    this.mutate((b) => (b.spots = (b.spots ?? []).filter((x) => x.id !== id)));
  }
  async saveTrek(t: Trek) {
    this.mutate((b) => this.upsertBy((b.treks ??= []), t));
  }
  async deleteTrek(id: string) {
    this.mutate((b) => (b.treks = (b.treks ?? []).filter((x) => x.id !== id)));
  }
  async uploadPhoto(dataUrl: string) {
    return dataUrl;
  }
  async removePhotos() {}

  async listMembers() {
    return this.members();
  }
  async updateMember(id: string, patch: { role: string; is_banned: boolean; memo: string | null }) {
    this.mutMembers((ms) => ms.map((m) => (m.id === id ? { ...m, ...patch, role: patch.role as Member['role'] } : m)));
  }
  async deleteMember(id: string) {
    this.mutMembers((ms) => ms.filter((m) => m.id !== id));
  }
  async setMemberPin(id: string, pin: string) {
    if (!/^[0-9]{4}$/.test(pin)) throw new Error('PIN은 숫자 4자리예요.');
    const me = this.members().find((m) => m.id === id);
    const key = (n?: string) => (n ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (this.members().some((m) => m.id !== id && m.has_pin && key(m.nickname) === key(me?.nickname))) throw new Error('같은 닉네임을 다른 회원이 PIN으로 사용 중이에요. 먼저 닉네임을 바꿔 주세요.');
    this.mutMembers((ms) => ms.map((m) => (m.id === id ? { ...m, has_pin: true, pin_failed: 0, pin_locked_until: null, pin_updated_at: new Date().toISOString() } : m)));
  }
  async unlockMemberPin(id: string) {
    this.mutMembers((ms) => ms.map((m) => (m.id === id ? { ...m, pin_failed: 0, pin_locked_until: null } : m)));
  }
  async clearMemberPin(id: string) {
    this.mutMembers((ms) => ms.map((m) => (m.id === id ? { ...m, has_pin: false, pin_failed: 0, pin_locked_until: null, pin_updated_at: null } : m)));
  }
  async grant(userId: string, productId: string) {
    this.mutMembers((ms) =>
      ms.map((m) => (m.id === userId && !m.entitlements.some((e) => e.product_id === productId) ? { ...m, entitlements: [...m.entitlements, { product_id: productId, source: 'admin' }] } : m)),
    );
  }
  async revoke(userId: string, productId: string) {
    this.mutMembers((ms) => ms.map((m) => (m.id === userId ? { ...m, entitlements: m.entitlements.filter((e) => e.product_id !== productId) } : m)));
  }
  async resetProgress(userId: string, courseId: string) {
    this.mutMembers((ms) => ms.map((m) => (m.id === userId ? { ...m, progress: m.progress.filter((p) => p.course_id !== courseId) } : m)));
  }
  async courseStats() {
    const out: CourseStats = {};
    for (const m of this.members())
      for (const p of m.progress) {
        const s = (out[p.course_id] ??= { players: 0, completions: 0, avg: null });
        s.players++;
        if (p.completed_at) s.completions++;
        if (p.best_score) s.avg = s.avg ? Math.round((s.avg + p.best_score) / 2) : p.best_score;
      }
    return out;
  }
  /** demo only: wipe local changes */
  resetDemo() {
    localStorage.removeItem(LS.bundle);
    localStorage.removeItem(LS.members);
  }
}

/**
 * Server connection: build-time env vars, or (for the hosted admin) a URL + anon key
 * entered on the login screen and kept in this browser.
 */
const SERVER_KEY = 'kv.admin.server';
const saved = (() => {
  try {
    return JSON.parse(localStorage.getItem(SERVER_KEY) ?? 'null') as { url: string; key: string } | null;
  } catch {
    return null;
  }
})();
export const serverSource: 'env' | 'browser' | 'none' = import.meta.env.VITE_SUPABASE_URL ? 'env' : saved?.url ? 'browser' : 'none';
const url = import.meta.env.VITE_SUPABASE_URL || saved?.url;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || saved?.key;
export function connectServer(u: string, k: string) {
  localStorage.setItem(SERVER_KEY, JSON.stringify({ url: u.trim().replace(/\/+$/, ''), key: k.trim() }));
  window.location.reload();
}
export function disconnectServer() {
  localStorage.removeItem(SERVER_KEY);
  window.location.reload();
}
export const repo: Repo = url && key ? new SupabaseRepo(createClient(url, key)) : new DemoRepo();
export const demoRepo = repo instanceof DemoRepo ? repo : null;
