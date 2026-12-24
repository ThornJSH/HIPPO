// 손가락이 지나간 자리를 매끄러운 선으로 바꾸고, 그을 수 없는 곳을 가려낸다.
import type { Pt, Stage } from './types.ts';
import { circleVsSolid } from './physics.ts';
import type { Solid } from './physics.ts';

export const LINE_R = 6.5;
export const HIPPO_R = 29;
export const NEST_R = 50;
export const MIN_LEN = 36;
const STEP = 5;

export function blockedAt(x: number, y: number, st: Stage, solids: Solid[], hippo: Pt = st.hippo): boolean {
  if (x < 4 || x > 396 || y < 62 || y > 700) return true;
  if (Math.hypot(x - hippo.x, y - hippo.y) < HIPPO_R + LINE_R + 1) return true;
  for (const n of st.nests) if (Math.hypot(x - n.x, y - n.y) < NEST_R) return true;
  for (const s of solids) if (s.tag !== 'wall' && circleVsSolid(x, y, LINE_R - 1, s)) return true;
  return false;
}

/** raw 끝에서 to까지 이어 긋는다. 막히면 막힌 곳 바로 앞까지만 긋고 true. */
export function extend(raw: Pt[], to: Pt, st: Stage, solids: Solid[], hippo: Pt = st.hippo): boolean {
  const a = raw[raw.length - 1], d = Math.hypot(to.x - a.x, to.y - a.y);
  const n = Math.max(1, Math.ceil(d / 3));
  let ok: Pt | null = null;
  for (let i = 1; i <= n; i++) {
    const p = { x: a.x + (to.x - a.x) * i / n, y: a.y + (to.y - a.y) * i / n };
    if (blockedAt(p.x, p.y, st, solids, hippo)) { if (ok) raw.push(ok); return true; }
    ok = p;
  }
  if (d >= 2) raw.push(to);
  return false;
}

export function length(p: Pt[]): number {
  let l = 0;
  for (let i = 1; i < p.length; i++) l += Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y);
  return l;
}

/** 간격이 고른 점들로 다시 나눈다. max를 넘는 길이는 자른다. */
export function resample(p: Pt[], step: number, max = Infinity): Pt[] {
  if (p.length < 2) return p.slice();
  const total = Math.min(length(p), max), n = Math.max(1, Math.round(total / step)), s = total / n;
  const r: Pt[] = [{ ...p[0] }];
  let i = 1, acc = 0, want = s;
  while (i < p.length && r.length <= n) {
    const a = p[i - 1], b = p[i], l = Math.hypot(b.x - a.x, b.y - a.y);
    if (l > 0 && acc + l >= want - 1e-6) {
      const t = Math.min(1, (want - acc) / l);
      r.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      want += s;
    } else { acc += l; i++; }
  }
  return r;
}

/** 손떨림을 없앤 매끄러운 선. 양 끝은 그대로 둔다. */
export function smooth(raw: Pt[], max: number, solids: Solid[]): Pt[] {
  if (raw.length < 2) return raw.slice();
  let p = resample(raw, 4);
  for (let pass = 0; pass < 3; pass++) {
    const q = p.map((v) => ({ ...v })), n = p.length;
    for (let i = 1; i < n - 1; i++) {
      const k = Math.min(3, i, n - 1 - i);
      let x = 0, y = 0, w = 0;
      for (let j = -k; j <= k; j++) { const g = k + 1 - Math.abs(j); x += p[i + j].x * g; y += p[i + j].y * g; w += g; }
      q[i].x = x / w; q[i].y = y / w;
    }
    p = q;
  }
  p = resample(p, STEP, max);
  // 다듬다가 지형에 살짝 파묻힌 점은 밖으로 꺼낸다
  for (const v of p) for (const s of solids) {
    if (s.tag === 'wall') continue;
    const o = nudge(v, s); if (o) { v.x = o.x; v.y = o.y; }
  }
  return p;
}

function nudge(v: Pt, s: Solid): Pt | null {
  const dx = v.x - s.x, dy = v.y - s.y;
  if (dx * dx + dy * dy > (s.bound + LINE_R) * (s.bound + LINE_R)) return null;
  // circleVsSolid의 겹침 깊이만큼 법선 방향으로 옮긴다: 이분 탐색으로 안전한 거리를 찾는다
  if (!circleVsSolid(v.x, v.y, LINE_R - 0.5, s)) return null;
  for (let r = 1; r <= 8; r++) for (let k = 0; k < 12; k++) {
    const a = k * Math.PI / 6, p = { x: v.x + Math.cos(a) * r, y: v.y + Math.sin(a) * r };
    if (!circleVsSolid(p.x, p.y, LINE_R - 0.5, s)) return p;
  }
  return null;
}
