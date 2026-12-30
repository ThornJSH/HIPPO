// 모의 플레이어가 긋는 선. 사람이 그을 법한 모양(지붕, 울타리, 바구니, 다리)을 무작위로 만든다.
import type { Pt, Stage } from '../src/game/types.ts';
import { DT, rng, Sim } from '../src/game/sim.ts';
import { extend, length, smooth, blockedAt, MIN_LEN } from '../src/game/stroke.ts';
import type { Solid } from '../src/game/physics.ts';
import { advise, follow } from '../src/game/coach.ts';

export type Rnd = () => number;
export interface Shape { cx: number; cy: number; rx: number; ry: number; a0: number; sw: number; p: number; tail0: number; tail1: number; rot: number }

const R = (r: Rnd, a: number, b: number) => a + (b - a) * r();

/** 하마를 둘러싼 (일그러진) 타원 호. 짧은 호는 지붕이나 바닥, 긴 호는 울타리가 된다. */
export function randomShape(r: Rnd, st: Stage): Shape {
  const h = st.hippo, k = r();
  const base = { cx: h.x + R(r, -14, 14), cy: h.y + R(r, -10, 24), p: R(r, 0.75, 1), rot: R(r, -0.2, 0.2), tail0: 0, tail1: 0 };
  if (k < 0.5) { const sw = R(r, 2.6, 5.9); return { ...base, rx: R(r, 40, 105), ry: R(r, 40, 100), a0: -Math.PI / 2 - sw / 2 + R(r, -0.6, 0.6), sw, tail0: r() < 0.3 ? R(r, 0, 40) : 0, tail1: r() < 0.3 ? R(r, 0, 40) : 0 }; }
  if (k < 0.7) { const sw = R(r, 1.4, 5.6); return { ...base, rx: R(r, 40, 120), ry: R(r, 38, 80), a0: Math.PI / 2 - sw / 2 + R(r, -0.8, 0.8), sw }; } // 바구니
  if (k < 0.85) return { ...base, rx: R(r, 42, 90), ry: R(r, 42, 90), a0: R(r, 0, 6.28), sw: R(r, 4.6, 6.1) }; // 거의 감싸기
  const sw = R(r, 0.8, 2); // 다리: 넓고 납작한 바닥
  return { ...base, rx: R(r, 90, 170), ry: R(r, 40, 130), a0: Math.PI / 2 - sw / 2 + R(r, -0.4, 0.4), sw, tail0: R(r, 0, 40), tail1: R(r, 0, 40) };
}
export function mutate(r: Rnd, s: Shape, k = 1): Shape {
  const g = (v: number) => (r() + r() + r() - 1.5) * v * k;
  return { cx: s.cx + g(12), cy: s.cy + g(12), rx: Math.max(38, s.rx + g(20)), ry: Math.max(38, s.ry + g(20)), a0: s.a0 + g(0.5), sw: Math.max(0.6, Math.min(6.15, s.sw + g(0.7))), p: Math.max(0.6, Math.min(1.1, s.p + g(0.1))), tail0: Math.max(0, s.tail0 + g(16)), tail1: Math.max(0, s.tail1 + g(16)), rot: s.rot + g(0.15) };
}
export function trace(s: Shape): Pt[] {
  const out: Pt[] = [], n = 48, c = Math.cos(s.rot), q = Math.sin(s.rot);
  const at = (t: number) => {
    const X = Math.cos(t), Y = Math.sin(t);
    const x = Math.sign(X) * Math.abs(X) ** s.p * s.rx, y = Math.sign(Y) * Math.abs(Y) ** s.p * s.ry;
    return { x: s.cx + x * c - y * q, y: s.cy + x * q + y * c };
  };
  for (let i = 0; i <= n; i++) out.push(at(s.a0 + s.sw * i / n));
  if (s.tail0 > 4) { const a = out[0], b = out[2], l = Math.hypot(a.x - b.x, a.y - b.y) || 1; out.unshift({ x: a.x + (a.x - b.x) / l * s.tail0, y: a.y + (a.y - b.y) / l * s.tail0 }); }
  if (s.tail1 > 4) { const a = out[out.length - 1], b = out[out.length - 3], l = Math.hypot(a.x - b.x, a.y - b.y) || 1; out.push({ x: a.x + (a.x - b.x) / l * s.tail1, y: a.y + (a.y - b.y) / l * s.tail1 }); }
  return out;
}

/** 화면에서 긋는 것과 같은 규칙으로 선을 만든다. 막힌 곳에 걸리면 그 앞뒤에서 멈추고 쓴다. */
export function draw(path: Pt[], st: Stage, solids: Solid[]): Pt[] | null {
  let i = 0;
  while (i < path.length && blockedAt(path[i].x, path[i].y, st, solids)) i++;
  if (i > path.length * 0.45) return null;
  const raw: Pt[] = [{ ...path[i] }];
  for (i++; i < path.length; i++) if (extend(raw, path[i], st, solids)) break;
  if (i < path.length * 0.6) return null;
  const len = length(raw);
  if (len < 50) return null; // 잉크를 넘는 만큼은 게임에서처럼 끊긴다
  return smooth(raw, st.ink, solids);
}

export interface Skill { yawn?: boolean; graft?: boolean; /** 하품할 때라고 알아챈 뒤 누르기까지(초) */ late?: number }
/** skill을 주면 막는 중에도 손을 쓴다: 조원이 모이면 하품하거나, 조원 위로 덧그어 떼어 낸다(보고 움직이는 데 0.6초). */
export function play(st: Stage, line: Pt[], skill: Skill = {}): { win: boolean; t: number; why: string; sim: Sim } {
  const sim = new Sim(st);
  sim.start(line, length(line)); let wait = 0;
  while (sim.phase === 'run') {
    sim.step(); const q = sim.squad;
    if (skill.yawn) { // 조원이 모이거나 물고기가 코앞까지 오면, 알아채고 누른다
      wait = sim.gauge >= 1 && ((q && (q.t > 0.25 || q.phase === 'heave')) || sim.danger < 14) ? wait + DT : 0;
      if (wait > (skill.late ?? 0.35)) { sim.yawn(); wait = 0; }
    }
    if (skill.graft && q && q.phase === 'gather' && Math.abs(q.t - 0.7) < 0.009 && sim.inkLeft >= 24) {
      const c = q.hooks.slice().sort((a, b) => a.i - b.i).map((h) => ({ x: h.f.b.x, y: h.f.b.y })), raw: Pt[] = [];
      for (const p of c) { if (!raw.length) { if (!blockedAt(p.x, p.y, st, sim.w.solids, sim.hippo)) raw.push(p); } else if (extend(raw, p, st, sim.w.solids, sim.hippo)) break; }
      if (raw.length > 1) { const l = smooth(raw, sim.inkLeft, sim.w.solids), n = length(l); if (n >= 14) sim.graft(l, n); }
    }
  }
  return { win: sim.phase === 'won', t: sim.t / st.time, why: sim.why, sim };
}
/** 하품까지 쓰는 선은 누르는 때가 조금씩 달라도 이겨야 한다(하품은 운이 섞이므로). 이긴 비율을 돌려준다 */
export const LATES = [0.1, 0.17, 0.24, 0.31, 0.35, 0.42, 0.49, 0.56, 0.63, 0.7];
export const steady = (st: Stage, line: Pt[]) => LATES.filter((late) => play(st, line, { yawn: true, late }).win).length / LATES.length;

// ───── 사람처럼 막는 플레이어: 선을 긋고, 1.2초마다 빈틈이나 닳은 곳에 덧긋고, 급하면 하품한다
/** hands를 끄면 처음 그은 선만 믿는다 */
export function human(st: Stage, path: Pt[], hands = true, wait = 1.2): Sim | null {
  const s = new Sim(st), l = follow(path, st, s.w.solids, st.ink, MIN_LEN); if (!l) return null;
  s.start(l, length(l)); let w = 0, next = wait;
  while (s.phase === 'run') {
    s.step(); s.events.length = 0; const q = s.squad;
    w = s.gauge >= 1 && ((q && (q.t > 0.25 || q.phase === 'heave')) || s.danger < 14) ? w + DT : 0; if (w > 0.35) { s.yawn(); w = 0; }
    if (hands && s.t > next) { const a = s.inkLeft > (st.tough ? 40 : 60) ? advise(s) : null, g = a && follow(a.path, st, s.w.solids, s.inkLeft, 14, s.hippo); if (g) s.graft(g, length(g)); next = s.t + wait; }
  }
  return s;
}
/** 하마 둘레에 대충 친 동그라미 */
export const ring = (r: Rnd, h: Pt): Pt[] => { const rx = R(r, 42, 60), ry = rx * R(r, 0.9, 1.1), a0 = r() * 6.28, dir = r() < 0.5 ? 1 : -1, cx = h.x + R(r, -5, 5), cy = h.y + R(r, -5, 5); return Array.from({ length: 61 }, (_, i) => { const a = a0 + dir * 6.28 * i / 60; return { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry }; }); };
/** 손떨림 e칸으로 힌트를 따라 그은 선 */
export const shake = (p: Pt[], r: Rnd, e: number): Pt[] => { const ox = R(r, -0.7, 0.7) * e, oy = R(r, -0.7, 0.7) * e, a = r() * 6.28, b = r() * 6.28, n = p.length; return p.map((q, i) => ({ x: q.x + ox + Math.sin(i / n * 9 + a) * e * 0.5, y: q.y + oy + Math.sin(i / n * 7 + b) * e * 0.5 })); };
export const pts = (h: number[]): Pt[] => { const p: Pt[] = []; for (let i = 0; i < h.length; i += 2) p.push({ x: h[i], y: h[i + 1] }); return p; };
/** 한 번에 깨는 비율. how: 동그라미 치기, 힌트 따라 긋기 */
export function chance(st: Stage, how: 'ring' | 'hint', n: number, seed = 5, hands = true): number {
  const r = rng(seed + st.id * 977), hint = pts(st.hint); let w = 0;
  for (let k = 0; k < n; k++) { const s = human(st, how === 'ring' ? ring(r, st.hippo) : shake(hint, r, 8), hands); if (s?.phase === 'won') w++; }
  return w / n;
}
