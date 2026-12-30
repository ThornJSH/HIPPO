// 한 단계의 규칙과 진행. 화면과 무관해서 브라우저 밖(tools/)에서도 그대로 돌아간다.
import type { FishKind, Pt, Rock, Stage } from './types.ts';
import { World, boxSolid, circleBody, circleVsSolid, polyBody, roundSolid } from './physics.ts';
import type { Body, Solid } from './physics.ts';
import { HIPPO_R, LINE_R } from './stroke.ts';

export const W = 400, H = 700, DT = 1 / 60;
/** 하품이 처음 닿는 거리, 물고기끼리 옮는 거리 */
export const YAWN_R = 85, SPREAD_R = 62;
/** 하품의 세기. 코앞(6칸 안)은 반드시, 그 밖은 near에서 둘레 끝의 far까지 줄어드는 확률로 잠들고, 옮을 때마다 catchy의 다음 칸으로 약해진다(칸이 끝나면 더 옮지 않는다).
 *  crew는 힘쓰느라 숨찬 조원에게 더하는 값, sleep·nap은 바로 잠든 녀석과 옮은 녀석이 자는 시간(초)의 범위 */
export const YAWN = { near: 0.8, far: 0.15, catchy: [0.5, 0.35, 0.2], crew: 0.2, big: 0.6, sleep: [1.8, 3.4], nap: [1.2, 2.2], bigSleep: [1, 1.5], stir: 0.6, /** 한 번 쓴 뒤 게이지가 차는 빠르기 */ refill: 0.78 };
/** 협동 들어올리기: 한 마리가 위로 당기는 힘, 들리는 빠르기 상한, 최소 인원, 모이는 시간, "영차" 한 번의 길이와 횟수 */
export const LIFT = { force: 1800, speed: 100, min: 3, gather: 1.7, beat: 0.5, beats: 3 };
export interface Squad { phase: 'gather' | 'heave'; t: number; line: Body; hooks: { i: number; side: number; f: Fish; on: boolean }[]; x: number; y: number; beat: number }
export const TUNE = { lineMass: 0.02 };
export const INK_REGEN = 11; // 초당
/** 끊어지는 덩굴: 같은 자리를 자꾸 물리면 닳고(wear 0~1), 다 닳으면 둘레 half마디씩 끊어져 나간다.
 *  spread는 한 번 물린 자리가 번지는 폭(칸), max는 한 번에 닳는 상한, heal은 1초에 아무는 양, gnaw와 coral은 갉작이와 가시 산호가 1초에 닳게 하는 양, mend는 덧그으면 새것이 되는 둘레 */
export const WEAR = { /** 이 세기(빠르기×무게)로 물리면 한 번에 끊어진다. 상한은 max */ bite: 300, spread: 16, max: 0.4, heal: 0.03, half: 3, /** 덩굴에 붙은 녀석마다 1초에 */ nibble: 0.24, gnaw: 0.42, coral: 0.3, mend: 17, frayed: 0.55 };
const CELL = 10, COLS = 40, ROWS = 72;

export const FISH: Record<FishKind, { r: number; mass: number; speed: number; acc: number; rest: number }> = {
  red: { r: 9, mass: 0.84, speed: 200, acc: 1100, rest: 0.6 },
  mini: { r: 6, mass: 0.42, speed: 250, acc: 1400, rest: 0.6 },
  dash: { r: 10, mass: 1.2, speed: 125, acc: 800, rest: 0.5 },
  smart: { r: 9, mass: 0.84, speed: 190, acc: 1100, rest: 0.4 },
  puff: { r: 11, mass: 3.5, speed: 110, acc: 500, rest: 0.4 },
  big: { r: 25, mass: 9, speed: 105, acc: 480, rest: 0.3 },
  gnaw: { r: 10, mass: 1, speed: 190, acc: 1000, rest: 0.2 },
};

export interface Fish { kind: FishKind; b: Body; born: number; ph: number; recoil: number; sleep: number; gen: number; spread: number; mode: 0 | 1 | 2; timer: number; dx: number; dy: number; face: number; /** 갉작이가 덩굴에 매달린 시간 */ bite?: number; /** 들어올리기 조원 */ crew: boolean; /** 들린 틈으로 뛰어드는 시간 */ rush: number;
  /** 버티거나 막 깨어나 눈을 부릅뜬 시간 */ perk?: number; /** 마지막으로 버틴 하품의 번호 */ held?: number;
  /** 틈새꾼: 둘레를 돌다가(0) 노려보고(1) 빈틈으로 달려든다(2) */ scout?: Scout }
export interface Scout { step: 0 | 1 | 2; t: number; gx: number; gy: number; /** 갈 자리까지의 길 지도 */ map: Int16Array; side: number; /** 빈틈이 보이는가(아니면 옆구리를 들이받는다) */ gap: boolean }
export type Ev =
  | { t: 'spawn' | 'hit' | 'thud' | 'rock' | 'charge' | 'puff' | 'crumble' | 'yawn' | 'doze' | 'spot' | 'dive' | 'wake' | 'resist' | 'graft' | 'gather' | 'heave' | 'scatter' | 'gnaw' | 'fray' | 'snap'; x: number; y: number; v: number }
  | { t: 'win' } | { t: 'lose'; why: Why; x: number; y: number };
export type Why = 'fish' | 'fall' | 'urchin' | 'jelly' | 'rock';

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Sim {
  st: Stage;
  w = new World();
  hippo: Body;
  /** 그은 선들. 덧그은 선은 닿은 선에 붙어 한 몸이 된다 */
  lines: Body[] = [];
  used = 0;
  /** 하품 게이지 0~1 */
  gauge = 0;
  yawning = 0;
  squad: Squad | null = null;
  private crewAt = 0;
  fish: Fish[] = [];
  phase: 'ready' | 'run' | 'won' | 'lost' = 'ready';
  why: Why = 'fish';
  t = 0;
  frame = 0;
  events: Ev[] = [];
  /** 가장 가까운 물고기와의 거리(하마 표정용) */
  danger = 999;
  private rnd: () => number;
  /** 하품 주사위. 하품한 때로 씨앗을 정해서, 같은 때 하품하면 늘 같고 다른 때면 달라진다 */
  private luck: () => number = () => 0;
  private yawns = 0;
  private queue: { at: number; kind: FishKind; x: number; y: number; scout?: boolean }[] = [];
  private rocks: Rock[];
  private fieldA = new Int16Array(COLS * ROWS);
  private fieldB = new Int16Array(COLS * ROWS);
  private moving = false;
  private hx = -1;
  private dirty = true;

  constructor(st: Stage) {
    this.st = st;
    this.rnd = rng(st.id * 7919 + 13);
    this.rocks = (st.rocks || []).slice().sort((a, b) => a.at - b.at);
    const w = this.w, noLine = { pass: (b: Body) => b.tag === 'line' || b.tag === 'log' };
    w.solids.push(
      boxSolid(-20, 350, 40, 900, 0, { tag: 'wall', data: noLine }),
      boxSolid(420, 350, 40, 900, 0, { tag: 'wall', data: noLine }),
      boxSolid(200, 30, 400, 40, 0, { tag: 'wall', data: { pass: (b: Body) => b.tag !== 'fish' } }),
    );
    for (const k of st.blocks) {
      const kind = k.kind || 'stone';
      const s = boxSolid(k.x, k.y, k.w, k.h, (k.a || 0) * Math.PI / 180, { tag: kind, move: k.move, spin: k.spin ? k.spin * Math.PI / 180 : undefined, data: { block: k, gone: 0 } });
      if (kind === 'sponge') s.rest = 0.95;
      if (kind === 'slime') s.fric = 0.02;
      if (k.move || k.spin) this.moving = true;
      w.solids.push(s);
    }
    for (const z of st.hazards || []) w.solids.push(roundSolid(z.x, z.y, z.r, { tag: z.kind, move: z.move, data: { hz: z, pass: (b: Body) => b.tag === 'fish' } }));
    this.hippo = w.add(circleBody('hippo', st.hippo.x, st.hippo.y, HIPPO_R, 9, { rest: 0.15, fric: 0.5, ad: 1.2, ld: 0.15 }));
    for (const l of st.logs || []) {
      const a = (l.a || 0) * Math.PI / 180, dx = Math.cos(a) * l.len / 2, dy = Math.sin(a) * l.len / 2;
      const pts: Pt[] = [];
      for (let i = 0; i <= 12; i++) pts.push({ x: l.x - dx + dx * i / 6, y: l.y - dy + dy * i / 6 });
      w.add(polyBody('log', pts, 9, 0.05, { rest: 0.1, fric: 0.5, ld: 0.3, ad: 0.6 }));
    }
    // 조원은 동료 사이를 비집고 자리로 간다
    w.ignore = (a, b) => a.tag === 'fish' && b.tag === 'fish' && (a.data.crew !== b.data.crew) || a.tag === 'fish' && b.tag === 'rock' || a.tag === 'rock' && b.tag === 'fish';
    w.onHit = (a, b, s, v, x, y) => this.hit(a, b, s, v, x, y);
    w.reset();
    for (const n of st.nests) {
      const cnt = n.kind === 'big' ? n.n : Math.max(1, Math.round(n.n * st.count));
      const gap = (n.gap ?? 0.14) * n.n / cnt;
      for (let i = 0; i < cnt; i++) this.queue.push({ at: (n.at ?? 0.25) + i * gap, kind: n.kind, x: n.x, y: n.y });
    }
    this.queue.sort((a, b) => a.at - b.at);
    { // 틈새꾼은 떼 사이사이에 고르게 섞는다. 덩치 큰 녀석은 빼고, 많아도 절반까지만 시킨다
      const can = this.queue.filter((q) => q.kind !== 'big' && q.kind !== 'puff' && q.kind !== 'gnaw'), n = Math.min(st.scouts, Math.ceil(can.length / 2));
      for (let k = 0; k < n; k++) can[Math.floor((k + 0.4) * can.length / n)].scout = true;
    }
  }

  get left() { return Math.max(0, this.st.time - this.t); }
  /** 곧 떨어질 돌(경고 표시용) */
  get warnings() { return this.rocks.filter((r) => r.at - this.t < 1); }

  lineOpts = { rest: 0.12, fric: 0.22, g: 0.35, ld: 0.5, ad: 0.9 };

  /** 막는 동안 잉크가 조금씩 다시 차서, 끝까지 덧그릴 거리가 생긴다 */
  get inkLeft() { return Math.max(0, Math.min(this.st.ink, this.st.ink + this.t * INK_REGEN - this.used)); }

  start(pts: Pt[], len: number) {
    if (this.phase !== 'ready') return;
    this.used = len;
    this.lines.push(this.w.add(this.vine(pts)));
    this.phase = 'run';
  }

  /** 덩굴 몸체. wear는 점마다 닳은 정도 */
  private vine(pts: Pt[], cut: boolean[] = [], wear: number[] = pts.map(() => 0)) { return polyBody('line', pts, LINE_R, TUNE.lineMass, { ...this.lineOpts, data: { wear } }, cut); }

  /** 막는 중에 남은 잉크로 덧긋기. 이미 있는 선에 닿으면 접붙어 한 몸이 된다. */
  graft(pts: Pt[], len: number) {
    if (this.phase !== 'run' || pts.length < 2) return;
    this.used += len;
    let P = pts.slice(), cut: boolean[] = [], wear = pts.map(() => 0), mx = 0, my = 0, L = 0, m = 0, moved = false;
    const joined: Body[] = [];
    for (const b of this.lines) {
      if (!touches(b, pts)) continue;
      joined.push(b);
      const off = P.length; cut[off - 1] = true;
      if (this.squad && this.squad.line === b) { moved = true; for (const h of this.squad.hooks) h.i += off; }
      for (let i = 0; i < b.wp.length; i += 2) { P.push({ x: b.wp[i], y: b.wp[i + 1] }); wear.push(pts.some((p) => Math.hypot(p.x - b.wp[i], p.y - b.wp[i + 1]) < WEAR.mend) ? 0 : b.data.wear[i / 2]); }
      for (let i = 0; i < b.wp.length / 2; i++) if (b.cut[i]) cut[off + i] = true;
      mx += b.vx * b.mass; my += b.vy * b.mass; m += b.mass; L += b.w / b.ii;
    }
    const n = this.vine(P, cut, wear);
    if (joined.length) { n.vx = mx / n.mass; n.vy = my / n.mass; n.w = L * n.ii; }
    for (const b of joined) { this.w.remove(b); this.lines.splice(this.lines.indexOf(b), 1); }
    this.lines.push(this.w.add(n));
    for (const f of this.fish) if (f.kind === 'gnaw' && f.bite && pts.some((p) => Math.hypot(p.x - f.b.x, p.y - f.b.y) < f.b.r + LINE_R + 13)) { f.bite = 0; this.drop(f, true); f.recoil = 1.1; } // 갉작이도 떨어진다
    if (this.squad) { // 덧그은 덩굴에 닿은 조원은 떨어져 나간다
      for (const h of this.squad.hooks) if (pts.some((p) => Math.hypot(p.x - h.f.b.x, p.y - h.f.b.y) < h.f.b.r + LINE_R + 13)) this.drop(h.f, true);
      if (moved) this.squad.line = n;
    }
    const e = pts[pts.length - 1];
    this.events.push({ t: 'graft', x: joined.length ? pts[0].x : e.x, y: joined.length ? pts[0].y : e.y, v: joined.length });
  }

  // ───── 끊어지는 덩굴
  /** (x, y) 가까이를 k만큼 닳게 한다. 한 번에 한 자리만 끊어지고, 끊는 일은 물리 계산이 끝난 뒤에 한다 */
  private chafe(b: Body, x: number, y: number, k: number) {
    if (!this.st.tough || this.phase !== 'run') return; const w: number[] = b.data.wear, p = b.wp;
    for (let i = 0; i < w.length; i++) {
      const d = Math.hypot(p[i * 2] - x, p[i * 2 + 1] - y); if (d >= WEAR.spread) continue; const was = w[i]; w[i] = was + k * (1 - d / WEAR.spread);
      if (was < WEAR.frayed && w[i] >= WEAR.frayed && this.t > this.frayAt) { this.frayAt = this.t + 0.5; this.events.push({ t: 'fray', x: p[i * 2], y: p[i * 2 + 1], v: 1 }); }
      if (w[i] >= 1 && !this.torn) this.torn = { b, i };
    }
  }
  private torn: { b: Body; i: number } | null = null; private frayAt = 0;
  /** 다 닳은 자리를 끊는다. 남은 토막은 서로 닿아 있는 것끼리 한 몸으로 남는다 */
  private snap(b: Body, i: number) {
    const w = b.wp, n = w.length / 2, x = w[i * 2], y = w[i * 2 + 1], runs: number[][] = [[]]; let a = i, z = i;
    while (a > 0 && !b.cut[a - 1] && i - a < WEAR.half) a--; while (z < n - 1 && !b.cut[z] && z - i < WEAR.half) z++;
    for (let k = 0; k < n; k++) { if (k < a || k > z) runs[runs.length - 1].push(k); if (b.cut[k] || (k >= a && k <= z)) if (runs[runs.length - 1].length) runs.push([]); }
    const R = (LINE_R * 2 + 4) ** 2, parts = runs.filter((r) => r.length >= 3), home = parts.map((_, k) => k), root = (k: number): number => (home[k] === k ? k : (home[k] = root(home[k])));
    const near = (p: number[], q: number[]) => p.some((u) => q.some((v) => (w[u * 2] - w[v * 2]) ** 2 + (w[u * 2 + 1] - w[v * 2 + 1]) ** 2 < R));
    for (let p = 0; p < parts.length; p++) for (let q = p + 1; q < parts.length; q++) if (root(p) !== root(q) && near(parts[p], parts[q])) home[root(q)] = root(p);
    this.w.remove(b); this.lines.splice(this.lines.indexOf(b), 1);
    if (this.squad?.line === b) this.squad = this.breakUp();
    for (let g = 0; g < parts.length; g++) {
      if (root(g) !== g) continue; const P: Pt[] = [], cut: boolean[] = [], wear: number[] = [];
      parts.forEach((r, k) => { if (root(k) !== g) return; if (P.length) cut[P.length - 1] = true; for (const u of r) { P.push({ x: w[u * 2], y: w[u * 2 + 1] }); wear.push(Math.min(0.9, b.data.wear[u])); } });
      const v = this.vine(P, cut, wear); v.vx = b.vx - b.w * (v.y - b.y); v.vy = b.vy + b.w * (v.x - b.x); v.w = b.w; this.lines.push(this.w.add(v));
    }
    this.snaps++; this.events.push({ t: 'snap', x, y, v: 1 });
  }
  /** 끊어진 횟수 */ snaps = 0;
  private rub() { // 저절로 아물고, 가시 산호에 닿은 곳은 닳는다
    const thorns = this.w.solids.filter((s) => s.tag === 'coral');
    for (const b of this.lines) {
      const w: number[] = b.data.wear, p = b.wp; for (let i = 0; i < w.length; i++) if (w[i] > 0) w[i] = Math.max(0, w[i] - WEAR.heal * DT);
      if (this.frame % 3 === 0) for (const s of thorns) { let k = -9; for (let i = 0; i < w.length; i++) if (i - k > 3 && circleVsSolid(p[i * 2], p[i * 2 + 1], LINE_R + 1.5, s)) { k = i; this.chafe(b, p[i * 2], p[i * 2 + 1], WEAR.coral * 3 * DT); } }
    }
    if (this.frame % 3 === 1) for (const f of this.fish) { // 덩굴에 붙어서 밀어 대는 녀석은 조금씩 물어뜯는다
      if (f.sleep > 0 || f.kind === 'gnaw') continue; const R = (f.b.r + LINE_R + 2.5) ** 2; let best = R, L: Body | null = null, k = 0;
      for (const b of this.lines) { const p = b.wp; if (f.b.x < b.x0 - f.b.r - 3 || f.b.x > b.x1 + f.b.r + 3 || f.b.y < b.y0 - f.b.r - 3 || f.b.y > b.y1 + f.b.r + 3) continue; for (let i = 0; i < p.length; i += 2) { const d = (p[i] - f.b.x) ** 2 + (p[i + 1] - f.b.y) ** 2; if (d < best) { best = d; L = b; k = i; } } }
      if (L) this.chafe(L, L.wp[k], L.wp[k + 1], WEAR.nibble * (f.kind === 'mini' ? 0.6 : f.kind === 'big' ? 1.5 : 1) * 3 * DT / this.st.tough);
    }
    if (this.torn) { const { b, i } = this.torn; this.torn = null; if (this.lines.includes(b)) this.snap(b, i); }
  }
  /** 갉작이: 하마 가까운 덩굴에 매달려 갉는다. 매달릴 덩굴이 없으면 false(빨간 녀석처럼 하마에게 간다) */
  private gnaw(f: Fish): boolean {
    const b = f.b, h = this.hippo; if (f.recoil > 0.3) return true; let best = 1e9, L: Body | null = null, x = 0, y = 0;
    for (const l of this.lines) for (let i = 0; i < l.wp.length; i += 2) { const X = l.wp[i], Y = l.wp[i + 1], q = Math.hypot(X - h.x, Y - h.y); if (q > 130) continue; const d = Math.hypot(X - b.x, Y - b.y) + q * 0.5; if (d < best) { best = d; L = l; x = X; y = Y; } }
    if (!L) { f.bite = 0; return false; }
    const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy) || 1; f.dx = dx / d; f.dy = dy / d;
    if (d < b.r + LINE_R + 5) {
      const was = f.bite || 0; f.bite = was + DT; b.vx += (dx / d * 30 + L.vx - b.vx) * 0.4; b.vy += (dy / d * 30 + L.vy - b.vy) * 0.4;
      if (f.bite > 0.25) this.chafe(L, x, y, WEAR.gnaw * DT / this.st.tough);
      if (Math.floor(f.bite / 0.4) !== Math.floor(was / 0.4)) this.events.push({ t: 'gnaw', x, y, v: 1 });
      return true;
    }
    f.bite = 0; const v = Math.min(FISH.gnaw.speed * Math.max(0.85, this.st.speed), 40 + d * 5), p = d < 60 ? { x: dx / d, y: dy / d } : this.aim(f);
    b.vx += (p.x * v - b.vx) * 0.1; b.vy += (p.y * v - b.vy) * 0.1; return true;
  }

  /** 하마의 하품: 둘레 물고기가 가까울수록 잘 잠들고, 하품은 물고기끼리 옮으며 약해진다. 친구 하품까지 버틴 녀석은 이번에는 다시 졸지 않는다. */
  yawn(): boolean {
    if (this.phase !== 'run' || !this.st.yawn || this.gauge < 1) return false;
    this.gauge = 0; this.yawning = 0.9; this.yawns++; this.luck = rng(this.st.id * 104729 + this.frame * 7919 + this.yawns);
    for (const f of this.fish) {
      const gap = Math.hypot(f.b.x - this.hippo.x, f.b.y - this.hippo.y) - f.b.r - HIPPO_R, far = YAWN_R - HIPPO_R;
      if (gap < far) this.lull(f, 0, gap < 6 ? 9 : YAWN.near + (YAWN.far - YAWN.near) * (gap - 6) / (far - 6));
    }
    this.events.push({ t: 'yawn', x: this.hippo.x, y: this.hippo.y, v: 1 });
    return true;
  }
  /** 주사위를 굴려 재우거나, 버티게 한다 */
  private lull(f: Fish, gen: number, p: number) {
    if (f.sleep > 0 || f.held === this.yawns) return;
    if (f.crew) p += YAWN.crew; if (f.kind === 'big') p *= YAWN.big;
    if (this.luck() < p) { this.doze(f, gen); return; }
    f.perk = 0.8; if (gen) f.held = this.yawns; // 하마의 하품을 버텨도 옆 친구의 하품에는 한 번 더 흔들린다
    this.events.push({ t: 'resist', x: f.b.x, y: f.b.y, v: gen });
  }
  private doze(f: Fish, gen: number) {
    f.crew = false; f.rush = 0; f.perk = 0; f.bite = 0; if (f.scout) { f.scout.step = 0; f.scout.t = 0; f.scout.gx = -1; }
    const [a, b] = f.kind === 'big' ? YAWN.bigSleep : gen ? YAWN.nap : YAWN.sleep; // 저마다 다른 때에 깬다
    f.sleep = a + (b - a) * this.luck(); f.gen = gen; f.spread = 0.28; f.mode = 0; f.timer = 1.2;
    const dx = f.b.x - this.hippo.x, dy = f.b.y - this.hippo.y, d = Math.hypot(dx, dy) || 1, v = f.kind === 'big' ? 90 : 190; // 스르르 밀려난다
    f.b.vx = dx / d * v; f.b.vy = dy / d * v;
    this.events.push({ t: 'doze', x: f.b.x, y: f.b.y, v: gen });
  }

  private hit(a: Body, b: Body | null, s: Solid | null, v: number, x: number, y: number) {
    const fa = a.tag === 'fish' ? a : b && b.tag === 'fish' ? b : null;
    const other = fa === a ? b : a;
    if (fa && !(other && other.tag === 'fish')) {
      const f = fa.data as Fish;
      if (v > 70 && f.recoil <= 0) {
        f.recoil = f.kind === 'big' ? 0.5 : 0.24;
        if (f.mode === 2) { f.mode = 0; f.timer = 1.6 + this.rnd(); }
        if (other && other.tag === 'line') { this.events.push({ t: 'hit', x, y, v: v * fa.mass }); if (this.st.tough) this.chafe(other, x, y, Math.min(f.kind === 'big' ? WEAR.max * 0.6 : WEAR.max, v * fa.mass / WEAR.bite / this.st.tough)); }
      }
    } else if (!fa && v > 90) this.events.push({ t: 'thud', x, y, v: v * Math.min(a.mass, 10) });
    if (s && s.tag === 'crumble' && a.tag !== 'fish' && !s.data.gone) s.data.gone = this.t + 1.3;
  }

  private spawn(kind: FishKind, x: number, y: number, scout = false) {
    const d = FISH[kind], q = this.rnd() * 6.28, m = kind === 'big' ? 0 : 14;
    const b = circleBody('fish', x + Math.cos(q) * m, y + Math.sin(q) * m, d.r, d.mass, { rest: d.rest, fric: 0.1, g: 0, ld: 0, ad: 4 });
    b.vx = Math.cos(q) * 90; b.vy = Math.sin(q) * 90;
    const f: Fish = { kind, b, born: this.t, ph: this.rnd() * 6.28, recoil: 0.15, sleep: 0, gen: 0, spread: 0, mode: 0, timer: 0.7 + this.rnd() * 0.9, dx: 0, dy: 1, face: 1, crew: false, rush: 0 };
    if (scout) f.scout = { step: 0, t: this.st.rest * 0.5, gx: -1, gy: -1, map: new Int16Array(COLS * ROWS), side: this.rnd() < 0.5 ? -1 : 1, gap: false };
    b.data = f; this.w.add(b); this.fish.push(f);
    this.events.push({ t: 'spawn', x, y, v: 1 });
  }

  // 하마까지의 길 지도. 보통 물고기는 지형만 알고(A), 영리한 물고기는 그은 선의 틈까지 안다(B).
  private field(f: Int16Array, withLine: boolean) {
    const n = COLS * ROWS, R = 7.5;
    f.fill(9999);
    for (const s of this.w.solids) {
      if (s.tag === 'wall' || s.tag === 'urchin' || s.tag === 'jelly') continue;
      const c0 = Math.max(0, Math.floor((s.x - s.bound - R) / CELL)), c1 = Math.min(COLS - 1, Math.floor((s.x + s.bound + R) / CELL));
      const r0 = Math.max(0, Math.floor((s.y - s.bound - R) / CELL)), r1 = Math.min(ROWS - 1, Math.floor((s.y + s.bound + R) / CELL));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const dx = c * CELL + 5 - s.x, dy = r * CELL + 5 - s.y;
        const lx = Math.abs(dx * s.c + dy * s.s) - s.hw, ly = Math.abs(-dx * s.s + dy * s.c) - s.hh;
        if (Math.max(lx, 0) ** 2 + Math.max(ly, 0) ** 2 < R * R) f[r * COLS + c] = -1;
      }
    }
    if (withLine) for (const b of this.w.bodies) if (b.pts) {
      const p = b.wp, rr = b.r + 8;
      for (let i = 0; i < p.length; i += 2) {
        const c0 = Math.max(0, Math.floor((p[i] - rr) / CELL)), c1 = Math.min(COLS - 1, Math.floor((p[i] + rr) / CELL));
        const r0 = Math.max(0, Math.floor((p[i + 1] - rr) / CELL)), r1 = Math.min(ROWS - 1, Math.floor((p[i + 1] + rr) / CELL));
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (Math.hypot(c * CELL + 5 - p[i], r * CELL + 5 - p[i + 1]) < rr) f[r * COLS + c] = -1;
      }
    }
    const from: number[] = [], hc = Math.max(0, Math.min(COLS - 1, Math.floor(this.hippo.x / CELL))), hr = Math.max(0, Math.min(ROWS - 1, Math.floor(this.hippo.y / CELL)));
    for (let r = Math.max(0, hr - 1); r <= Math.min(ROWS - 1, hr + 1); r++) for (let c = Math.max(0, hc - 1); c <= Math.min(COLS - 1, hc + 1); c++) from.push(r * COLS + c);
    this.flood(f, from);
  }
  /** 시작 칸들에서 물처럼 번지며 칸마다 거리를 적는다. -1은 막힌 칸 */
  private flood(f: Int16Array, from: number[]) {
    const n = COLS * ROWS, q = this.q; let head = 0, tail = 0; for (const i of from) { f[i] = 0; q[tail++] = i; }
    while (head < tail) {
      const i = q[head++], c = i % COLS, d = f[i] + 1;
      if (c > 0 && f[i - 1] > d) { f[i - 1] = d; q[tail++] = i - 1; }
      if (c < COLS - 1 && f[i + 1] > d) { f[i + 1] = d; q[tail++] = i + 1; }
      if (i >= COLS && f[i - COLS] > d) { f[i - COLS] = d; q[tail++] = i - COLS; }
      if (i < n - COLS && f[i + COLS] > d) { f[i + COLS] = d; q[tail++] = i + COLS; }
    }
  }
  private q = new Int32Array(COLS * ROWS * 2);

  private aim(f: Fish, F = f.kind === 'smart' || f.rush > 0 ? this.fieldB : this.fieldA, hx = this.hippo.x, hy = this.hippo.y): Pt {
    const b = f.b;
    const dx = hx - b.x, dy = hy - b.y, d = Math.hypot(dx, dy) || 1;
    // 곧장 보이면 직진
    let clear = true;
    for (let s = 12; s < d - 20; s += 9) {
      const c = Math.floor((b.x + dx / d * s) / CELL), r = Math.floor((b.y + dy / d * s) / CELL);
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS || F[r * COLS + c] === -1) { clear = false; break; }
    }
    if (clear) return { x: dx / d, y: dy / d };
    const c = Math.max(0, Math.min(COLS - 1, Math.floor(b.x / CELL))), r = Math.max(0, Math.min(ROWS - 1, Math.floor(b.y / CELL)));
    let best = F[r * COLS + c]; if (best < 0) best = 9998;
    let tx = 0, ty = 0, found = false;
    for (let R = 1; R <= 2 && !found; R++) for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
      const cc = c + j, rr = r + i;
      if (cc < 0 || rr < 0 || cc >= COLS || rr >= ROWS) continue;
      const v = F[rr * COLS + cc];
      if (v >= 0 && v < best) { best = v; tx = cc * CELL + 5 - b.x; ty = rr * CELL + 5 - b.y; found = true; }
    }
    if (!found) return { x: dx / d, y: dy / d };
    const l = Math.hypot(tx, ty) || 1;
    return { x: tx / l, y: ty / l };
  }

  private swim(f: Fish) {
    const d = FISH[f.kind], b = f.b, sp = this.st.speed;
    f.recoil -= DT; f.timer -= DT; if (f.perk) f.perk = Math.max(0, f.perk - DT);
    if (f.sleep > 0) {
      f.sleep -= DT; f.spread -= DT;
      if (f.spread <= 0 && f.gen < YAWN.catchy.length) {
        const p = YAWN.catchy[f.gen]; f.spread = 99;
        for (const o of this.fish) if (o.sleep <= 0 && Math.hypot(o.b.x - b.x, o.b.y - b.y) < SPREAD_R + o.b.r) this.lull(o, f.gen + 1, p);
      }
      if (f.sleep <= 0) { f.perk = 0.55; f.recoil = 0.3; this.events.push({ t: 'wake', x: b.x, y: b.y, v: f.kind === 'big' ? 2 : 1 }); }
      b.vx *= 0.965; b.vy += (-22 - b.vy) * 0.035;
      if (f.kind === 'puff') b.r += (11 - b.r) * 0.12;
      return;
    }
    if (f.kind === 'puff') { // 부풀었다 줄었다
      const k = (this.t - f.born + f.ph * 0.2) % 3.4, was = f.mode;
      f.mode = k > 1.7 ? 1 : 0;
      if (f.mode && !was) this.events.push({ t: 'puff', x: b.x, y: b.y, v: 1 });
      b.r += ((f.mode ? 23 : 11) - b.r) * 0.12;
      b.ii = 1 / (0.5 * b.mass * b.r * b.r);
    }
    if (f.kind === 'gnaw' && this.gnaw(f)) return;
    if (f.crew) return; // 조원은 crewStep이 움직인다
    f.rush -= DT;
    if (f.scout && this.scout(f, f.scout)) return;
    let v = d.speed * sp, acc = d.acc * sp;
    if (f.kind === 'dash' || f.kind === 'big') {
      if (f.mode === 0 && f.timer <= 0) { const p = this.aim(f); f.mode = 1; f.timer = 0.5; f.dx = p.x; f.dy = p.y; this.events.push({ t: 'charge', x: b.x, y: b.y, v: b.r }); }
      else if (f.mode === 1) {
        b.vx *= 0.9; b.vy *= 0.9;
        if (f.timer <= 0) { const p = this.aim(f); f.dx = p.x; f.dy = p.y; f.mode = 2; f.timer = f.kind === 'big' ? 0.7 : 0.45; }
        return;
      } else if (f.mode === 2) {
        const V = (f.kind === 'big' ? 300 : 520) * sp;
        b.vx += (f.dx * V - b.vx) * 0.2; b.vy += (f.dy * V - b.vy) * 0.2;
        if (f.timer <= 0) { f.mode = 0; f.timer = (f.kind === 'big' ? 1.6 : 1.3) + this.rnd() * 0.8; }
        return;
      }
    }
    if (f.recoil > 0) acc *= 0.12;
    const lifting = this.squad && this.squad.phase === 'heave' && this.squad.t < LIFT.beat * (LIFT.beats - 0.8);
    const p = this.aim(f);
    if (this.st.roam && f.rush <= 0) { // 저마다 한쪽으로 휘어 들어와서 위에만 몰리지 않는다. 가까이에서는 덩굴을 따라 미끄러진다
      const dx = this.hippo.x - b.x, dy = this.hippo.y - b.y, d = Math.hypot(dx, dy) || 1, g = this.st.roam * (d > 90 ? Math.min(0.95, 0.45 + (d - 90) / 260) : 0.4) * (f.ph > 3.14 ? 1 : -1) * (0.7 + 0.3 * Math.sin(this.t * 0.9 + f.ph * 5));
      p.x -= dy / d * g; p.y += dx / d * g; const l = Math.hypot(p.x, p.y) || 1; p.x /= l; p.y /= l;
    }
    const k = Math.sin(this.t * 5 + f.ph) * 0.38, c = Math.cos(k), s = Math.sin(k);
    v *= 0.9 + 0.2 * Math.sin(this.t * 2.3 + f.ph * 3);
    if (lifting && f.kind !== 'big') { const dx = b.x - this.hippo.x, dy = b.y - this.hippo.y, d = Math.hypot(dx, dy) || 1; if (d < 150) { p.x = dx / d; p.y = dy / d; v *= 0.7; } } // 드는 동안 나머지는 비켜 준다
    let ax = ((p.x * c - p.y * s) * v - b.vx) * 9, ay = ((p.x * s + p.y * c) * v - b.vy) * 9;
    const m = Math.hypot(ax, ay); if (m > acc) { ax *= acc / m; ay *= acc / m; }
    b.vx += ax * DT; b.vy += ay * DT;
  }

  // ───── 틈새꾼
  /** 돌아갈 자리를 고른다: 옆이나 아래, 그리고 하마까지 트인 길이 짧은 곳일수록 좋다 */
  private lookout(f: Fish, s: Scout) {
    const B = this.fieldB, h = this.hippo, D = this.reach, cell = (x: number, y: number) => Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL))) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL)));
    for (let i = 0; i < D.length; i++) D[i] = B[i] === -1 ? -1 : 9999;
    this.flood(D, [cell(f.b.x, f.b.y)]); let best = 1e9, bi = -1; s.side = -s.side;
    for (let k = 0; k < 10; k++) for (const R of [78, 112, 150]) { // 하마 둘레의 자리들. a는 아래가 양수
      const a = -0.35 + k * (Math.PI + 0.7) / 9, x = h.x + Math.cos(a) * R, y = h.y + Math.sin(a) * R; if (x < 14 || x > W - 14 || y > H - 12 || y < 60) continue;
      const i = cell(x, y); if (D[i] < 0 || D[i] > 9000) continue;
      const v = Math.min(B[i] > 9000 ? 40 : B[i], 40) + D[i] * 0.12 - Math.sin(a) * 9 + (Math.sign(Math.cos(a)) === s.side ? 0 : 9) + this.rnd() * 12; if (v < best) { best = v; bi = i; s.gx = x; s.gy = y; }
    }
    if (bi < 0) { s.gx = -1; return; }
    for (let i = 0; i < D.length; i++) s.map[i] = B[i] === -1 ? -1 : 9999;
    this.flood(s.map, [bi]);
  }
  private reach = new Int16Array(COLS * ROWS);
  /** 틈새꾼의 한 걸음. true면 여기서 다 움직였다 */
  private scout(f: Fish, s: Scout): boolean {
    const b = f.b, d = FISH[f.kind], sp = this.st.speed, h = this.hippo, st = this.st; s.t += DT;
    const c = Math.max(0, Math.min(ROWS - 1, Math.floor(b.y / CELL))) * COLS + Math.max(0, Math.min(COLS - 1, Math.floor(b.x / CELL))), way = this.fieldB[c], open = way >= 0 && way < 9000;
    const go = (p: Pt, v: number, k: number) => { b.vx += (p.x * v - b.vx) * k; b.vy += (p.y * v - b.vy) * k; };
    if (s.step === 0) { // 둘레를 돈다
      if (s.t < st.rest * 0.5) { b.vx *= 0.97; b.vy *= 0.97; return true; }
      if (s.gx < 0 || (this.frame + Math.floor(f.ph * 10)) % 40 === 0 && s.map[c] < 0) { this.lookout(f, s); if (s.gx < 0) { if (s.t > 2) { s.t = 0; } return false; } }
      const D = Math.hypot(s.gx - b.x, s.gy - b.y), near = Math.hypot(b.x - h.x, b.y - h.y);
      if (D < 20 || s.t > 3.2 + st.rest || (s.t > 0.8 && open && way < 13 && near > 55)) { s.step = 1; s.t = 0; s.gap = open && way < 34; this.events.push({ t: 'spot', x: b.x, y: b.y, v: s.gap ? 2 : 1 }); return true; }
      go(this.aim(f, s.map, s.gx, s.gy), Math.max(215, d.speed) * Math.max(0.9, sp), 0.09); return true;
    }
    if (s.step === 1) { // 노려본다
      b.vx *= 0.86; b.vy *= 0.86; const D = Math.hypot(h.x - b.x, h.y - b.y) || 1; f.dx = (h.x - b.x) / D; f.dy = (h.y - b.y) / D;
      if (s.t > st.stare) { s.step = 2; s.t = 0; this.events.push({ t: 'dive', x: b.x, y: b.y, v: 1 }); }
      return true;
    }
    // 달려든다: 빈틈이 있으면 그리로, 없으면 옆구리를 들이받는다
    f.rush = s.gap ? 0.1 : 0; go(this.aim(f, s.gap ? this.fieldB : this.fieldA), Math.max(180, d.speed) * Math.max(0.85, sp) * st.dive, 0.14); f.rush = 0;
    if (s.t > (s.gap ? 1.5 : 0.8) || (f.recoil > 0 && s.t > 0.15 && !s.gap)) { s.step = 0; s.t = 0; s.gx = -1; }
    return true;
  }

  // ───── 협동 들어올리기
  private drop(f: Fish, hit: boolean) { f.crew = false; if (hit) { f.recoil = 0.5; const dx = f.b.x - this.hippo.x, dy = f.b.y - this.hippo.y, d = Math.hypot(dx, dy) || 1; f.b.vx = dx / d * 260; f.b.vy = dy / d * 260; } }
  private breakUp(): null {
    const q = this.squad!; for (const h of q.hooks) h.f.crew = false;
    this.events.push({ t: 'scatter', x: q.x, y: q.y, v: 1 }); this.crewAt = this.t + this.st.crew!.every * 0.8;
    return null;
  }
  /** 갈고리 i의 자리: 덩굴 바깥쪽에 입을 댄 곳 */
  private hookAt(b: Body, i: number, side: number, r: number): Pt {
    const w = b.wp, n = w.length / 2, a = Math.max(0, i - 1), c = Math.min(n - 1, i + 1);
    const tx = w[c * 2] - w[a * 2], ty = w[c * 2 + 1] - w[a * 2 + 1], l = Math.hypot(tx, ty) || 1, d = LINE_R + r + 0.5;
    return { x: w[i * 2] - ty / l * d * side, y: w[i * 2 + 1] + tx / l * d * side };
  }
  /** 덩굴의 양 끝 가운데 물기 좋은 쪽을 골라 자리를 나눈다 */
  private form(size: number) {
    const team = this.fish.filter((f) => f.sleep <= 0 && !f.scout && f.rush <= 0 && (f.kind === 'red' || f.kind === 'mini' || f.kind === 'smart') && this.t - f.born > 0.6);
    if (team.length < LIFT.min + 1) return;
    let best: { b: Body; spots: { i: number; side: number }[]; x: number; y: number; s: number } | null = null;
    for (const b of this.lines) {
      const n = b.wp.length / 2, ends: [number, number][] = [[0, 1], [n - 1, -1]];
      for (let i = 0; i < n - 1; i++) if (b.cut[i]) ends.push([i, -1], [i + 1, 1]);
      for (const [e, dir] of ends) {
        const spots: { i: number; side: number }[] = [];
        for (let k = 1; k < 26 && spots.length < size; k += 4) {
          const i = e + dir * k; if (i < 1 || i > n - 2 || b.cut[i] || b.cut[i - 1]) break;
          const A = this.hookAt(b, i, 1, 9), B = this.hookAt(b, i, -1, 9), h = this.hippo;
          const side = Math.hypot(A.x - h.x, A.y - h.y) > Math.hypot(B.x - h.x, B.y - h.y) ? 1 : -1, p = side > 0 ? A : B;
          if (p.x < 10 || p.x > 390 || this.w.solids.some((s) => s.tag !== 'wall' && circleVsSolid(p.x, p.y, 7, s))) continue;
          spots.push({ i, side });
        }
        if (spots.length < LIFT.min) continue;
        const x = b.wp[e * 2], y = b.wp[e * 2 + 1], near = team.reduce((a, f) => a + Math.hypot(f.b.x - x, f.b.y - y), 0) / team.length;
        const s = spots.length * 30 - near * 0.5 + y * 0.1 - Math.hypot(x - this.hippo.x, y - this.hippo.y) * 0.3;
        if (!best || s > best.s) best = { b, spots, x, y, s };
      }
    }
    if (!best) return;
    const q: Squad = { phase: 'gather', t: 0, line: best.b, hooks: [], x: best.x, y: best.y, beat: 0 };
    for (const sp of best.spots) {
      const p = this.hookAt(best.b, sp.i, sp.side, 9);
      let bf: Fish | null = null, bd = 330;
      for (const f of team) { const d = Math.hypot(f.b.x - p.x, f.b.y - p.y); if (!f.crew && d < bd) { bd = d; bf = f; } }
      if (!bf) continue;
      bf.crew = true; q.hooks.push({ ...sp, f: bf, on: false });
    }
    if (q.hooks.length < LIFT.min) { for (const h of q.hooks) h.f.crew = false; return; }
    this.squad = q; this.events.push({ t: 'gather', x: q.x, y: q.y, v: q.hooks.length });
  }
  private crewStep(size: number, every: number) {
    if (!this.crewAt) this.crewAt = Math.max(3, every * 0.88); // 첫 하품이 찰 무렵에 처음 모인다
    const q = this.squad;
    if (!q) { if (this.t >= this.crewAt) { this.crewAt = this.t + 0.4; this.form(size); } return; }
    q.t += DT; q.hooks = q.hooks.filter((h) => h.f.crew);
    if (q.hooks.length < LIFT.min) { this.squad = this.breakUp(); return; }
    const b = q.line; let on = 0, X = 0, Y = 0;
    for (const h of q.hooks) { // 제자리로 헤엄쳐 가서 문다
      const f = h.f.b, p = this.hookAt(b, h.i, h.side, f.r), dx = p.x - f.x, dy = p.y - f.y, d = Math.hypot(dx, dy) || 1, v = Math.min(h.on ? 420 : 300, d * 14);
      if (d < 9) h.on = true; else if (d > 40) h.on = false;
      const k = h.on ? 0.6 : 0.2; f.vx += (dx / d * v - f.vx) * k; f.vy += (dy / d * v - f.vy) * k;
      if (h.on) { on++; X += b.wp[h.i * 2]; Y += b.wp[h.i * 2 + 1]; h.f.face = f.x < b.wp[h.i * 2] ? 1 : -1; }
      const lx = b.wp[h.i * 2] - f.x, ly = b.wp[h.i * 2 + 1] - f.y, l = Math.hypot(lx, ly) || 1; h.f.dx = h.on ? lx / l : dx / d; h.f.dy = h.on ? ly / l : dy / d; // 바라보는 쪽(그림용)
    }
    if (on) { q.x = X / on; q.y = Y / on; }
    if (q.phase === 'gather') {
      if ((on === q.hooks.length && q.t > 0.9) || q.t > LIFT.gather) {
        if (on < LIFT.min) { this.squad = this.breakUp(); return; }
        q.phase = 'heave'; q.t = 0; q.beat = 0; q.hooks = q.hooks.filter((h) => h.on || ((h.f.crew = false), false));
      }
      return;
    }
    const n = Math.floor(q.t / LIFT.beat);
    if (n >= LIFT.beats) { // 다 들었으면 틈으로 뛰어든다
      for (const f of this.fish) if (f.sleep <= 0 && Math.hypot(f.b.x - q.x, f.b.y - q.y) < 130) f.rush = 1.3;
      for (const h of q.hooks) h.f.crew = false;
      this.squad = null; this.crewAt = this.t + every; return;
    }
    if (n >= q.beat) { q.beat = n + 1; this.events.push({ t: 'heave', x: q.x, y: q.y, v: q.hooks.length }); for (const f of this.fish) if (!f.crew && f.sleep <= 0) f.rush = 0.7; }
    const pull = q.t % LIFT.beat < LIFT.beat * 0.72 ? 1.15 : 0.6, out = Math.sign(q.x - this.hippo.x) * 0.22;
    for (const h of q.hooks) if (h.on) {
      const rx = b.wp[h.i * 2] - b.x, ry = b.wp[h.i * 2 + 1] - b.y; if (b.vy + b.w * rx < -LIFT.speed * this.st.crew!.power) continue;
      const jy = -LIFT.force * this.st.crew!.power * pull * (h.f.kind === 'mini' ? 0.7 : 1) * DT, jx = -jy * out;
      b.vx += jx * b.im; b.vy += jy * b.im; b.w += (rx * jy - ry * jx) * b.ii;
    }
  }

  private flow() {
    for (const k of this.st.currents || []) for (const b of this.w.bodies) {
      const f = b.tag === 'fish' ? 0.35 : 1;
      if (!b.pts) {
        if (Math.abs(b.x - k.x) < k.w / 2 && Math.abs(b.y - k.y) < k.h / 2) { b.vx += k.ax * f * DT; b.vy += k.ay * f * DT; }
        continue;
      }
      let n = 0, cx = 0, cy = 0; const p = b.wp;
      for (let i = 0; i < p.length; i += 2) if (Math.abs(p[i] - k.x) < k.w / 2 && Math.abs(p[i + 1] - k.y) < k.h / 2) { n++; cx += p[i]; cy += p[i + 1]; }
      if (!n) continue;
      const m = b.mass * n / (p.length / 2), jx = k.ax * m * DT, jy = k.ay * m * DT;
      b.vx += jx * b.im; b.vy += jy * b.im; b.w += ((cx / n - b.x) * jy - (cy / n - b.y) * jx) * b.ii;
    }
  }

  step() {
    if (this.phase !== 'run') return;
    this.t += DT; this.frame++;
    while (this.queue.length && this.queue[0].at <= this.t) { const s = this.queue.shift()!; this.spawn(s.kind, s.x, s.y, s.scout); }
    while (this.rocks.length && this.rocks[0].at <= this.t) {
      const r = this.rocks.shift()!;
      this.w.add(circleBody('rock', r.x, 40, r.r, r.r * r.r * 0.03, { rest: 0.1, fric: 0.6, g: 0.75, ld: 0.3, ad: 0.5 }));
      this.events.push({ t: 'rock', x: r.x, y: 70, v: r.r });
    }
    const S = this.w.solids;
    for (let i = S.length - 1; i >= 0; i--) if (S[i].data && S[i].data.gone && this.t > S[i].data.gone) {
      this.events.push({ t: 'crumble', x: S[i].x, y: S[i].y, v: S[i].hw }); S.splice(i, 1); this.dirty = true;
    }
    const cell = Math.floor(this.hippo.x / CELL) * 100 + Math.floor(this.hippo.y / CELL);
    if (this.dirty || cell !== this.hx || (this.moving && this.frame % 8 === 0)) { this.field(this.fieldA, false); this.hx = cell; this.dirty = false; }
    if ((this.st.crew || this.fish.some((f) => f.kind === 'smart' || f.scout)) && this.frame % 8 === 1) this.field(this.fieldB, true);
    for (const f of this.fish) this.swim(f);
    if (this.st.crew) this.crewStep(this.st.crew.size, this.st.crew.every);
    this.flow();
    this.w.step(DT); if (this.st.tough) this.rub();

    const h = this.hippo;
    let near = 999;
    for (const f of this.fish) {
      const d = Math.hypot(f.b.x - h.x, f.b.y - h.y) - f.b.r - h.r;
      if (f.sleep > 0) continue;
      if (d < near) near = d;
      if (d < 0.6) return this.lose('fish', f.b.x, f.b.y);
    }
    this.danger = near;
    if (this.st.yawn && this.gauge < 1) this.gauge = Math.min(1, this.gauge + DT * (near < 45 ? 0.34 : near < 110 ? 0.2 : 0.07) * (this.yawns ? YAWN.refill : 1));
    this.yawning -= DT;
    for (const b of this.w.bodies) if (b.tag === 'rock' && Math.hypot(b.x - h.x, b.y - h.y) - b.r - h.r < 0.6) return this.lose('rock', b.x, b.y);
    for (const s of S) if ((s.tag === 'urchin' || s.tag === 'jelly') && Math.hypot(s.x - h.x, s.y - h.y) - s.hw - h.r < 0.6) return this.lose(s.tag, s.x, s.y);
    if (h.y > H + 25) return this.lose('fall', h.x, H - 20);
    if (this.t >= this.st.time) { this.phase = 'won'; this.events.push({ t: 'win' }); }
  }

  private lose(why: Why, x: number, y: number) {
    this.phase = 'lost'; this.why = why;
    this.events.push({ t: 'lose', why, x, y });
  }

  /** 이긴 뒤나 진 뒤에도 물리만 움직여 화면이 굳지 않게 한다. 승패는 더 바뀌지 않는다. */
  coast() {
    if (this.phase === 'won') for (const f of this.fish) {
      const dx = f.b.x - this.hippo.x, dy = f.b.y - this.hippo.y, d = Math.hypot(dx, dy) || 1;
      f.b.vx += (dx / d * 260 - f.b.vx) * 0.06; f.b.vy += (dy / d * 260 - f.b.vy) * 0.06;
    }
    this.w.step(DT);
  }
}

function touches(b: Body, pts: Pt[]): boolean {
  const w = b.wp, R = (LINE_R * 2 + 3) ** 2;
  for (const p of pts) for (let i = 0; i < w.length; i += 2) if ((w[i] - p.x) ** 2 + (w[i + 1] - p.y) ** 2 < R) return true;
  return false;
}
