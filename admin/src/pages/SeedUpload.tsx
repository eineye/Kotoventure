import { useState } from 'react';
import { SEED_BUNDLE, type Course, type KnowledgeCard } from '@kotoventure/shared';
import { useContent } from '../App';
import { repo } from '../repo';


/** JSON with sorted keys, so the same content always compares equal */
function stable(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`;
  if (x && typeof x === 'object')
    return `{${Object.keys(x as object)
      .filter((k) => (x as Record<string, unknown>)[k] !== undefined && (x as Record<string, unknown>)[k] !== null)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((x as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(x);
}
/** what the server can hold of a course (older servers keep no timings/conditions/season/routes) */
function comparable(c: Course, like: Course) {
  const keep = (s: Course['scenes'][number], ref?: Course['scenes'][number]) => ({ ...s, est: ref?.est ? s.est : undefined, requires: ref?.requires ? s.requires : undefined, photo: ref?.photo ? s.photo : undefined });
  const refById = new Map(like.scenes.map((s) => [s.id, s]));
  return stable({ ...c, version: undefined, routes: like.routes ? c.routes : undefined, season: like.season ? c.season : undefined, scenes: c.scenes.map((s) => keep(s, refById.get(s.id))) });
}
type Status = 'same' | 'outdated' | 'edited' | 'missing';
const STATUS_LABEL: Record<Status, string> = { same: '✅ 같음', outdated: '⬆️ 앱이 더 최신', edited: '✏️ 서버에서 수정됨', missing: '➕ 서버에 없음' };

/** Compare every mission and card on the server with the copy inside the app. */
export function ContentCheck() {
  const { content, reload } = useContent();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [open, setOpen] = useState(false);
  if (repo.mode !== 'supabase') return null;
  const server = new Map(content.courses.map((c) => [c.id, c]));
  const rows = SEED_BUNDLE.courses.map((app) => {
    const sv = server.get(app.id);
    let status: Status;
    if (!sv) status = 'missing';
    else if (sv.version > app.version) status = 'edited';
    else if (comparable(app, sv) === comparable(sv, sv)) status = 'same';
    else status = 'outdated';
    return { app, sv, status };
  });
  const serverOnly = content.courses.filter((c) => !SEED_BUNDLE.courses.some((a) => a.id === c.id) && !c.id.startsWith('my-'));
  const cardDiff = SEED_BUNDLE.cards.filter((a) => {
    const sv = content.cards.find((c) => c.id === a.id);
    return !sv || stable(sv) !== stable(a);
  });
  const count = (st: Status) => rows.filter((r) => r.status === st).length;
  const outdated = rows.filter((r) => r.status === 'outdated' || r.status === 'missing');

  const update = async () => {
    if (!confirm(`앱이 더 최신이거나 서버에 없는 미션 ${outdated.length}개와 내용이 다른 지식카드 ${cardDiff.length}개를 앱 내용으로 바꿉니다. 「서버에서 수정됨」 미션은 건드리지 않아요. 계속할까요?`)) return;
    setBusy(true);
    try {
      for (let i = 0; i < outdated.length; i++) {
        await repo.saveCourse(outdated[i].app as Course);
        setMsg(`미션 ${i + 1}/${outdated.length} 업데이트 중…`);
      }
      for (const c of cardDiff) await repo.saveCard(c as KnowledgeCard);
      setMsg(`✅ 미션 ${outdated.length}개 · 카드 ${cardDiff.length}개를 앱 내용으로 맞췄어요.${repo.savesExtras === false ? ' (서버에 시간·조건 칸이 없어요: supabase/migrations/20261130000000_scene_details.sql 을 SQL Editor에서 실행하면 함께 저장돼요.)' : ''}`);
      await reload();
    } catch (e: any) {
      setMsg(`❌ 오류: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="seed-box">
      <h3>🔍 앱과 서버 내용 비교</h3>
      <p className="dim">
        관리자에 보이는 미션은 서버(Supabase) 내용이에요. 앱에는 최신 미션이 들어 있어서, 서버가 오래되면 둘이 달라질 수 있어요.
        <br />
        미션 {rows.length}개: {STATUS_LABEL.same} {count('same')} · {STATUS_LABEL.outdated} {count('outdated')} · {STATUS_LABEL.missing} {count('missing')} · {STATUS_LABEL.edited} {count('edited')}
        {serverOnly.length ? ` · 서버에만 있음 ${serverOnly.length}` : ''} / 내용이 다른 지식카드 {cardDiff.length}개
      </p>
      <div className="row">
        <button disabled={busy || outdated.length + cardDiff.length === 0} onClick={update}>
          {busy ? '업데이트 중…' : outdated.length + cardDiff.length ? `앱 최신 내용으로 맞추기 (미션 ${outdated.length} · 카드 ${cardDiff.length})` : '모두 앱과 같아요'}
        </button>
        <button className="ghost" onClick={() => setOpen((o) => !o)}>
          {open ? '목록 닫기' : '미션별 상태 보기'}
        </button>
      </div>
      {msg && <pre className="seed-log">{msg}</pre>}
      {open && (
        <table style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>미션</th>
              <th>앱</th>
              <th>서버</th>
              <th>상태</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.app.id}>
                <td>
                  {r.app.title.ko ?? r.app.title.en} <span className="dim">({r.app.id})</span>
                </td>
                <td>v{r.app.version}</td>
                <td>{r.sv ? `v${r.sv.version}` : '–'}</td>
                <td>{STATUS_LABEL[r.status]}</td>
              </tr>
            ))}
            {serverOnly.map((c) => (
              <tr key={c.id}>
                <td>
                  {c.title.ko ?? c.title.en} <span className="dim">({c.id})</span>
                </td>
                <td>–</td>
                <td>v{c.version}</td>
                <td>🗂️ 서버에만 있음 (관리자에서 만든 미션)</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

/**
 * Upload the content bundled with the app (missions, cards, categories, products, settings, picks)
 * to the Supabase server. "Missing only" never overwrites what editors changed on the server.
 */
export function SeedUpload() {
  const { content, reload } = useContent();
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  if (repo.mode !== 'supabase') return null;

  const has = {
    categories: new Set(content.categories.map((x) => x.id)),
    cards: new Set(content.cards.map((x) => x.id)),
    products: new Set(content.products.map((x) => x.id)),
    courses: new Set(content.courses.map((x) => x.id)),
    spots: new Set((content.spots ?? []).map((x) => x.id)),
    treks: new Set((content.treks ?? []).map((x) => x.id)),
  };
  const b = SEED_BUNDLE;
  const missing = {
    categories: b.categories.filter((x) => !has.categories.has(x.id)),
    cards: b.cards.filter((x) => !has.cards.has(x.id)),
    products: b.products.filter((x) => !has.products.has(x.id)),
    courses: b.courses.filter((x) => !has.courses.has(x.id)),
    spots: (b.spots ?? []).filter((x) => !has.spots.has(x.id)),
    treks: (b.treks ?? []).filter((x) => !has.treks.has(x.id)),
  };
  const total = Object.values(missing).reduce((a, l) => a + l.length, 0);

  const run = async (all: boolean) => {
    if (all && !confirm('서버의 미션·카드·분류·상품·추천 장소를 앱 기본값으로 덮어씁니다. 관리자에서 고친 내용이 사라질 수 있어요. 계속할까요?')) return;
    setBusy(true);
    const out: string[] = [];
    const say = (s: string) => {
      out.push(s);
      setLog([...out]);
    };
    try {
      const pick = <T,>(list: T[], miss: T[]) => (all ? list : miss);
      const cats = pick(b.categories, missing.categories);
      for (const x of cats) await repo.saveCategory(x);
      say(`🏷️ 분류 ${cats.length}개`);
      const prods = pick(b.products, missing.products);
      for (const x of prods) await repo.saveProduct(x);
      say(`💳 상품 ${prods.length}개`);
      const cards = pick(b.cards, missing.cards);
      for (const x of cards) await repo.saveCard(x);
      say(`📖 지식카드 ${cards.length}개`);
      const courses = pick(b.courses, missing.courses);
      for (let i = 0; i < courses.length; i++) {
        await repo.saveCourse(courses[i]);
        if (i % 10 === 9 || i === courses.length - 1) say(`🗺️ 미션 ${i + 1}/${courses.length}`);
      }
      if (!courses.length) say('🗺️ 미션 0개');
      const spots = pick(b.spots ?? [], missing.spots);
      for (const x of spots) await repo.saveSpot(x);
      say(`🐦 추천 장소 ${spots.length}개`);
      const treks = pick(b.treks ?? [], missing.treks);
      for (const x of treks) await repo.saveTrek(x);
      say(`🥾 트레킹 ${treks.length}개`);
      if (all || content.courses.length === 0) {
        await repo.saveConfig(b.config);
        say('⚙️ 앱 설정');
      }
      say('✅ 완료! 앱을 다시 켜면 서버 내용을 받아요.');
      await reload();
    } catch (e: any) {
      say(`❌ 오류: ${e.message}${/permission|row-level security|policy|권한/i.test(e.message) ? ' – 관리자 계정(profiles.role = admin)으로 로그인했는지 확인하세요.' : ''}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="seed-box">
      <h3>☁️ 기본 콘텐츠를 서버에 올리기</h3>
      <p className="dim">
        앱에 들어 있는 미션·지식카드·분류·상품·추천 장소를 Supabase 서버로 올립니다. 새 서버를 만든 뒤 처음 한 번 실행하세요.
        <br />
        서버에 없는 항목: 분류 {missing.categories.length} · 카드 {missing.cards.length} · 상품 {missing.products.length} · 미션 {missing.courses.length} · 추천 장소 {missing.spots.length} · 트레킹 {missing.treks.length}
      </p>
      <div className="row">
        <button disabled={busy || total === 0} onClick={() => run(false)}>
          {busy ? '올리는 중…' : total ? `없는 것만 올리기 (${total}개)` : '모두 올라가 있어요'}
        </button>
        <button className="ghost" disabled={busy} onClick={() => run(true)}>
          전체 덮어쓰기
        </button>
      </div>
      {log.length > 0 && (
        <pre className="seed-log">{log.join('\n')}</pre>
      )}
    </div>
  );
}
