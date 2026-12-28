import {
  SEED_BUNDLE,
  TRANSIT_PRESETS,
  arrivalDirections,
  knownStop,
  pathMinutes,
  stopCoord,
  transitMap,
  tr,
  withTransit,
  type ArrivalOption,
  type ArrivalPlan,
  type Course,
  type L,
  type SimStep,
  type TransitLeg,
  type TransitPath,
} from "@kotoventure/shared";
import { useState } from "react";
import { Num } from "../ui";

const MODES: [TransitLeg["mode"], string][] = [
  ["walk", "🚶 도보"],
  ["subway", "🚇 지하철·경전철"],
  ["bus", "🚌 버스"],
  ["train", "🚄 기차"],
  ["flight", "✈️ 비행기"],
  ["wait", "⏳ 대기·수속"],
];
const ICON: Record<TransitLeg["mode"], string> = {
  walk: "🚶",
  subway: "🚇",
  train: "🚄",
  bus: "🚌",
  flight: "✈️",
  wait: "⏳",
};
const ride = (l: TransitLeg) => l.mode !== "walk" && l.mode !== "wait";
const blankLeg = (mode: TransitLeg["mode"]): TransitLeg => {
  if (mode === "walk") return { mode, min: 5 };
  if (mode === "wait")
    return { mode, min: 15, line: { en: "Buy a ticket", ko: "승차권 구매" } };
  const p = TRANSIT_PRESETS.find((x) => x.mode === mode)!;
  return {
    mode,
    line: p.bus ? { en: "", ko: "" } : { en: p.en, ko: p.ko },
    ...(p.bus ? { kind: { en: p.en, ko: p.ko } } : {}),
    color: p.color,
    from: { en: "", ko: "" },
    to: { en: "", ko: "" },
    min: 10,
    ...(mode === "subway" || mode === "bus" ? { stops: 3 } : {}),
  };
};
/** the path with its total re-added (and no longer marked rough) */
const fix = (p: TransitPath): TransitPath => {
  const { rough: _r, ...rest } = p;
  void _r;
  return { ...rest, min: pathMinutes(p) };
};

/** Korean + English stop name; a known Korean name fills the English. */
function StopInput({
  value,
  onChange,
  ph,
}: {
  value: L | undefined;
  onChange: (v: L) => void;
  ph: string;
}) {
  const v = value ?? { en: "", ko: "" };
  return (
    <div className="ltext">
      <input
        value={v.ko ?? ""}
        placeholder={`${ph} (한국어)`}
        onChange={(e) => {
          const ko = e.target.value;
          const known = knownStop(ko);
          // fill the English when it was empty or still the old automatic one
          const auto = !v.en || v.en === knownStop(v.ko ?? "") || v.en === v.ko;
          onChange({ ko, en: known && auto ? known : auto ? ko : v.en });
        }}
      />
      <input
        value={v.en}
        placeholder="English"
        onChange={(e) => onChange({ ...v, en: e.target.value })}
      />
    </div>
  );
}

/** Coloured bar like the app shows (one piece per leg, length by minutes). */
export function PathBar({ path }: { path: TransitPath }) {
  return (
    <div
      style={{
        display: "flex",
        height: 16,
        borderRadius: 8,
        overflow: "hidden",
        background: "#E2E5EB",
        minWidth: 200,
      }}
    >
      {path.legs.map((l, i) => (
        <div
          key={i}
          title={`${ICON[l.mode]} ${l.line?.ko ?? ""} ${l.min}분`}
          style={{
            flex: `${Math.max(Number(l.min) || 0, 1)} 0 0`,
            minWidth: ride(l) ? 20 : 5,
            background: ride(l)
              ? (l.color ?? "#14213D")
              : l.mode === "walk"
                ? "#C9CDD6"
                : "#E2E5EB",
            borderRight: "1px solid #fff",
            color: "#fff",
            fontSize: 10,
            fontWeight: 900,
            textAlign: "center",
            overflow: "hidden",
            whiteSpace: "nowrap",
          }}
        >
          {ride(l) && l.min >= 8 ? `${l.min}분` : ""}
        </div>
      ))}
    </div>
  );
}

/**
 * Editor of one public-transport path: the rides in order (line or bus, where to board and get off,
 * minutes, stops), the walks between them and the fare. The total time is added up automatically.
 */
/** "37.5665, 126.9780" (as copied from a map app) → [lng, lat] */
function parseLatLng(v: string): [number, number] | undefined {
  const m = v.match(/(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)/);
  if (!m) return undefined;
  const a = Number(m[1]);
  const b = Number(m[2]);
  // Korea: latitude 33–39, longitude 124–132 – accept either order
  return a > 100 ? [a, b] : [b, a];
}

/** Map positions of the boarding/alighting stops: known ones are filled in, others can be typed. */
function MapPositions({
  p,
  setLeg,
  testId,
}: {
  p: TransitPath;
  setLeg: (i: number, patch: Partial<TransitLeg>) => void;
  testId: string;
}) {
  const rows = p.legs.flatMap((l, i) =>
    ride(l)
      ? (["from", "to"] as const).map((end) => {
          const own = end === "from" ? l.fromAt : l.toAt;
          const ko = (end === "from" ? l.from : l.to)?.ko ?? "";
          return { i, end, ko, own, known: stopCoord(ko) };
        })
      : [],
  );
  const missing = rows.filter((r) => !r.own && !r.known);
  const custom = rows.filter((r) => r.own);
  const [show, setShow] = useState(false);
  const map = transitMap(p);
  return (
    <div style={{ marginTop: 8 }}>
      <div className="row wrap">
        <b>🗺️ 앱 지도 표시</b>
        {map ? (
          <span className="tag">표시됨</span>
        ) : (
          <span className="tag warn">표시 안 됨 (정류장 위치 필요)</span>
        )}
        {missing.length > 0 && (
          <span className="tag warn">위치 모르는 정류장 {missing.length}곳</span>
        )}
        <button className="ghost small" onClick={() => setShow(!show)}>
          {show ? "접기" : "📍 정류장 위치 직접 넣기"}
        </button>
      </div>
      {(show || missing.length > 0) && (
        <div className="hint" style={{ margin: "4px 0" }}>
          이름으로 위치를 아는 정류장은 자동으로 지도에 그려져요. 모르는 정류장은
          지도 앱에서 복사한 “위도, 경도”(예: 37.5665, 126.9780)를 넣어 주세요.
        </div>
      )}
      {(show ? rows : [...missing, ...custom]).map((r) => (
        <div key={`${r.i}-${r.end}`} className="row" style={{ marginTop: 4 }}>
          <span style={{ minWidth: 220 }}>
            {r.i + 1}구간 {r.end === "from" ? "승차" : "하차"} ·{" "}
            <b>{r.ko || "(이름 없음)"}</b>
          </span>
          <input
            data-testid={`${testId}-pos-${r.i}-${r.end}`}
            style={{ width: 200 }}
            placeholder={
              r.known ? `자동: ${r.known[1]}, ${r.known[0]}` : "위도, 경도"
            }
            defaultValue={r.own ? `${r.own[1]}, ${r.own[0]}` : ""}
            onBlur={(e) => {
              const at = e.target.value.trim()
                ? parseLatLng(e.target.value)
                : undefined;
              setLeg(r.i, r.end === "from" ? { fromAt: at } : { toAt: at });
            }}
          />
          {r.own ? (
            <span className="tag">직접 입력</span>
          ) : r.known ? (
            <span className="tag">자동</span>
          ) : (
            <span className="tag warn">위치 없음</span>
          )}
        </div>
      ))}
    </div>
  );
}

export function TransitEditor({
  value,
  onChange,
  onReset,
  testId = "transit",
}: {
  value: TransitPath;
  onChange: (p: TransitPath) => void;
  onReset?: () => void;
  testId?: string;
}) {
  const p = value;
  const setLeg = (i: number, patch: Partial<TransitLeg>) =>
    onChange(
      fix({
        ...p,
        legs: p.legs.map((l, k) => (k === i ? { ...l, ...patch } : l)),
      }),
    );
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= p.legs.length) return;
    const legs = [...p.legs];
    [legs[i], legs[j]] = [legs[j], legs[i]];
    onChange(fix({ ...p, legs }));
  };
  const add = (mode: TransitLeg["mode"]) =>
    onChange(fix({ ...p, legs: [...p.legs, blankLeg(mode)] }));
  const transfers = Math.max(0, p.legs.filter(ride).length - 1);
  return (
    <div className="transit-edit" data-testid={testId}>
      <div className="row wrap" style={{ marginBottom: 8 }}>
        <b>⏱ 합계 {pathMinutes(p)}분</b>
        <span className="hint">
          (구간 시간을 더해 자동 계산 · 환승 {transfers}회)
        </span>
        <label className="row">
          💰 1인 요금(원){" "}
          <Num
            value={p.fare}
            min={0}
            step={50}
            onChange={(fare) => onChange(fix({ ...p, fare }))}
          />
        </label>
        {p.rough && <span className="tag warn">대략적인 구간만 있음</span>}
        {onReset && (
          <button
            className="ghost small"
            onClick={() =>
              confirm("앱에 들어 있는 기본 경로로 되돌릴까요?") && onReset()
            }
          >
            ↺ 기본 경로로
          </button>
        )}
      </div>
      <PathBar path={p} />
      <table className="transit-table" style={{ marginTop: 8 }}>
        <colgroup>
          <col style={{ width: 96 }} />
          <col style={{ width: 150 }} />
          <col />
          <col />
          <col />
          <col style={{ width: 76 }} />
          <col style={{ width: 76 }} />
        </colgroup>
        <thead>
          <tr>
            <th />
            <th>종류</th>
            <th>노선 · 버스 번호 · 색</th>
            <th>승차</th>
            <th>하차</th>
            <th>분</th>
            <th>정거장 수</th>
          </tr>
        </thead>
        <tbody>
          {p.legs.map((l, i) => (
            <tr key={i} data-testid={`${testId}-leg-${i}`}>
              <td style={{ whiteSpace: "nowrap" }}>
                <button
                  className="ghost small"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label="위로"
                >
                  ▲
                </button>
                <button
                  className="ghost small"
                  onClick={() => move(i, 1)}
                  disabled={i === p.legs.length - 1}
                  aria-label="아래로"
                >
                  ▼
                </button>
                <button
                  className="ghost small"
                  onClick={() =>
                    onChange(
                      fix({ ...p, legs: p.legs.filter((_, k) => k !== i) }),
                    )
                  }
                  aria-label="삭제"
                >
                  ✕
                </button>
              </td>
              <td>
                <select
                  value={l.mode}
                  onChange={(e) => {
                    const mode = e.target.value as TransitLeg["mode"];
                    const b = blankLeg(mode);
                    // keep the stops and minutes when switching between rides
                    setLeg(
                      i,
                      ride(b) && ride(l)
                        ? {
                            ...b,
                            from: l.from,
                            to: l.to,
                            min: l.min,
                            stops: l.stops,
                          }
                        : {
                            ...b,
                            min: l.min,
                            line: b.line,
                            color: b.color,
                            kind: b.kind,
                            from: b.from,
                            to: b.to,
                            stops: b.stops,
                          },
                    );
                  }}
                >
                  {MODES.map(([m, label]) => (
                    <option key={m} value={m}>
                      {label}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                {l.mode === "walk" ? (
                  <span className="hint">걷는 구간</span>
                ) : l.mode === "wait" ? (
                  <div className="ltext">
                    <input
                      value={l.line?.ko ?? ""}
                      placeholder="예: 승차권 구매·승강장 찾기"
                      onChange={(e) =>
                        setLeg(i, {
                          line: {
                            ...(l.line ?? { en: "" }),
                            ko: e.target.value,
                          },
                        })
                      }
                    />
                    <input
                      value={l.line?.en ?? ""}
                      placeholder="English"
                      onChange={(e) =>
                        setLeg(i, {
                          line: {
                            ...(l.line ?? { en: "" }),
                            en: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                ) : (
                  <div className="ltext">
                    <select
                      value=""
                      onChange={(e) => {
                        const pr = TRANSIT_PRESETS.find(
                          (x) => `${x.mode}:${x.id}` === e.target.value,
                        );
                        if (!pr) return;
                        setLeg(
                          i,
                          pr.bus
                            ? {
                                kind: { en: pr.en, ko: pr.ko },
                                color: pr.color,
                              }
                            : {
                                line: { en: pr.en, ko: pr.ko },
                                color: pr.color,
                                kind: undefined,
                              },
                        );
                      }}
                    >
                      <option value="">
                        {l.mode === "bus"
                          ? "버스 종류 고르기…"
                          : "노선 고르기…"}
                      </option>
                      {TRANSIT_PRESETS.filter((x) => x.mode === l.mode).map(
                        (x) => (
                          <option key={x.id} value={`${x.mode}:${x.id}`}>
                            {x.ko}
                          </option>
                        ),
                      )}
                    </select>
                    <div className="row">
                      <input
                        type="color"
                        value={l.color ?? "#14213D"}
                        onChange={(e) => setLeg(i, { color: e.target.value })}
                        title="노선 색"
                      />
                      {l.kind && (
                        <span
                          className="tag"
                          style={{ borderColor: l.color, color: l.color }}
                        >
                          {l.kind.ko}
                        </span>
                      )}
                      <input
                        style={{ flex: 1 }}
                        value={l.line?.ko ?? ""}
                        placeholder={
                          l.mode === "bus"
                            ? "버스 번호 (예: 6015)"
                            : "노선 이름"
                        }
                        onChange={(e) =>
                          setLeg(i, {
                            line: {
                              ko: e.target.value,
                              en:
                                l.mode === "bus" &&
                                (!l.line?.en || l.line.en === l.line.ko)
                                  ? e.target.value
                                  : (l.line?.en ?? ""),
                            },
                          })
                        }
                      />
                    </div>
                    <input
                      value={l.line?.en ?? ""}
                      placeholder="English (예: Line 4)"
                      onChange={(e) =>
                        setLeg(i, {
                          line: {
                            ...(l.line ?? { en: "" }),
                            en: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                )}
              </td>
              <td>
                {ride(l) ? (
                  <StopInput
                    value={l.from}
                    ph="승차"
                    onChange={(from) => setLeg(i, { from })}
                  />
                ) : null}
              </td>
              <td>
                {ride(l) ? (
                  <StopInput
                    value={l.to}
                    ph="하차"
                    onChange={(to) => setLeg(i, { to })}
                  />
                ) : null}
              </td>
              <td>
                <Num
                  value={l.min}
                  min={0}
                  onChange={(min) => setLeg(i, { min })}
                />
              </td>
              <td>
                {l.mode === "subway" || l.mode === "bus" ? (
                  <Num
                    value={l.stops ?? 0}
                    min={0}
                    onChange={(stops) =>
                      setLeg(i, { stops: stops || undefined })
                    }
                  />
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="row wrap" style={{ marginTop: 6 }}>
        {MODES.map(([m, label]) => (
          <button
            key={m}
            className="ghost small"
            data-testid={`${testId}-add-${m}`}
            onClick={() => add(m)}
          >
            + {label}
          </button>
        ))}
      </div>
      <MapPositions p={p} setLeg={setLeg} testId={testId} />
    </div>
  );
}

const emptyPath = (): TransitPath => ({
  legs: [{ mode: "walk", min: 5 }],
  min: 5,
  fare: 0,
});

/** One editable path with a heading, or an "add" button when there is none. */
function PathBlock({
  title,
  hint,
  path,
  def,
  onChange,
  testId,
}: {
  title: string;
  hint?: string;
  path?: TransitPath;
  def?: TransitPath;
  onChange: (p: TransitPath | undefined) => void;
  testId: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="panel" style={{ marginBottom: 12 }} data-testid={testId}>
      <div className="row wrap" style={{ justifyContent: "space-between" }}>
        <div>
          <b>{title}</b>
          {path ? (
            <span className="hint">
              {" "}
              · {pathMinutes(path)}분 · ₩{path.fare.toLocaleString()} ·{" "}
              {path.legs
                .filter(ride)
                .map((l) => `${ICON[l.mode]} ${l.line?.ko ?? ""}`)
                .join(" › ")}
            </span>
          ) : (
            <span className="hint"> · 경로 없음</span>
          )}
          {hint && <div className="hint">{hint}</div>}
        </div>
        <div className="row">
          {path ? (
            <>
              <button
                className="ghost small"
                data-testid={`${testId}-toggle`}
                onClick={() => setOpen(!open)}
              >
                {open ? "접기" : "✏️ 수정"}
              </button>
              <button
                className="ghost small"
                onClick={() =>
                  confirm("이 경로를 지울까요? 앱에서 길찾기가 사라져요.") &&
                  onChange(undefined)
                }
              >
                삭제
              </button>
            </>
          ) : (
            <button
              className="ghost small"
              data-testid={`${testId}-add`}
              onClick={() => (onChange(def ?? emptyPath()), setOpen(true))}
            >
              + 경로 추가
            </button>
          )}
        </div>
      </div>
      {path && !open && <PathBar path={path} />}
      {path && open && (
        <TransitEditor
          value={path}
          onChange={onChange}
          onReset={def ? () => onChange(def) : undefined}
          testId={`${testId}-edit`}
        />
      )}
    </div>
  );
}

/** the arrival simulation step(s) of a course: [scene index, step index] */
function arrivalSteps(c: Course): [number, number][] {
  const out: [number, number][] = [];
  c.scenes.forEach((s, si) =>
    s.steps.forEach(
      (st, ki) =>
        st.type === "sim" && st.sim === "arrival" && out.push([si, ki]),
    ),
  );
  return out;
}
const optLabel = (o: ArrivalOption) => `${tr(o.label, "ko")}`;
const editable = (o: ArrivalOption) => o.mode !== "taxi" && !o.bad;

/**
 * "길찾기" tab of the course editor: every public-transport path of the course –
 * the entry routes (whole way and the local part used in the mission), the arrival options and
 * the course's own path – each editable, with the app's built-in path to go back to.
 */
export function TransitTab({
  c,
  onChange,
}: {
  c: Course;
  onChange: (c: Course) => void;
}) {
  const base = SEED_BUNDLE.courses.find((x) => x.id === c.id);
  const steps = arrivalSteps(c);
  const setPlan = (si: number, ki: number, plan: ArrivalPlan) =>
    onChange({
      ...c,
      scenes: c.scenes.map((s, i) =>
        i !== si
          ? s
          : {
              ...s,
              steps: s.steps.map((st, k) =>
                k !== ki
                  ? st
                  : ({
                      ...st,
                      config: { ...(st as SimStep).config, arrival: plan },
                    } as SimStep),
              ),
            },
      ),
    });
  /** the option follows its path (time and fare); without a path it keeps its own numbers */
  const setOpt = (
    plan: ArrivalPlan,
    id: string,
    path: TransitPath | undefined,
  ): ArrivalPlan => ({
    ...plan,
    options: plan.options.map((o) => {
      if (o.id !== id) return o;
      if (!path) {
        const { transit: _t, ...rest } = o;
        void _t;
        return rest;
      }
      return plan.timeInScenes ? { ...o, transit: path } : withTransit(o, path);
    }),
  });
  const dir = arrivalDirections(c);
  const noPlace = !c.routes?.length && !steps.length;

  return (
    <div className="transit-tab">
      <p className="hint">
        앱의 「공항에서 첫 목적지까지 (대중교통)」 칸과 미션의 「○○까지 가기」
        단계에 나오는 경로예요. 택시는 빼고 지하철·버스·기차만 넣어요. 승차·하차
        역 이름을 한국어로 쓰면 아는 역은 영어가 자동으로 채워져요. 저장할 때
        「버전 올리기」를 켜면 이미 받은 앱에도 바로 반영돼요.
      </p>
      {dir && (
        <p className="hint">
          출발 <b>{tr(dir.from, "ko")}</b> → 첫 목적지 <b>{tr(dir.to, "ko")}</b>
        </p>
      )}

      {c.routes?.map((r, ri) => {
        const br = base?.routes?.find((x) => x.id === r.id);
        const setRoute = (patch: Partial<typeof r>) =>
          onChange({
            ...c,
            routes: c.routes!.map((x, k) =>
              k === ri ? { ...x, ...patch } : x,
            ),
          });
        /** a route's arrival option follows its path; the first route is also built into the arrival scene */
        const setLocal = (id: string, transit: TransitPath | undefined) => {
          const routes = c.routes!.map((x, k) =>
            k === ri && x.arrival
              ? { ...x, arrival: setOpt(x.arrival, id, transit) }
              : x,
          );
          let scenes = c.scenes;
          if (ri === 0)
            for (const [si, ki] of steps) {
              const plan = (scenes[si].steps[ki] as SimStep).config?.arrival;
              if (!plan?.options.some((o) => o.id === id)) continue;
              scenes = scenes.map((s, i) =>
                i !== si
                  ? s
                  : {
                      ...s,
                      steps: s.steps.map((st, k) =>
                        k !== ki
                          ? st
                          : ({
                              ...st,
                              config: {
                                ...(st as SimStep).config,
                                arrival: setOpt(plan, id, transit),
                              },
                            } as SimStep),
                      ),
                    },
              );
            }
          onChange({ ...c, routes, scenes });
        };
        return (
          <div key={r.id} style={{ marginBottom: 8 }}>
            <h4 style={{ margin: "12px 0 6px" }}>
              {r.icon} 입국 방법: {tr(r.label, "ko")}
            </h4>
            {r.id === "direct" ? (
              <p className="hint">
                직항은 아래 「미션 안 도착 단계」 경로가 그대로 미션 상세
                화면에도 나와요.
              </p>
            ) : (
              <PathBlock
                testId={`tr-route-${r.id}`}
                title="전체 경로 (미션 상세 화면)"
                hint={`${tr(r.via.name, "ko")}에서 첫 목적지까지 한 번에 보여 주는 경로예요.`}
                path={r.transit}
                def={br?.transit}
                onChange={(transit) => {
                  if (transit) setRoute({ transit });
                  else {
                    const { transit: _t, ...rest } = r;
                    void _t;
                    onChange({
                      ...c,
                      routes: c.routes!.map((x, k) => (k === ri ? rest : x)),
                    });
                  }
                }}
              />
            )}
            {r.arrival?.options.filter(editable).map((o) => (
              <PathBlock
                key={o.id}
                testId={`tr-route-${r.id}-${o.id}`}
                title={`미션 안 도착 단계: ${o.best ? "⭐ " : ""}${optLabel(o)} (${tr(r.arrival!.from, "ko")} → ${tr(r.arrival!.to, "ko")})`}
                hint="이 입국 방법으로 플레이할 때 「○○까지 가기」 단계에 나오는 교통편이에요. 경로의 합계 시간·요금이 미션 일정에 반영돼요."
                path={o.transit}
                def={br?.arrival?.options.find((x) => x.id === o.id)?.transit}
                onChange={(transit) => setLocal(o.id, transit)}
              />
            ))}
          </div>
        );
      })}

      {!c.routes?.length &&
        steps.map(([si, ki]) => {
          const plan = ((c.scenes[si].steps[ki] as SimStep).config?.arrival ??
            null) as ArrivalPlan | null;
          if (!plan) return null;
          const bplan = (base?.scenes[si]?.steps[ki] as SimStep | undefined)
            ?.config?.arrival;
          return (
            <div key={`${si}-${ki}`}>
              <h4 style={{ margin: "12px 0 6px" }}>
                🛬 「{tr(c.scenes[si].title, "ko")}」 장면의 도착 이동 (
                {tr(plan.from, "ko")} → {tr(plan.to, "ko")})
              </h4>
              {plan.options.filter(editable).map((o) => (
                <PathBlock
                  key={o.id}
                  testId={`tr-opt-${o.id}`}
                  title={`${o.best ? "⭐ " : ""}${optLabel(o)}`}
                  hint={
                    plan.timeInScenes
                      ? "이 미션은 다음 장면들에 시간·요금이 따로 적혀 있어 경로는 보여 주기만 해요."
                      : "경로의 합계 시간·요금이 이 교통편의 시간·요금이 돼요."
                  }
                  path={o.transit}
                  def={bplan?.options.find((x) => x.id === o.id)?.transit}
                  onChange={(transit) =>
                    setPlan(si, ki, setOpt(plan, o.id, transit))
                  }
                />
              ))}
            </div>
          );
        })}

      {noPlace && (
        <PathBlock
          testId="tr-course"
          title={`✈️ ${tr(c.entry.name, "ko")} → 첫 목적지`}
          hint="이 미션에는 도착 이동 단계가 없어 상세 화면에만 보여요. 마지막 하차 정류장이 첫 목적지로 표시돼요."
          path={c.transit}
          def={base?.transit}
          onChange={(transit) => {
            if (transit) onChange({ ...c, transit });
            else {
              const { transit: _t, ...rest } = c;
              void _t;
              onChange(rest);
            }
          }}
        />
      )}
    </div>
  );
}
