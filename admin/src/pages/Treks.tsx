import { useState } from 'react';
import { AREAS, KOREA_OUTLINE, JEJU, projectKorea, TREK_MAX_PHOTOS, TREK_POINT_ICON, fmtTrekTime, tr, type Area, type Trek, type TrekPoint, type TrekPointKind, type TrekStatus } from '@kotoventure/shared';
import { useContent } from '../App';
import { repo } from '../repo';
import { geocodeKorea, geocodePoint, type GeoHit } from '../geocode';
import { Field, LText, Modal, Num, Select, slug } from '../ui';
import { MAX_SIDE, MAX_STORED_KB, MAX_UPLOAD_MB, compress, dropped, moveToStorage, photoNote, photoUrl } from '../photo';

const STATUS: [TrekStatus, string][] = [
  ['draft', '📝 검토 중'],
  ['published', '✅ 게시'],
  ['paused', '⏸ 일시중지'],
];
const KINDS: [TrekPointKind, string][] = [
  ['start', '🚩 출발'],
  ['view', '👀 전망대'],
  ['beach', '🏖️ 해변'],
  ['rock', '🪨 바위'],
  ['cave', '🕳️ 동굴'],
  ['shop', '🏪 매점'],
  ['rest', '🪑 쉼터'],
  ['spot', '📍 기타'],
  ['end', '🏁 도착'],
];

const blank = (n: number): Trek => ({
  id: '', title: { en: '', ko: '' }, area: 'chungcheong', courseName: { en: '', ko: '' }, addressKo: '', startSearch: '', notice: { en: '', ko: '' }, tips: [],
  points: [{ name: { en: '', ko: '' }, kind: 'start' }, { name: { en: '', ko: '' }, kind: 'end' }], distanceKm: 5, durationMin: 120, difficulty: 2, meal: { en: '', ko: '' },
  photos: [], lat: 36.5, lng: 127.8, status: 'draft', sortOrder: n + 1,
});

/** 🥾 Hidden-gem treks: everything shown on the trek pages of the app. */
export function Treks() {
  const { content, act } = useContent();
  const [edit, setEdit] = useState<{ t: Trek; isNew: boolean } | null>(null);
  const treks = [...(content.treks ?? [])].sort((a, b) => a.sortOrder - b.sortOrder);
  const inDb = treks.filter((t) => t.photos.some((p) => p.src.startsWith('data:')));
  const moveAll = () =>
    act('사진 저장소로 옮기기', async () => {
      let n = 0;
      for (const t of inDb) {
        const r = await moveToStorage(t.photos, 'treks', t.id);
        await repo.saveTrek({ ...t, photos: r.photos });
        n += r.moved;
      }
      alert(`사진 ${n}장을 사진 저장소로 옮겼어요.`);
    });
  return (
    <div>
      <div className="page-head">
        <h2>숨은 명소 트레킹</h2>
        <button onClick={() => setEdit({ isNew: true, t: blank(treks.length) })}>+ 새 코스</button>
      </div>
      <p className="dim">앱의 미션 화면 → 🥾 숨은 명소 트레킹에 나오는 코스입니다. 안내문, 주소·코스 이름, 지점(코스 약도), 거리·시간, 식사, 사진 {TREK_MAX_PHOTOS}장까지 편집할 수 있어요.</p>
      {inDb.length > 0 && repo.mode === 'supabase' && (
        <p className="tag warn">
          📦 {inDb.length}개 코스의 사진이 아직 DB 안에 들어 있어요.{' '}
          <button className="small" onClick={moveAll}>
            사진 저장소로 옮기기
          </button>
        </p>
      )}
      <table>
        <thead>
          <tr>
            <th>순서</th>
            <th>코스</th>
            <th>지역</th>
            <th>거리·시간</th>
            <th>지점</th>
            <th>사진</th>
            <th>상태</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {treks.map((t) => (
            <tr key={t.id}>
              <td>{t.sortOrder}</td>
              <td>
                {tr(t.title, 'ko')}
                <div className="dim">{tr(t.courseName, 'ko')}</div>
              </td>
              <td>{AREAS.find((a) => a.id === t.area)?.name.ko}</td>
              <td>
                {t.distanceKm}km · {fmtTrekTime(t.durationMin, 'ko')}
              </td>
              <td>{t.points.length}곳</td>
              <td>{t.photos.length}장</td>
              <td>{STATUS.find(([v]) => v === t.status)?.[1]}</td>
              <td className="nowrap">
                <button className="small" onClick={() => setEdit({ t: structuredClone(t), isNew: false })}>
                  편집
                </button>{' '}
                <button className="small danger" onClick={() => confirm('이 코스를 삭제할까요? (잠시 내리려면 “일시중지”를 쓰세요)') && act('코스 삭제', async () => { await repo.deleteTrek(t.id); await repo.removePhotos(t.photos.map((p) => p.src)); })}>
                  삭제
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {edit && <TrekModal init={edit.t} isNew={edit.isNew} onClose={() => setEdit(null)} />}
    </div>
  );
}

function TrekModal({ init, isNew, onClose }: { init: Trek; isNew: boolean; onClose: () => void }) {
  const { act } = useContent();
  const [t, setT] = useState(init);
  const [busy, setBusy] = useState(false);
  const [uploaded, setUploaded] = useState<string[]>([]);
  // map position from the address (no need to type latitude/longitude)
  const [geo, setGeo] = useState<{ busy?: boolean; hit?: GeoHit; err?: string; addr?: string }>({});
  const locate = async (addr = t.addressKo): Promise<GeoHit | null> => {
    if (!addr.trim()) {
      setGeo({ err: '먼저 정확한 주소(한글)를 입력하세요.' });
      return null;
    }
    setGeo({ busy: true });
    try {
      const hit = await geocodeKorea(addr, [t.startSearch, t.endSearch]);
      if (!hit) {
        setGeo({ err: '주소로 위치를 찾지 못했어요. 주소를 시·군·읍·면까지 정확히 쓰거나, 위도·경도를 직접 입력하세요.', addr });
        return null;
      }
      setT((x) => ({ ...x, lat: hit.lat, lng: hit.lng }));
      setGeo({ hit, addr });
      return hit;
    } catch (e: any) {
      setGeo({ err: `위치 검색에 실패했어요 (${e.message}). 잠시 후 다시 시도하거나 위도·경도를 직접 입력하세요.`, addr });
      return null;
    }
  };
  /** the address changed since the position was set (or it was never set) */
  const stale = !!t.addressKo.trim() && (geo.addr ? geo.addr !== t.addressKo : isNew || t.addressKo !== init.addressKo || (t.lat === 36.5 && t.lng === 127.8));
  /** close without saving: delete photos uploaded in this edit */
  const cancel = () => {
    void repo.removePhotos(dropped(uploaded.map((src) => ({ src })), init.photos));
    onClose();
  };
  const set = (p: Partial<Trek>) => setT((x) => ({ ...x, ...p }));
  const setPoint = (i: number, p: Partial<TrekPoint>) => set({ points: t.points.map((x, k) => (k === i ? { ...x, ...p } : x)) });
  // map position of each point, found from its Korean name near the start
  const [pointGeo, setPointGeo] = useState<Record<number, 'busy' | 'miss'>>({});
  const locatePoint = async (i: number, from: Trek = t): Promise<TrekPoint> => {
    const pt = from.points[i];
    setPointGeo((g) => ({ ...g, [i]: 'busy' }));
    try {
      const hit = await geocodePoint(pt.name.ko ?? '', from.addressKo, from);
      setPointGeo((g) => {
        const n = { ...g };
        if (hit) delete n[i];
        else n[i] = 'miss';
        return n;
      });
      const next: TrekPoint = hit ? { ...pt, lat: hit.lat, lng: hit.lng } : pt;
      if (hit) setT((x) => ({ ...x, points: x.points.map((y, k) => (k === i ? { ...y, lat: hit.lat, lng: hit.lng } : y)) }));
      return next;
    } catch {
      setPointGeo((g) => ({ ...g, [i]: 'miss' }));
      return pt;
    }
  };
  const locateAllPoints = async (from: Trek = t): Promise<TrekPoint[]> => {
    const out: TrekPoint[] = [];
    for (let i = 0; i < from.points.length; i++) out.push(from.points[i].lat != null || !from.points[i].name.ko ? from.points[i] : await locatePoint(i, from));
    return out;
  };
  const missingPoints = t.points.filter((p) => p.lat == null && p.name.ko).length;
  const move = <T,>(arr: T[], i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= arr.length) return arr;
    const c = [...arr];
    [c[i], c[j]] = [c[j], c[i]];
    return c;
  };

  const upload = async (i: number, file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      const src = await repo.uploadPhoto(await compress(file), 'treks', t.id);
      setUploaded((u) => [...u, src]);
      const photos = [...t.photos];
      photos[i] = { ...(photos[i] ?? {}), src };
      set({ photos: photos.filter(Boolean) });
    } catch (e: any) {
      alert(e.message);
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!t.id || !t.title.en || !t.title.ko) return alert('ID와 제목(영어·한국어)은 필수입니다.');
    if (!t.addressKo || !t.startSearch) return alert('주소와 출발지 지도 검색어는 필수입니다.');
    if (t.points.length < 2 || t.points.some((p) => !p.name.ko)) return alert('지점은 2곳 이상, 각 지점의 한국어 이름이 필요합니다.');
    // new or changed address: find its map position automatically
    let toSave = t;
    if (stale) {
      const hit = await locate();
      if (hit) toSave = { ...t, lat: hit.lat, lng: hit.lng };
      else if (!confirm('주소로 지도 위치를 찾지 못했어요. 지금 입력된 위도·경도로 저장할까요?')) return;
    }
    // points without a map position: look them up too (best effort – points not found just have no pin)
    if (toSave.points.some((p) => p.lat == null && p.name.ko)) toSave = { ...toSave, points: await locateAllPoints(toSave) };
    if (await act('코스 저장', () => repo.saveTrek(toSave))) {
      void repo.removePhotos([...dropped(init.photos, t.photos), ...dropped(uploaded.map((src) => ({ src })), t.photos)]);
      onClose();
    }
  };

  return (
    <Modal title={isNew ? '새 트레킹 코스' : '트레킹 코스 편집'} onClose={cancel} wide>
      <div className="grid2">
        <Field label="ID (영문)">
          <input value={t.id} disabled={!isNew} onChange={(e) => set({ id: slug(e.target.value) })} placeholder="taean-solhyang-2" />
        </Field>
        <Field label="상태">
          <Select value={t.status} onChange={(status) => set({ status })} options={STATUS} />
        </Field>
      </div>
      <Field label="제목">
        <LText value={t.title} onChange={(title) => set({ title })} />
      </Field>

      <h3>1. 안내문</h3>
      <Field label="안내 (대중교통·렌트 등 꼭 알아야 할 내용)">
        <LText value={t.notice} onChange={(notice) => set({ notice })} multiline />
      </Field>
      <Field label="팁 목록 (렌트 방법, 주차, 준비물 등)">
        <div>
          {t.tips.map((x, i) => (
            <div key={i} className="row" style={{ alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <LText value={x} onChange={(v) => set({ tips: t.tips.map((y, k) => (k === i ? v : y)) })} multiline />
              </div>
              <button type="button" className="link" onClick={() => set({ tips: move(t.tips, i, -1) })}>
                ↑
              </button>
              <button type="button" className="link" onClick={() => set({ tips: move(t.tips, i, 1) })}>
                ↓
              </button>
              <button type="button" className="link red" onClick={() => set({ tips: t.tips.filter((_, k) => k !== i) })}>
                삭제
              </button>
            </div>
          ))}
          <button type="button" className="ghost small" onClick={() => set({ tips: [...t.tips, { en: '', ko: '' }] })}>
            + 팁 추가
          </button>
        </div>
      </Field>

      <h3>2. 주소·코스 이름</h3>
      <Field label="코스 이름">
        <LText value={t.courseName} onChange={(courseName) => set({ courseName })} />
      </Field>
      <div className="grid2">
        <Field label="정확한 주소 (한글)">
          <input value={t.addressKo} onChange={(e) => set({ addressKo: e.target.value })} placeholder="충청남도 태안군 이원면 내리 만대항" />
        </Field>
        <Field label="주소 (영어 – 외국어 화면에 표시)" hint="예: Mandae Port, Nae-ri, Iwon-myeon, Taean-gun, Chungcheongnam-do">
          <input value={t.address?.en ?? ''} onChange={(e) => set({ address: e.target.value ? { en: e.target.value, ko: t.addressKo } : undefined })} />
        </Field>
        <Field label="지역">
          <Select value={t.area} onChange={(area) => set({ area })} options={AREAS.map((a) => [a.id, `${a.icon} ${a.name.ko}`] as [Area, string])} />
        </Field>
        <Field label="출발지 지도 검색어" hint="네이버·카카오 지도 버튼이 이 단어로 검색해요">
          <input value={t.startSearch} onChange={(e) => set({ startSearch: e.target.value })} placeholder="만대항" />
        </Field>
        <Field label="도착지 지도 검색어 (선택)">
          <input value={t.endSearch ?? ''} onChange={(e) => set({ endSearch: e.target.value || undefined })} placeholder="꾸지나무골해수욕장" />
        </Field>
      </div>
      <div className="row" style={{ alignItems: 'flex-start', gap: 16, margin: '8px 0 4px' }}>
        <MiniKorea lat={t.lat} lng={t.lng} />
        <div style={{ flex: 1 }}>
          <b>📍 지도 위치</b>
          <p className="hint" style={{ margin: '4px 0 8px' }}>
            위도·경도를 몰라도 돼요. 위의 <b>정확한 주소(한글)</b>로 위치를 자동으로 찾아요 (저장할 때 주소가 바뀌었으면 자동 실행).
          </p>
          <button type="button" className="ghost small" disabled={geo.busy} onClick={() => void locate()} data-testid="trek-geocode">
            {geo.busy ? '찾는 중…' : '📍 주소로 위치 찾기'}
          </button>
          {geo.hit && (
            <p className="small" data-testid="trek-geocode-ok" style={{ margin: '6px 0 0' }}>
              ✅ {geo.hit.approx ? <span className="tag warn">근처 위치</span> : null} {geo.hit.label}
              <br />
              <span className="dim">
                검색어 「{geo.hit.query}」 → {geo.hit.lat}, {geo.hit.lng} ·{' '}
                <a href={`https://www.openstreetmap.org/?mlat=${geo.hit.lat}&mlon=${geo.hit.lng}#map=14/${geo.hit.lat}/${geo.hit.lng}`} target="_blank" rel="noreferrer">
                  지도에서 확인
                </a>
              </span>
            </p>
          )}
          {geo.err && (
            <p className="small red" data-testid="trek-geocode-err" style={{ margin: '6px 0 0' }}>
              {geo.err}
            </p>
          )}
          {!geo.hit && !geo.err && stale && <p className="small dim" style={{ margin: '6px 0 0' }}>주소가 바뀌었어요 – 저장할 때 위치를 새로 찾아요.</p>}
          <details style={{ marginTop: 8 }}>
            <summary className="small dim">위도·경도 직접 입력 (선택)</summary>
            <div className="grid2">
              <Field label="위도" hint="예: 36.96">
                <input type="number" step="any" value={t.lat} onChange={(e) => { set({ lat: Number(e.target.value) }); setGeo({ addr: t.addressKo }); }} />
              </Field>
              <Field label="경도" hint="예: 126.27">
                <input type="number" step="any" value={t.lng} onChange={(e) => { set({ lng: Number(e.target.value) }); setGeo({ addr: t.addressKo }); }} />
              </Field>
            </div>
          </details>
        </div>
      </div>

      <h3>3. 코스 지점 (순서대로 – 앱에서 약도와 체크리스트로 나와요)</h3>
      {t.points.map((p, i) => (
        <div key={i} className="row" style={{ alignItems: 'center', gap: 6, marginBottom: 6 }}>
          <b style={{ width: 22 }}>{i + 1}</b>
          <select value={p.kind} onChange={(e) => setPoint(i, { kind: e.target.value as TrekPointKind })} style={{ width: 110 }}>
            {KINDS.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <input style={{ flex: 2 }} value={p.name.ko ?? ''} placeholder="지점 이름 (한국어)" onChange={(e) => setPoint(i, { name: { ...p.name, ko: e.target.value }, lat: undefined, lng: undefined })} />
          <input style={{ flex: 2 }} value={p.name.en} placeholder="English name" onChange={(e) => setPoint(i, { name: { ...p.name, en: e.target.value } })} />
          <input style={{ flex: 2 }} value={p.note?.ko ?? ''} placeholder="메모 (선택)" onChange={(e) => setPoint(i, { note: e.target.value ? { en: p.note?.en ?? '', ko: e.target.value } : undefined })} />
          <button
            type="button"
            className={p.lat != null ? 'link' : 'ghost small'}
            data-testid={`trek-point-geo-${i}`}
            disabled={pointGeo[i] === 'busy' || !p.name.ko}
            title={p.lat != null ? `${p.lat}, ${p.lng} – 다시 찾기` : '지점 이름으로 지도 위치 찾기'}
            onClick={() => void locatePoint(i)}
            style={{ whiteSpace: 'nowrap', color: pointGeo[i] === 'miss' ? 'var(--red)' : undefined }}
          >
            {pointGeo[i] === 'busy' ? '…' : p.lat != null ? '📍✓' : pointGeo[i] === 'miss' ? '📍 못 찾음' : '📍 위치'}
          </button>
          {p.lat != null && (
            <a className="small" href={`https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lng}#map=16/${p.lat}/${p.lng}`} target="_blank" rel="noreferrer" title="지도에서 확인">
              🗺️
            </a>
          )}
          <button type="button" className="link" onClick={() => set({ points: move(t.points, i, -1) })}>
            ↑
          </button>
          <button type="button" className="link" onClick={() => set({ points: move(t.points, i, 1) })}>
            ↓
          </button>
          <button type="button" className="link red" onClick={() => set({ points: t.points.filter((_, k) => k !== i) })}>
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        className="ghost small"
        onClick={() => {
          const pts = [...t.points];
          pts.splice(Math.max(0, pts.length - 1), 0, { name: { en: '', ko: '' }, kind: 'spot' });
          set({ points: pts });
        }}
      >
        + 지점 추가 (도착 앞에)
      </button>
      {missingPoints > 0 && (
        <button type="button" className="ghost small" style={{ marginLeft: 8 }} data-testid="trek-points-geo" onClick={() => void locateAllPoints()}>
          📍 위치 없는 지점 {missingPoints}곳 모두 찾기
        </button>
      )}
      <p className="hint">지점 위치는 지점 이름(한국어)으로 출발지 근처({20}km 안)에서 찾아요. 저장할 때 위치 없는 지점도 자동으로 찾고, 못 찾은 지점은 앱 약도에서 앞뒤 지점 사이에 표시돼요. 이름을 고치면 위치를 다시 찾아요.</p>
      <p className="dim" style={{ fontSize: 12 }}>
        미리보기: {t.points.map((p) => `${TREK_POINT_ICON[p.kind]} ${p.name.ko || '?'}`).join(' → ')}
      </p>

      <h3>4. 거리·소요 시간</h3>
      <div className="grid2">
        <Field label="거리 (km)">
          <Num value={t.distanceKm} step={0.1} onChange={(distanceKm) => set({ distanceKm })} />
        </Field>
        <Field label={`소요 시간 (분) – ${fmtTrekTime(t.durationMin, 'ko')}`}>
          <Num value={t.durationMin} step={10} onChange={(durationMin) => set({ durationMin })} />
        </Field>
        <Field label="난이도">
          <Select value={String(t.difficulty) as '1' | '2' | '3'} onChange={(v) => set({ difficulty: Number(v) as 1 | 2 | 3 })} options={[['1', '쉬움'], ['2', '보통'], ['3', '어려움']]} />
        </Field>
        <Field label="정렬 순서">
          <Num value={t.sortOrder} onChange={(sortOrder) => set({ sortOrder })} />
        </Field>
      </div>

      <h3>5. 식사</h3>
      <LText value={t.meal} onChange={(meal) => set({ meal })} multiline />

      <h3>
        6. 사진 (최대 {TREK_MAX_PHOTOS}장)
      </h3>
      <p className="dim" style={{ fontSize: 12 }}>
        원본 {MAX_UPLOAD_MB}MB까지 올릴 수 있고, 브라우저에서 긴 변 {MAX_SIDE}px · {MAX_STORED_KB}KB 이하로 자동으로 줄여서 저장해요. 첫 번째 사진이 표지로 쓰여요.
      </p>
      <div className="photo-grid">
        {Array.from({ length: TREK_MAX_PHOTOS }).map((_, i) => {
          const p = t.photos[i];
          if (!p && i > t.photos.length) return null;
          return (
            <div key={i} className="photo-slot">
              {p ? <img src={photoUrl(p.src)} alt="" /> : <div className="photo-empty">사진 {i + 1}</div>}
              <label className="ghost small file-btn">
                {p ? '교체' : '+ 업로드'}
                <input type="file" accept="image/*" disabled={busy} onChange={(e) => upload(i, e.target.files?.[0])} />
              </label>
              {p && (
                <>
                  <span className="dim" style={{ fontSize: 11 }}>{photoNote(p.src)}</span>
                  <input placeholder="설명 (한국어)" value={p.caption?.ko ?? ''} onChange={(e) => set({ photos: t.photos.map((x, k) => (k === i ? { ...x, caption: { en: x.caption?.en ?? '', ko: e.target.value } } : x)) })} />
                  <input placeholder="Caption (English)" value={p.caption?.en ?? ''} onChange={(e) => set({ photos: t.photos.map((x, k) => (k === i ? { ...x, caption: { ...(x.caption ?? {}), en: e.target.value } } : x)) })} />
                  <div className="row">
                    <button type="button" className="link" onClick={() => set({ photos: move(t.photos, i, -1) })}>
                      ←
                    </button>
                    <button type="button" className="link" onClick={() => set({ photos: move(t.photos, i, 1) })}>
                      →
                    </button>
                    <button type="button" className="link red" onClick={() => set({ photos: t.photos.filter((_, k) => k !== i) })}>
                      삭제
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
      {busy && <p className="dim">사진 줄이는 중…</p>}

      <button onClick={save} disabled={busy} style={{ marginTop: 14 }}>
        저장
      </button>
    </Modal>
  );
}

/** small map of Korea with the trek's pin, to check the position at a glance */
function MiniKorea({ lat, lng }: { lat: number; lng: number }) {
  const W = 100;
  const H = 150;
  const pr = (x: number, y: number) => projectKorea(x, y, W, H);
  const pts = KOREA_OUTLINE.map(([x, y]) => pr(x, y));
  const jc = pr(JEJU.lng, JEJU.lat);
  const je = pr(JEJU.lng + JEJU.rx, JEJU.lat - JEJU.ry);
  const p = pr(lng, lat);
  return (
    <svg width={90} height={135} viewBox={`0 0 ${W} ${H}`} data-testid="trek-minimap" style={{ flex: 'none' }}>
      <rect x="0" y="0" width={W} height={H} rx="8" fill="#CFE3DF" />
      <polygon points={pts.map((q) => `${q.x},${q.y}`).join(' ')} fill="#F1E6CD" stroke="#C9B48B" strokeWidth="0.6" />
      <ellipse cx={jc.x} cy={jc.y} rx={Math.abs(je.x - jc.x)} ry={Math.abs(je.y - jc.y)} fill="#F1E6CD" stroke="#C9B48B" strokeWidth="0.6" />
      <circle cx={p.x} cy={p.y} r="4.5" fill="#E63946" stroke="#FFF" strokeWidth="1.5" />
    </svg>
  );
}
