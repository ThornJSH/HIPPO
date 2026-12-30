// 한 단계의 장면 그리기와 입자 효과.
import type { Sim } from '../game/sim.ts';
import { LIFT, YAWN_R, H, W } from '../game/sim.ts';
import type { FishKind, Stage } from '../game/types.ts';
import { circle, drawFish, drawHippo, drawLog, drawNest, drawPearl, drawRock, drawSolid, drawVine, drawWorn, INK, strands, txt } from './art.ts';
import type { Ctx, Images } from './art.ts';
import type { Wear } from './party.ts';

interface Bit { x: number; y: number; vx: number; vy: number; r: number; life: number; max: number; col: string; kind: 'dot' | 'bubble' | 'ring' | 'leaf' | 'text'; s?: string }
interface Pose { x: number; y: number; a: number }

const TINT = [ // [위, 아래, 섞는 세기, 뒷그림을 가져오는 가로 위치]
  ['#3fd0e8', '#0f8fb8', 0.32, 0.5], ['#5cc7a8', '#24597a', 0.5, 0.58], ['#4b3f8f', '#120f33', 0.72, 0.46],
  ['#5b7fa6', '#1b2b48', 0.66, 0.54], ['#f08fb0', '#3f2a72', 0.58, 0.42],
  ['#4a35a6', '#150d40', 0.82, 0.46], ['#23276e', '#7a4f9a', 0.8, 0.54], // 숨은 방 둘
] as const;

export class Scene {
  bits: Bit[] = [];
  shake = 0;
  born: number[] = [];
  /** 하마가 단 장식 */ wear: Wear | null = null;
  private poses = new Map<object, Pose>();
  private bg: HTMLCanvasElement | null = null;
  private bgKey = '';
  make: (w: number, h: number) => HTMLCanvasElement;
  img: Images;
  constructor(img: Images, make: (w: number, h: number) => HTMLCanvasElement) { this.img = img; this.make = make; }

  /** 하품을 버틴 녀석의 말풍선은 한 번에 둘까지만 */ private told = 0; private wakeAt = 0;
  reset() { this.bits = []; this.told = 0; this.wakeAt = 0; this.shake = 0; this.poses.clear(); }

  /** 물리 한 칸 전의 자세를 적어 두고, 그릴 때 사이를 메운다(느린 화면과 120Hz에서도 매끄럽다). */
  remember(sim: Sim) {
    for (const o of [...sim.w.bodies, ...sim.w.solids]) { const p = this.poses.get(o); if (p) { p.x = o.x; p.y = o.y; p.a = o.a; } else this.poses.set(o, { x: o.x, y: o.y, a: o.a }); }
  }
  private at(o: { x: number; y: number; a: number }, k: number): Pose {
    const p = this.poses.get(o); if (!p) return o;
    return { x: p.x + (o.x - p.x) * k, y: p.y + (o.y - p.y) * k, a: p.a + (o.a - p.a) * k };
  }

  // 배경: 흐리게 뭉갠 뒷그림 + 장 색깔. 앞의 발판과 헷갈리지 않게 멀리 보낸다.
  background(c: Ctx, w: number, h: number, ch: number, t: number) {
    const key = `${ch}|${Math.round(w)}|${Math.round(h)}`;
    if (key !== this.bgKey) {
      this.bgKey = key; const q = 0.34, bw = Math.ceil(w * q), bh = Math.ceil(h * q), m = this.make(bw, bh), g = m.getContext('2d')! as Ctx;
      const [top, bot, mix, pos] = TINT[ch], s = Math.max(bh / 600, bw / 800) * 1.06;
      g.imageSmoothingQuality = 'high'; g.drawImage(this.img.background, (bw - 800 * s) * pos, (bh - 600 * s) * 0.7, 800 * s, 600 * s);
      const l = g.createLinearGradient(0, 0, 0, bh); l.addColorStop(0, top); l.addColorStop(1, bot); g.globalAlpha = mix; g.fillStyle = l; g.fillRect(0, 0, bw, bh);
      g.globalAlpha = 0.16; g.fillStyle = '#dff8ff'; g.fillRect(0, 0, bw, bh); g.globalAlpha = 1; this.bg = m;
    }
    c.imageSmoothingEnabled = true; c.drawImage(this.bg!, 0, 0, w, h);
    c.save(); c.globalCompositeOperation = 'screen'; // 물속 빛줄기
    for (let i = 0; i < 4; i++) { const x = w * (0.1 + i * 0.27) + Math.sin(t * 0.3 + i) * 18; const l = c.createLinearGradient(0, 0, 0, h * 0.75); l.addColorStop(0, `rgba(200,245,255,${ch > 1 && ch !== 4 ? 0.07 : 0.16})`); l.addColorStop(1, 'rgba(200,245,255,0)'); c.fillStyle = l; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 34, 0); c.lineTo(x - 30 + i * 12, h * 0.75); c.lineTo(x - 100 + i * 12, h * 0.75); c.fill(); }
    c.restore();
    for (let i = 0; i < 12; i++) { const s = 14 + (i * 37) % 22, y = h - ((t * s + i * 97) % (h + 30)), x = (i * 83) % w + Math.sin(t + i) * 7; circle(c, x, y, 2 + i % 4); c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1.2; c.stroke(); }
  }

  events(sim: Sim) {
    for (const e of sim.events) {
      if (e.t === 'hit') { this.burst(e.x, e.y, 3, '#eaffb0', 60, 'dot'); this.shake = Math.max(this.shake, Math.min(5, e.v * 0.006)); }
      else if (e.t === 'thud') { this.burst(e.x, e.y, 4, '#d8c79a', 70, 'dot'); this.shake = Math.max(this.shake, Math.min(4, e.v * 0.002)); }
      else if (e.t === 'spawn') this.burst(e.x, e.y, 3, '#fff', 40, 'bubble');
      else if (e.t === 'rock') this.burst(e.x, e.y, 6, '#cfd6da', 60, 'dot');
      else if (e.t === 'crumble') { this.burst(e.x, e.y, 18, '#c9b08a', 130, 'dot', e.v); this.shake = 5; }
      else if (e.t === 'graft') { this.burst(e.x, e.y, 9, '#8fdc4e', 90, 'leaf'); if (e.v) this.say(e.x, e.y - 24, '접붙기!', '#e9ff9a'); }
      else if (e.t === 'gather') this.say(e.x, e.y - 34, '모여라!', '#ffd9a0');
      else if (e.t === 'fray') { this.say(e.x, e.y - 24, '투둑', '#ffc27a'); this.burst(e.x, e.y, 5, '#d9b45a', 60, 'leaf'); }
      else if (e.t === 'gnaw') this.burst(e.x, e.y, 3, '#cfe86a', 60, 'dot');
      else if (e.t === 'snap') { this.say(e.x, e.y - 26, '툭! 끊어졌다', '#ff8a6a'); this.burst(e.x, e.y, 16, '#8fdc4e', 130, 'leaf'); this.shake = Math.max(this.shake, 6); }
      else if (e.t === 'heave') { this.say(e.x, e.y - 30, '영차!', '#ffd84a'); this.shake = Math.max(this.shake, 2.5); this.burst(e.x, e.y + 8, 4, '#fff', 70, 'dot'); }
      else if (e.t === 'scatter') this.say(e.x, e.y - 30, '우르르~', '#bdeefb');
      else if (e.t === 'yawn') { this.told = 2; for (let i = 0; i < 3; i++) this.bits.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: YAWN_R * (1 - i * 0.22), life: 0.75 + i * 0.12, max: 0.75 + i * 0.12, col: '#ffe9a8', kind: 'ring' }); this.say(e.x, e.y - 50, '하아암~', '#fff3c2'); }
      else if (e.t === 'doze' && e.v > 0) { this.bits.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: 34, life: 0.4, max: 0.4, col: '#ffe9a8', kind: 'ring' }); }
      else if (e.t === 'resist' && this.told-- > 0) this.say(e.x, e.y - 20, '흥!', '#ffd9a0');
      else if (e.t === 'wake' && sim.t > this.wakeAt) { this.wakeAt = sim.t + 1.2; this.say(e.x, e.y - 20, '번쩍!', '#ffe48a'); }
      else if (e.t === 'lose') { if (e.why !== 'fall') this.burst(sim.hippo.x, sim.hippo.y, 22, '#dff6ff', 190, 'bubble'); this.shake = 9; }
      else if (e.t === 'win') for (let i = 0; i < 26; i++) this.bits.push({ x: sim.hippo.x, y: sim.hippo.y, vx: Math.cos(i) * (60 + i * 7), vy: Math.sin(i * 1.7) * 150 - 90, r: 5, life: 1.5, max: 1.5, col: ['#ff7aa8', '#ffd84a', '#8fdc4e', '#7fd8ff'][i % 4], kind: i % 3 ? 'dot' : 'leaf' });
    }
  }
  say(x: number, y: number, s: string, col: string) { this.bits.push({ x: Math.max(50, Math.min(350, x)), y, vx: 0, vy: -26, r: 19, life: 1, max: 1, col, kind: 'text', s }); }
  burst(x: number, y: number, n: number, col: string, v: number, kind: Bit['kind'], spread = 0) {
    if (this.bits.length > 220) return;
    for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, q = v * (0.4 + Math.random() * 0.8); this.bits.push({ x: x + (Math.random() - 0.5) * 2 * spread, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q, r: kind === 'bubble' ? 2 + Math.random() * 5 : 1.5 + Math.random() * 2.5, life: 0.35 + Math.random() * 0.45, max: 0.8, col, kind }); }
  }
  tick(dt: number) {
    this.shake *= Math.exp(-dt * 9);
    for (const b of this.bits) { b.life -= dt; b.x += b.vx * dt; b.y += b.vy * dt; const d = Math.exp(-dt * 2.4); if (b.kind !== 'text') { b.vx *= d; b.vy *= d; } if (b.kind === 'bubble') b.vy -= 60 * dt; if (b.kind === 'leaf') b.vy += 90 * dt; }
    this.bits = this.bits.filter((b) => b.life > 0);
  }

  draw(c: Ctx, sim: Sim, k: number, t: number, o: { pearl: number; loseT: number; winT: number; preview?: { p: { x: number; y: number }[]; bad: boolean } | null; hint?: number; /** 덧그을 곳(힌트를 켰을 때) */ guide?: { x: number; y: number }[] | null }) {
    const st: Stage = sim.st, h = this.at(sim.hippo, k);
    // 물살
    for (const q of st.currents || []) {
      const x0 = Math.max(0, q.x - q.w / 2), y0 = q.y - q.h / 2, x1 = Math.min(W, q.x + q.w / 2), a = Math.atan2(q.ay, q.ax), sp = 60 + Math.hypot(q.ax, q.ay) * 0.22;
      c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, q.h); c.clip(); c.fillStyle = 'rgba(210,250,255,.15)'; c.fillRect(x0, y0, x1 - x0, q.h);
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round';
      const D = Math.hypot(x1 - x0, q.h) + 40, cx = (x0 + x1) / 2; c.translate(cx, q.y); c.rotate(a);
      for (let r = -5; r <= 5; r++) for (let i = 0; i < 6; i++) { const u = ((i / 6 + r * 0.137 + 5 + t * sp / D) % 1) * D - D / 2, v = r * 27; c.globalAlpha = 0.55; c.beginPath(); c.moveTo(u - 14, v); c.quadraticCurveTo(u - 5, v + 3 * Math.sin(t * 3 + i), u + 6, v); c.moveTo(u, v - 5); c.lineTo(u + 7, v); c.lineTo(u, v + 5); c.stroke(); }
      c.restore();
    }
    // 움직이는 발판의 길
    for (const s of sim.w.solids) if (s.move) { c.save(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 3; c.setLineDash([2, 9]); c.lineCap = 'round'; c.beginPath(); c.moveTo(s.base.x - s.move.dx, s.base.y - s.move.dy); c.lineTo(s.base.x + s.move.dx, s.base.y + s.move.dy); c.stroke(); c.restore(); }
    const groups = new Map<string, { x: number; y: number; kinds: { kind: FishKind; n: number }[] }>();
    for (const n of st.nests) { const id = `${n.x},${n.y}`, g = groups.get(id) || { x: n.x, y: n.y, kinds: [] }; g.kinds.push({ kind: n.kind, n: n.kind === 'big' ? n.n : Math.max(1, Math.round(n.n * st.count)) }); groups.set(id, g); }
    for (const g of groups.values()) drawNest(c, g.x, g.y, g.kinds, t, sim.phase === 'run' && sim.t < 4);
    for (const s of sim.w.solids) if (s.tag !== 'jelly') { const p = this.at(s, k); drawSolid(c, s, p.x, p.y, p.a, t, 0); }
    if (o.pearl < 1) drawPearl(c, st.pearl.x, st.pearl.y, t, o.pearl);
    for (const b of sim.w.bodies) if (b.tag === 'log') { const p = this.at(b, k); drawLog(c, strands(b, p.x, p.y, p.a)[0]); }
    // 힌트 선
    if (o.hint) { c.save(); c.globalAlpha = 0.55 + 0.3 * Math.sin(t * 4); c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([1, 13]); c.beginPath(); const n = st.hint; for (let i = 0; i < n.length; i += 2) c.lineTo(n[i], n[i + 1]); c.stroke(); c.setLineDash([]); circle(c, n[0], n[1], 9); c.fillStyle = '#ffd84a'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke(); c.restore(); }
    const fear = sim.phase === 'run' ? Math.max(0, 1 - sim.danger / 70) : 0;
    const popped = o.loseT > 0 && sim.why !== 'fall' ? 1 : 0;
    drawHippo(c, this.img.hippo, h.x, h.y - (popped ? o.loseT * 26 : 0), sim.hippo.r, t, { tilt: Math.max(-0.35, Math.min(0.35, sim.hippo.vx * 0.002)) + (popped ? Math.sin(t * 4) * 0.2 : 0), danger: fear, yawn: sim.yawning, joy: o.winT > 0 ? 1 : 0, popped, sad: o.loseT > 0, wear: this.wear });
    for (const b of sim.w.bodies) if (b.tag === 'rock') { const p = this.at(b, k); drawRock(c, p.x, p.y, b.r, p.a); }
    sim.lines.forEach((b) => { const p = this.at(b, k); drawVine(c, strands(b, p.x, p.y, p.a), Math.min(1, sim.t * 1.6)); if (sim.st.tough) drawWorn(c, b, p.x, p.y, p.a, t); });
    for (const s of sim.w.solids) if (s.tag === 'jelly') { const p = this.at(s, k); drawSolid(c, s, p.x, p.y, 0, t, 0); }
    for (const f of sim.fish) { const p = this.at(f.b, k), g = Math.min(1, 0.4 + (sim.t - f.born) * 3); drawFish(c, f, p.x, p.y, f.b.r * g, t, h); }
    const q = sim.squad;
    if (q && sim.phase === 'run') { // 모이는 자리와 남은 시간, 들어올리는 화살표
      c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
      if (q.phase === 'gather') { const p = Math.min(1, q.t / LIFT.gather); c.lineWidth = 7; c.strokeStyle = 'rgba(18,48,60,.55)'; circle(c, q.x, q.y, 27); c.stroke(); c.lineWidth = 4; c.strokeStyle = '#ff9d2b'; c.beginPath(); c.arc(q.x, q.y, 27, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); c.stroke(); }
      else for (const d of [-1, 1]) { const y = q.y - 26 - ((t * 60) % 14); c.beginPath(); c.moveTo(q.x + d * 26 - 8, y + 8); c.lineTo(q.x + d * 26, y); c.lineTo(q.x + d * 26 + 8, y + 8); c.lineWidth = 7; c.strokeStyle = INK; c.stroke(); c.lineWidth = 3.6; c.strokeStyle = '#ffd84a'; c.stroke(); }
      c.restore();
    }
    if (o.guide && !o.preview) { c.save(); c.globalAlpha = 0.65 + 0.35 * Math.sin(t * 7); c.lineCap = 'round'; c.lineJoin = 'round'; for (const [w, col, d] of [[25, 'rgba(255,238,120,.42)', 0], [10.5, INK, 12], [6.5, '#fff', 12]] as const) { c.lineWidth = w; c.strokeStyle = col; c.setLineDash(d ? [1, d] : []); c.beginPath(); for (const q of o.guide) c.lineTo(q.x, q.y); c.stroke(); } c.restore(); }
    if (o.preview && o.preview.p.length > 1) drawVine(c, [o.preview.p], 0, o.preview.bad);
    if (st.dark) { // 어둠: 하마 둘레만 환하다
      const g = c.createRadialGradient(h.x, h.y, 70, h.x, h.y, 330); g.addColorStop(0, 'rgba(10,8,32,0)'); g.addColorStop(0.5, 'rgba(10,8,32,.34)'); g.addColorStop(1, 'rgba(10,8,32,.6)'); c.fillStyle = g; c.fillRect(-3000, -1500, 6400, 4000);
      for (const f of sim.fish) if (f.sleep <= 0) { const p = this.at(f.b, k); circle(c, p.x + f.face * f.b.r * 0.5, p.y - f.b.r * 0.26, Math.max(1.6, f.b.r * 0.2)); c.fillStyle = 'rgba(255,240,150,.9)'; c.fill(); }
    }
    if (sim.phase === 'run') for (const r of sim.warnings) { const q = Math.abs(Math.sin(t * 12)); c.save(); c.globalAlpha = 0.5 + 0.5 * q; txt(c, '!', r.x, 88, 34, '#ffd84a', { stroke: '#8f1d16', sw: 7 }); c.restore(); }
    this.effects(c);
  }
  /** 입자와 글자 */
  effects(c: Ctx) {
    for (const b of this.bits) {
      const a = Math.min(1, b.life / b.max * 1.6); c.globalAlpha = a;
      if (b.kind === 'ring') { circle(c, b.x, b.y, b.r * (1 - (b.life / b.max) ** 2)); c.lineWidth = 7 * b.life / b.max + 1; c.strokeStyle = b.col; c.stroke(); }
      else if (b.kind === 'text') txt(c, b.s!, b.x, b.y, b.r, b.col, { stroke: INK, sw: 5 });
      else if (b.kind === 'bubble') { circle(c, b.x, b.y, b.r); c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.stroke(); }
      else if (b.kind === 'leaf') { c.save(); c.translate(b.x, b.y); c.rotate(b.x * 0.1 + b.life * 5); c.beginPath(); c.ellipse(0, 0, 6, 3, 0, 0, 6.28); c.fillStyle = b.col; c.fill(); c.restore(); }
      else { circle(c, b.x, b.y, b.r); c.fillStyle = b.col; c.fill(); }
      c.globalAlpha = 1;
    }
  }
}
