// 덧그을 곳 알려 주기: 닳은 덩굴이 있으면 그 위, 없으면 하마 둘레에서 가장 크게 빈 쪽.
// 힌트를 켠 동안 화면에 점선으로 보여 주고(ui/app.ts), 난이도를 재는 모의 플레이어(tools/strokes.ts)도 똑같이 이것을 보고 긋는다.
import type { Pt, Stage } from './types.ts';
import type { Sim } from './sim.ts';
import { WEAR } from './sim.ts';
import type { Solid } from './physics.ts';
import { blockedAt, extend, length, smooth } from './stroke.ts';

const N = 24, TAU = Math.PI * 2;
export interface Advice { path: Pt[]; why: 'worn' | 'gap' }
/** hold는 이보다 작은 빈틈(칸, 15도씩)은 넘어가는 값 */
export function advise(s: Sim, hold = 2): Advice | null {
  const h = s.hippo; let top = WEAR.frayed, path: Pt[] | null = null;
  for (const b of s.lines) { // 하마 둘레에서 가장 닳은 자리
    const w: number[] = b.data.wear, n = w.length;
    for (let i = 0; i < n; i++) if (w[i] > top && Math.hypot(b.wp[i * 2] - h.x, b.wp[i * 2 + 1] - h.y) < 120) {
      let a = i, z = i; while (a > 0 && i - a < 5 && !b.cut[a - 1]) a--; while (z < n - 1 && z - i < 5 && !b.cut[z]) z++;
      if (z - a < 4) continue; top = w[i]; path = []; for (let k = a; k <= z; k++) path.push({ x: b.wp[k * 2], y: b.wp[k * 2 + 1] });
    }
  }
  if (path) return { path, why: 'worn' };
  const has: boolean[] = new Array(N).fill(false), bin = (a: number) => Math.floor(((a % TAU) + TAU) % TAU / TAU * N) % N;
  for (const b of s.lines) for (let i = 0; i < b.wp.length; i += 2) { const dx = b.wp[i] - h.x, dy = b.wp[i + 1] - h.y; if (Math.hypot(dx, dy) < 110) has[bin(Math.atan2(dy, dx))] = true; }
  let bi = -1, bl = 0; for (let i = 0; i < N; i++) { let k = 0; while (k < N && !has[(i + k) % N]) k++; if (k > bl) { bl = k; bi = i; } }
  if (bl < hold || bl === N) return bl === N ? { path: arc(h, -Math.PI * 1.15, Math.PI * 0.15), why: 'gap' } : null;
  return { path: arc(h, (bi - 0.7) / N * TAU, (bi + bl + 0.7) / N * TAU), why: 'gap' };
}
const arc = (h: Pt, a0: number, a1: number): Pt[] => Array.from({ length: 25 }, (_, k) => { const a = a0 + (a1 - a0) * k / 24; return { x: h.x + Math.cos(a) * 52, y: h.y + Math.sin(a) * 52 }; });

/** 손가락이 path를 따라갈 때 실제로 그어지는 선. 막힌 곳에서는 멈춰 있다가 이어진다(화면에서 긋는 것과 같다) */
export function follow(path: Pt[], st: Stage, solids: Solid[], max: number, min: number, hippo: Pt = st.hippo): Pt[] | null {
  const raw: Pt[] = []; for (const p of path) { if (!raw.length) { if (!blockedAt(p.x, p.y, st, solids, hippo)) raw.push({ ...p }); } else extend(raw, p, st, solids, hippo); }
  if (raw.length < 2) return null; const l = smooth(raw, max, solids); return length(l) >= min ? l : null;
}
