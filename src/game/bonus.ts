// 숨은 방 두 곳의 규칙. 피하는 단계와 달리 지는 일이 없고, 줍고 모으기만 한다.
//  1 반짝이 동굴: 떠다니는 반짝이를 선 하나로 꿴다. 하품하면 피라니아가 잠들며 물고 있던 보물을 놓친다.
//  2 별비 내리는 밤: 선으로 미끄럼틀을 놓아 떨어지는 별을 하마에게 굴려 보낸다. 하품하면 둘레 별이 빨려 온다.
// 화면과 무관해서 브라우저 밖(tools/)에서도 돌아간다. 50단계의 규칙(sim.ts, physics.ts)은 건드리지 않는다.
import { DT, FISH, rng } from './sim.ts';
import type { Fish } from './sim.ts';
import { World, boxSolid, circleBody, polyBody, roundSolid } from './physics.ts';
import type { Body, Solid } from './physics.ts';
import type { FishKind, Pt } from './types.ts';
import { HIPPO_R, LINE_R, smooth } from './stroke.ts';

export type RoomId = 1 | 2;
export const ROOMS: Record<RoomId, { name: string; tip: string; time: number; /** 여는 데 필요한 수 */ need: number; gift: string }> = {
  1: { name: '반짝이 동굴', tip: '선 하나로 반짝이를 여러 개 꿰어 보세요', time: 32, need: 30, gift: '조개 머리핀' },
  2: { name: '별비 내리는 밤', tip: '선으로 미끄럼틀을 놓아 별을 하마에게 보내요', time: 36, need: 20, gift: '별 왕관' },
};
/** 방 1은 깬 단계 수, 방 2는 별 셋을 모두 받은 단계 수로 열린다 */
export function progress(id: RoomId, stars: Record<string, number>) {
  let n = 0; for (const k in stars) if (id === 1 ? stars[k] & 1 : (stars[k] & 7) === 7) n++;
  return n;
}
export const roomOpen = (id: RoomId, stars: Record<string, number>) => progress(id, stars) >= ROOMS[id].need;

export type BonusEv = { t: string; x: number; y: number; v: number; s?: string };
interface Common { t: number; time: number; score: number; gauge: number; yawning: number; ink: number; inkMax: number; hippo: Pt; fish: Fish[]; events: BonusEv[]; done: boolean }

const seg = (px: number, py: number, a: Pt, b: Pt) => {
  const ex = b.x - a.x, ey = b.y - a.y, q = Math.max(0, Math.min(1, ((px - a.x) * ex + (py - a.y) * ey) / (ex * ex + ey * ey || 1)));
  return Math.hypot(px - a.x - ex * q, py - a.y - ey * q);
};
const mkFish = (kind: FishKind, x: number, y: number, vx: number, ph: number): Fish => {
  const b = circleBody('fish', x, y, FISH[kind].r + 3, 1); b.vx = vx;
  return { kind, b, born: 0, ph, recoil: 0, sleep: 0, gen: 0, spread: 0, mode: 0, timer: 0, dx: Math.sign(vx), dy: 0, face: vx < 0 ? -1 : 1, crew: false, rush: 0 };
};

// ───────── 방 1
export type GemKind = 0 | 1 | 2 | 3;
export interface Gem {
  x: number; y: number; vx: number; vy: number; kind: GemKind; big: boolean; r: number; ph: number;
  /** 꿰인 순서(없으면 -1) */ on: number;
  /** 하마에게 날아가는 중이면 0~1 */ fly: number; wait: number; fx: number; fy: number;
}
/** 떼 지어 떠가는 모양들. 가운데가 (0,0)이고 간격은 손가락으로 한 번에 지나기 좋게 잡았다. */
const SHAPES: ((q: (n: number) => GemKind) => [number, number, GemKind][])[] = [
  (q) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI * (1 + i / 7); return [Math.cos(a) * 105, Math.sin(a) * 80 + 40, q(0)]; }), // 무지개
  (q) => Array.from({ length: 9 }, (_, i) => [(i - 4) * 32, Math.sin(i * 0.9) * 42, q(i % 2)]), // 물결
  () => ([[0, -22], [30, -50], [66, -46], [80, -10], [58, 28], [30, 56], [0, 82], [-30, 56], [-58, 28], [-80, -10], [-66, -46], [-30, -50]] as const).map(([x, y]) => [x, y, 1 as GemKind]), // 하트
  (q) => Array.from({ length: 10 }, (_, i) => [(i % 5 - 2) * 40, i < 5 ? -34 : 34, q(i < 5 ? 0 : 1)]), // 두 줄: 한 줄씩 꿰면 같은 빛깔
  (q) => Array.from({ length: 9 }, (_, i) => { const a = i * 0.85, r = 18 + i * 9; return [Math.cos(a) * r, Math.sin(a) * r, q(0)]; }), // 소용돌이
  (q) => Array.from({ length: 8 }, (_, i) => [(i - 3.5) * 34, i % 2 ? 32 : -32, q(i % 2)]), // 톱니
];

export class GemRoom implements Common {
  id = 1 as const;
  t = 0; time = ROOMS[1].time; score = 0; gauge = 0.4; yawning = 0; ink = 460; inkMax = 460; done = false;
  hippo = { x: 200, y: 590 };
  gems: Gem[] = []; fish: Fish[] = []; events: BonusEv[] = [];
  /** 지금 긋는 선에 꿰인 것 */ strung: Gem[] = [];
  best = 0; private wave = 0; private school = 0; private rnd: () => number; private order: number[]; private last: Pt | null = null;
  constructor(seed = 1) {
    this.rnd = rng(seed * 6151 + 5);
    this.order = SHAPES.map((_, i) => i); for (let i = this.order.length - 1; i > 0; i--) { const j = Math.floor(this.rnd() * (i + 1)); [this.order[i], this.order[j]] = [this.order[j], this.order[i]]; }
  }
  private gem(x: number, y: number, vx: number, vy: number, kind: GemKind, big = false): Gem { const g: Gem = { x, y, vx, vy, kind, big, r: big ? 19 : 13, ph: this.rnd() * 6.28, on: -1, fly: -1, wait: 0, fx: 0, fy: 0 }; this.gems.push(g); return g; }
  private spawn() {
    while (this.wave * 2.7 <= this.t + 0.01 && this.t < this.time - 4) {
      const i = this.wave++, dir = i % 2 ? -1 : 1, y = [210, 390, 290, 440, 180, 350][i % 6] + (this.rnd() - 0.5) * 30;
      const base = Math.floor(this.rnd() * 4), q = (n: number) => ((base + n) % 4) as GemKind, v = 62 + i * 1.6, x0 = i ? (dir > 0 ? -150 : 550) : 60; // 첫 떼는 바로 보이게
      for (const [dx, dy, k] of SHAPES[this.order[i % SHAPES.length]](q)) this.gem(x0 + dx, y + dy, v * dir, 0, k);
    }
    const S = [7, 16, 25]; // 보물을 문 피라니아 떼
    if (this.school < S.length && this.t >= S[this.school]) {
      const dir = this.school++ % 2 ? -1 : 1;
      for (let i = 0; i < 6; i++) { const f = mkFish(i % 2 ? 'mini' : 'red', dir > 0 ? -30 - i * 38 : 430 + i * 38, 505 + (i % 2 ? 26 : -26), 78 * dir, i * 1.3); f.b.data = { gem: true, kind: Math.floor(this.rnd() * 4) }; this.fish.push(f); }
      this.events.push({ t: 'school', x: dir > 0 ? 60 : 340, y: 450, v: 1 });
    }
  }
  /** 선이 지나간 자리의 반짝이를 꿴다. 새로 꿰인 수를 돌려준다. */
  pen(p: Pt, first: boolean): number {
    if (this.done) return 0;
    if (first) { this.strung = []; this.last = p; }
    const a = this.last || p; let n = 0;
    const hit = this.gems.filter((g) => g.on < 0 && g.fly < 0 && seg(g.x, g.y, a, p) < g.r + 11).sort((g, h) => Math.hypot(g.x - a.x, g.y - a.y) - Math.hypot(h.x - a.x, h.y - a.y));
    for (const g of hit) { g.on = this.strung.length; this.strung.push(g); n++; this.events.push({ t: 'thread', x: g.x, y: g.y, v: this.strung.length }); }
    this.ink = Math.max(0, this.ink - (first ? 0 : Math.hypot(p.x - a.x, p.y - a.y))); this.last = p;
    return n;
  }
  /** 손을 떼면 꿰인 것이 하마에게 간다. 많이 꿸수록 값이 커지고, 셋 이상이 모두 같은 빛깔이면 두 배. */
  release(): { n: number; pts: number; same: boolean } {
    const s = this.strung, n = s.length; this.strung = []; this.last = null;
    if (!n) return { n, pts: 0, same: false };
    const same = n >= 3 && s.every((g) => g.kind === s[0].kind), pts = worth(s.map((g) => (g.big ? 5 : 1)), same);
    s.forEach((g, i) => { g.fly = 0; g.wait = 0.1 + i * 0.055; g.fx = g.x; g.fy = g.y; });
    this.score += pts; this.best = Math.max(this.best, n); if (this.gauge < 1) { this.gauge = Math.min(1, this.gauge + n * 0.07); if (this.gauge >= 1) this.events.push({ t: 'full', x: 0, y: 0, v: 0 }); }
    this.events.push({ t: 'string', x: s[n - 1].x, y: s[n - 1].y, v: n, s: `${n}개 +${pts}` }); if (same) this.events.push({ t: 'same', x: s[0].x, y: s[0].y, v: n });
    return { n, pts, same };
  }
  yawn() {
    if (this.done || this.gauge < 1) return false;
    this.gauge = 0; this.yawning = 0.9; this.events.push({ t: 'yawn', x: this.hippo.x, y: this.hippo.y, v: 1 });
    for (const f of this.fish) if (Math.hypot(f.b.x - this.hippo.x, f.b.y - this.hippo.y) < 140) this.doze(f, 0);
    return true;
  }
  private doze(f: Fish, gen: number) {
    if (f.sleep > 0) return; f.sleep = 99; f.spread = 0.22; f.gen = gen;
    if (f.b.data?.gem) { this.gem(f.b.x, f.b.y - 6, (this.rnd() - 0.5) * 16, -26 - this.rnd() * 14, f.b.data.kind, true); f.b.data = null; }
    this.events.push({ t: 'doze', x: f.b.x, y: f.b.y, v: gen });
  }
  step() {
    if (this.done) return;
    this.t += DT; this.yawning -= DT; this.spawn(); this.ink = Math.min(this.inkMax, this.ink + (this.last ? 0 : 420 * DT));
    for (const g of this.gems) {
      if (g.fly >= 0) { if ((g.wait -= DT) < 0) { g.fly += DT * 2.6; const k = Math.min(1, g.fly), e = k * k * (3 - 2 * k); g.x = g.fx + (this.hippo.x - g.fx) * e; g.y = g.fy + (this.hippo.y - 8 - g.fy) * e - Math.sin(k * Math.PI) * 46; if (g.fly >= 1) this.events.push({ t: 'got', x: g.x, y: g.y, v: g.big ? 5 : 1 }); } }
      else if (g.on < 0) { g.x += g.vx * DT; g.y += (g.vy + Math.sin(this.t * 2.2 + g.ph) * 7) * DT; if (g.big) g.vy *= 0.985; }
    }
    this.gems = this.gems.filter((g) => g.fly < 1 && (g.on >= 0 || (g.vx > 0 ? g.x < 560 : g.x > -160)));
    for (const f of this.fish) {
      if (f.sleep > 0) { f.spread -= DT; f.b.vx *= 0.96; f.b.vy += (12 - f.b.vy) * 0.03; if (f.spread <= 0 && f.gen < 6) { f.spread = 1e9; for (const o of this.fish) if (o.sleep <= 0 && Math.hypot(o.b.x - f.b.x, o.b.y - f.b.y) < 92) this.doze(o, f.gen + 1); } }
      else f.b.vy = Math.sin(this.t * 3 + f.ph) * 14;
      f.b.x += f.b.vx * DT; f.b.y += f.b.vy * DT;
    }
    this.fish = this.fish.filter((f) => f.b.y < 760 && (f.sleep > 0 || (f.b.vx > 0 ? f.b.x < 440 : f.b.x > -40)));
    if (this.t >= this.time) { this.release(); this.done = true; this.events.push({ t: 'end', x: 200, y: 300, v: this.score }); }
  }
}
/** 꿴 값: 낱개 값의 합에, 하나 더 꿸 때마다 1씩 커지는 덤을 더한다 */
export const worth = (vals: number[], same: boolean) => (vals.reduce((a, b) => a + b, 0) + vals.length * (vals.length - 1) / 2) * (same ? 2 : 1);

// ───────── 방 2
export interface Vine { b: Body; born: number; life: number }
export class StarRoom implements Common {
  id = 2 as const;
  t = 0; time = ROOMS[2].time; score = 0; gauge = 0.3; yawning = 0; ink = 440; inkMax = 440; done = false;
  hippo = { x: 200, y: 600 };
  fish: Fish[] = []; events: BonusEv[] = []; w = new World(); vines: Vine[] = []; best = 0; fell = 0;
  pull = 0; private run = 0; private runAt = -9; private rnd: () => number; private next = 0.4; private penning = false; private n = 0; private pegs: Solid[] = [];
  static VINE = 7;
  /** 하마와 별구름이 머무는 자리. 서로 어긋나 있어서 그때마다 미끄럼틀을 새로 놓게 된다. */
  static SPOTS = [200, 95, 300, 150, 260];
  static SKY = [110, 290, 200, 330, 80, 230, 120, 310];
  cloud = 110;
  private glide(t: number, at: number[], stay: number) {
    const leg = t / stay, i = Math.floor(leg), q = Math.min(1, (leg - i) * stay / 1.6), a = at[Math.max(0, i - 1) % at.length], z = at[i % at.length];
    return a + (z - a) * q * q * (3 - 2 * q);
  }
  constructor(seed = 1) {
    this.rnd = rng(seed * 4099 + 11);
    const w = this.w, noLine = { pass: (b: Body) => b.tag === 'line' }; w.gravity = 900;
    w.ignore = (a, b) => a.tag === 'line' && b.tag === 'line';
    w.solids.push(boxSolid(-20, 350, 40, 1400, 0, { tag: 'wall', data: noLine, rest: 0.5 }), boxSolid(420, 350, 40, 1400, 0, { tag: 'wall', data: noLine, rest: 0.5 }));
    // 떠서 자는 피라니아: 별이 통통 튄다
    const P: [number, number, FishKind, number][] = [[95, 250, 'red', 34], [305, 300, 'smart', -34], [200, 415, 'puff', 60]];
    P.forEach(([x, y, k, dx], i) => { const s = roundSolid(x, y, 17, { tag: 'peg', data: noLine, rest: 0.75, move: { dx, dy: 0, period: 8 + i, phase: i * 0.3 } }); this.pegs.push(s); w.solids.push(s); const f = mkFish(k, x, y, i % 2 ? -1 : 1, i * 2); f.b.r = 17; f.sleep = 99; this.fish.push(f); });
    w.onHit = (a, _b, s, v, x, y) => { if (a.tag === 'star' && s?.tag === 'peg' && v > 60) this.events.push({ t: 'boing', x, y, v }); };
    w.reset();
  }
  get stars() { return this.w.bodies.filter((b) => b.tag === 'star'); }
  pen(p: Pt, first: boolean, len = 0) { if (first) this.penning = true; this.ink = Math.max(0, this.ink - len); void p; return 0; }
  /** 그은 선은 제자리에 매달려 미끄럼틀이 되고, 잠시 뒤 사라진다 */
  place(pts: Pt[]) {
    this.penning = false; if (this.done || pts.length < 2) return;
    this.vines.push({ b: this.w.add(polyBody('line', pts, LINE_R, 1, { im: 0, ii: 0, g: 0, fric: 0.02, rest: 0.25 })), born: this.t, life: StarRoom.VINE });
  }
  drop() { this.penning = false; }
  yawn() {
    if (this.done || this.gauge < 1) return false;
    this.gauge = 0; this.yawning = 0.9; this.pull = 1.7; this.events.push({ t: 'yawn', x: this.hippo.x, y: this.hippo.y, v: 1 }); return true;
  }
  step() {
    if (this.done) return;
    this.t += DT; this.yawning -= DT; this.pull -= DT; if (!this.penning) this.ink = Math.min(this.inkMax, this.ink + 95 * DT);
    this.cloud = this.glide(this.t, StarRoom.SKY, 5.1);
    if (this.t >= this.next && this.t < this.time - 3.5) { // 별은 별구름에서만 떨어진다. 구름도 한자리에 머물다 옮겨 간다.
      this.next += 0.27 - 0.06 * this.t / this.time; const big = ++this.n % 11 === 0, r = big ? 14 : 9.5;
      const x = Math.max(24, Math.min(376, this.cloud + (this.rnd() - 0.5) * 62));
      const b = circleBody('star', x, 92, r, big ? 1.6 : 0.8, { rest: 0.35, fric: 0.05, g: 0.3, ld: 1.25, ad: 0.6 }); b.vy = 40; b.w = (this.rnd() - 0.5) * 5; b.data = { big, id: this.n }; this.w.add(b);
    }
    this.hippo.x = this.glide(this.t, StarRoom.SPOTS, 7.2);
    for (const v of this.vines) if (this.t - v.born > v.life) { this.w.remove(v.b); this.events.push({ t: 'fade', x: v.b.x, y: v.b.y, v: 1 }); }
    this.vines = this.vines.filter((v) => this.t - v.born <= v.life);
    const H = this.hippo;
    if (this.pull > 0) for (const b of this.stars) { const dx = H.x - b.x, dy = H.y - b.y, d = Math.hypot(dx, dy) || 1; if (d < 230) { b.vx += (dx / d * 430 - b.vx) * 0.13; b.vy += (dy / d * 430 - b.vy) * 0.13; } }
    this.w.step(DT);
    this.pegs.forEach((s, i) => { const b = this.fish[i].b; b.x = s.x; b.y = s.y; });
    for (const b of this.stars) {
      if (Math.hypot(b.x - H.x, b.y - H.y) < HIPPO_R + b.r + 5) {
        const v = b.data.big ? 5 : 1; this.score += v; this.run = this.t - this.runAt < 1.1 ? this.run + 1 : 1; this.runAt = this.t; this.best = Math.max(this.best, this.run);
        this.events.push({ t: 'catch', x: b.x, y: b.y, v: this.run, s: v > 1 ? '+5' : '' });
        if (this.run % 10 === 0) { this.score += 10; this.events.push({ t: 'chain', x: H.x, y: H.y - 50, v: this.run, s: `${this.run}개 연달아! +10` }); }
        if (this.gauge < 1) { this.gauge = Math.min(1, this.gauge + 0.05 * v ** 0.5); if (this.gauge >= 1) this.events.push({ t: 'full', x: 0, y: 0, v: 0 }); }
        this.w.remove(b);
      } else if (b.y > 730) { this.fell++; this.w.remove(b); }
    }
    if (this.t >= this.time) { this.done = true; this.events.push({ t: 'end', x: 200, y: 300, v: this.score }); }
  }
}
export type Room = GemRoom | StarRoom;
export const makeRoom = (id: RoomId, seed: number): Room => (id === 1 ? new GemRoom(seed) : new StarRoom(seed));
/** 숨은 방에서 그을 수 있는 곳: 놀이판 안이면 어디든 */
export const inside = (p: Pt) => p.x > 4 && p.x < 396 && p.y > 84 && p.y < 696;
export const tidy = (raw: Pt[], max: number) => smooth(raw, max, []);
