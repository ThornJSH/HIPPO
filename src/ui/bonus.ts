// 숨은 방의 화면 흐름과 입력: 문이 열림 → 놀이 → 결과. 규칙은 game/bonus.ts, 그림은 render/bonus.ts.
import { DT, YAWN_R } from '../game/sim.ts';
import { inside, makeRoom, ROOMS, tidy } from '../game/bonus.ts';
import type { Room, RoomId } from '../game/bonus.ts';
import { length } from '../game/stroke.ts';
import type { Pt } from '../game/types.ts';
import { drawFish, drawHippo, drawVine, INK, rr, star, strands, txt } from '../render/art.ts';
import { drawCave, drawClam, drawCloud, drawFallStar, drawGem, drawLeafBoat, drawNight, gemColor, glowDoor, twinkle } from '../render/bonus.ts';
import { store } from '../save.ts';
import type { App } from './app.ts';

// 배경 가락: 새로 지은 짧은 되풀이(다섯 음)
const N = (s: number) => 261.63 * 2 ** (s / 12);
const TUNE: Record<RoomId, number[]> = { 1: [12, 7, 16, 14, 19, 16, 12, 7, 9, 4, 14, 12, 16, 19, 14, -1], 2: [7, -1, 12, 14, -1, 16, 14, -1, 9, -1, 12, 7, -1, 4, 7, -1] };
const DOOR = 2.3; // 문이 열리는 시간

export class BonusView {
  app: App; id: RoomId; room: Room; after: () => void;
  at = 0; endT = 0; first = false; record = false;
  private raw: Pt[] = []; private line: Pt[] = []; private len = 0; private acc = 0; private slow = 1; private beat = 0; private n = 0; private told = 0; private pool = 0;
  private was = new WeakMap<object, Pt>();
  constructor(app: App, id: RoomId, after: () => void) { this.app = app; this.id = id; this.after = after; this.room = makeRoom(id, 1 + Math.floor(app.t * 997) % 9999); app.scene.reset(); }

  get drawing() { return this.raw.length > 0; }
  private get live() { return this.at > DOOR && !this.room.done; }

  pen(p: Pt, first: boolean) {
    if (!this.live) return; const r = this.room;
    if (!this.raw.length) {
      if (!inside(p) || r.ink < 40) return;
      this.raw = [p]; this.len = 0; this.pool = r.ink; r.pen(p, true); this.sync(); return;
    }
    if (this.len >= this.pool - 1 || !inside(p)) return;
    const a = this.raw[this.raw.length - 1], d = Math.hypot(p.x - a.x, p.y - a.y); if (d < 2) return;
    const k = Math.min(1, (this.pool - this.len) / d), q = { x: a.x + (p.x - a.x) * k, y: a.y + (p.y - a.y) * k };
    this.raw.push(q); this.len += d * k; this.line = tidy(this.raw, this.pool); void first;
    if (r.id === 1) r.pen(q, false); else r.pen(q, false, d * k);
    this.app.host.sound.play('draw', 1 - this.len / this.pool); this.sync();
  }
  release(tap: boolean) {
    const r = this.room, l = this.line, long = length(l) >= 24; this.raw = []; this.line = []; this.len = 0;
    if (r.id === 1) r.release(); else if (long && !tap) { r.place(l); this.app.host.sound.play('set'); } else r.drop();
    if (tap) this.yawn(); this.sync();
  }
  yawn() { if (this.live && this.room.yawn()) this.app.host.buzz(30); this.sync(); }

  /** 규칙이 남긴 일을 소리와 효과로 옮긴다 */
  private sync() {
    const S = this.app.host.sound, F = this.app.scene;
    for (const e of this.room.events) {
      if (e.t !== 'doze' || e.v > 0) S.play(e.t, e.v);
      if (e.t === 'thread') F.burst(e.x, e.y, 5, '#fff6c0', 80, 'dot');
      else if (e.t === 'string') { F.say(e.x, e.y - 26, e.s!, e.v >= 7 ? '#ffd84a' : '#fff'); if (e.v >= 5) this.app.host.buzz(20); }
      else if (e.t === 'same') F.say(e.x, e.y - 52, '같은 빛깔! 두 배', '#ffc1e0');
      else if (e.t === 'got') F.burst(e.x, e.y, 3, '#fff6c0', 60, 'dot');
      else if (e.t === 'yawn') { for (let i = 0; i < 3; i++) F.bits.push({ x: e.x, y: e.y, vx: 0, vy: 0, r: (this.id === 2 ? 230 : YAWN_R * 1.6) * (1 - i * 0.22), life: 0.75 + i * 0.12, max: 0.75 + i * 0.12, col: '#ffe9a8', kind: 'ring' }); F.say(e.x, e.y - 56, '하아암~', '#fff3c2'); }
      else if (e.t === 'catch') { F.burst(e.x, e.y, 3, '#ffe48a', 70, 'dot'); if (e.s) F.say(e.x, e.y - 30, e.s, '#ffd84a'); }
      else if (e.t === 'chain') F.say(e.x, e.y - 26, e.s!, '#ffd84a');
      else if (e.t === 'fade') F.burst(e.x, e.y, 8, '#8fdc4e', 80, 'leaf', 40);
      else if (e.t === 'school') this.told = this.room.t;
      else if (e.t === 'end') { this.finish(); for (let i = 0; i < 30; i++) F.bits.push({ x: 200, y: 330, vx: Math.cos(i) * (70 + i * 8), vy: Math.sin(i * 1.7) * 180 - 90, r: 5, life: 1.6, max: 1.6, col: ['#ff93c2', '#ffd84a', '#7fe08a', '#7fd8ff'][i % 4], kind: i % 3 ? 'dot' : 'leaf' }); }
    }
    this.room.events.length = 0;
  }
  private finish() {
    const s = this.app.save, k = String(this.id), was = s.rooms[k];
    this.raw = []; this.line = []; this.len = 0;
    this.first = was === undefined; this.record = !this.first && this.room.score > was; s.rooms[k] = Math.max(was || 0, this.room.score); store(s); this.app.dress();
  }

  tick(dt: number) {
    const before = this.at; this.at += dt; if (!before) this.app.host.sound.play('door');
    if (this.at > 1.2 && !this.room.done) { this.beat -= dt; if (this.beat <= 0) { const q = TUNE[this.id][this.n++ % 16]; this.beat += this.id === 1 ? 0.23 : 0.3; if (q >= 0) this.app.host.sound.play('note', N(q)); } }
    this.app.scene.tick(dt);
    if (this.at < DOOR) return;
    if (this.room.done) { this.endT += dt; return; }
    const want = this.drawing && this.app.dragging && this.len < this.pool - 1 ? 0.45 : 1; this.slow += (want - this.slow) * Math.min(1, dt * 16);
    this.acc += dt * this.slow; let n = 0;
    while (this.acc >= DT && n++ < 4 && !this.room.done) { this.acc -= DT; this.keep(); this.room.step(); this.sync(); }
    if (n > 4) this.acc = 0;
  }
  // 물리 한 칸 사이를 메워 느린 화면에서도 매끄럽게 보이게 한다
  private things(): Pt[] { const r = this.room; return [r.hippo, ...r.fish.map((f) => f.b), ...(r.id === 1 ? r.gems : r.stars)]; }
  private keep() { for (const o of this.things()) this.was.set(o, { x: o.x, y: o.y }); }
  private pos(o: Pt): Pt { const p = this.was.get(o), k = this.room.done ? 1 : Math.min(1, this.acc / DT); return p ? { x: p.x + (o.x - p.x) * k, y: p.y + (o.y - p.y) * k } : o; }

  draw(W: number) {
    const a = this.app, c = a.c, r = this.room, t = a.t, x0 = -a.ox, h = this.pos(r.hippo);
    if (r.id === 1) drawCave(c, x0, W, a.vh, a.oy + 640, t); else drawNight(c, x0, W, a.vh, a.oy + 640, t);
    c.save(); c.translate(0, a.oy);
    if (r.id === 1) drawClam(c, h.x, h.y + 34, 62, 1, t); else { drawCloud(c, r.cloud, 88, t); drawLeafBoat(c, h.x, h.y + 32, t); }
    drawHippo(c, a.img.hippo, h.x, h.y + Math.sin(t * 2.2) * 2, 31, t, { tilt: Math.sin(t * 1.3) * 0.05, yawn: r.yawning, joy: r.done ? 1 : 0, wear: a.scene.wear });
    if (r.id === 1) {
      const on = r.strung; if (this.line.length > 1) drawVine(c, [this.line], on.length ? 1 : 0);
      for (const f of r.fish) { const p = this.pos(f.b); drawFish(c, f, p.x, p.y, f.b.r, t, { x: p.x + f.face * 50, y: p.y }); if (f.b.data?.gem) drawGem(c, p.x + f.face * f.b.r * 1.5, p.y + 5, 9, f.b.data.kind, t, { ph: f.ph }); }
      for (const g of r.gems) { const p = this.pos(g); drawGem(c, p.x, p.y, g.fly >= 0 ? g.r * (1 - g.fly * 0.45) : g.on >= 0 ? g.r * 1.14 : g.r, g.kind, t, { big: g.big, lit: g.on >= 0, ph: g.ph }); }
      if (on.length > 1) { const g = on[on.length - 1], same = on.length >= 3 && on.every((q) => q.kind === on[0].kind); txt(c, String(on.length), g.x, g.y - 34, 24 + Math.min(12, on.length), same ? gemColor(on[0].kind) : '#fff', { stroke: INK, sw: 7 }); }
    } else {
      for (const v of r.vines) { const left = v.life - (r.t - v.born); c.save(); if (left < 1.4) c.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(left * 9)); drawVine(c, strands(v.b, v.b.x, v.b.y, v.b.a), Math.min(1, (r.t - v.born) * 2)); c.restore(); }
      if (this.line.length > 1) drawVine(c, [this.line], 0);
      for (const f of r.fish) { const p = this.pos(f.b); drawFish(c, f, p.x, p.y, f.b.r, t, p); }
      for (const b of r.stars) { const p = this.pos(b); drawFallStar(c, p.x, p.y, b.r, b.a, b.data.big, t); }
    }
    a.scene.effects(c); c.restore();
    if (a.ox > 2) for (const [x, w] of [[-a.ox, a.ox], [400, a.ox]]) { c.fillStyle = 'rgba(8,10,40,.42)'; c.fillRect(x, 0, w, a.vh); }
    this.hud();
    if (this.at < DOOR) this.door(); else if (this.endT > 1.1) this.card();
  }

  private hud() {
    const a = this.app, c = a.c, r = this.room, y = 29, t = a.t;
    a.icon('leave', 26, y, 'back', () => this.after()); a.icon('snd', 374, y, a.save.sound ? 'sound' : 'mute', a.toggleSound);
    rr(c, 54, y - 19, 128, 38, 19); c.fillStyle = 'rgba(18,20,60,.85)'; c.fill();
    if (r.id === 1) drawGem(c, 78, y, 9, 1, t); else star(c, 78, y, 11, true); txt(c, String(r.score), 128, y + 1, 25, '#ffd84a');
    const left = Math.max(0, r.time - r.t), hot = left <= 5 && !r.done && r.t > 0; rr(c, 190, y - 19, 156, 38, 19); c.fillStyle = 'rgba(18,20,60,.85)'; c.fill();
    rr(c, 202, y - 5, 92, 10, 5); c.fillStyle = 'rgba(255,255,255,.2)'; c.fill(); const f = left / r.time; if (f > 0.02) { rr(c, 202, y - 5, Math.max(10, 92 * f), 10, 5); c.fillStyle = hot ? '#ffb52e' : '#9fe6ff'; c.fill(); } txt(c, `${Math.ceil(left)}초`, 320, y + 1, 19, '#fff', { max: 42 });
    const ink = r.ink / r.inkMax; rr(c, 40, 56, 334, 11, 6); c.fillStyle = 'rgba(18,20,60,.7)'; c.fill(); if (ink > 0.02) { rr(c, 42, 58, Math.max(8, 330 * ink), 7, 4); c.fillStyle = ink < 0.15 ? '#ff7a5c' : '#c3ec4e'; c.fill(); } a.pencil(24, 61);
    const bot = Math.min(a.vh, a.oy + 730), ty = bot - 27;
    if (r.done || this.at < DOOR) return;
    const tip = r.t < 6 ? ROOMS[this.id].tip : r.id === 1 && this.told && r.t - this.told < 4 ? '보물을 문 피라니아예요! 다가오면 톡, 하품!' : r.id === 2 && r.gauge >= 1 && r.t < 20 ? '하품하면 둘레의 별이 빨려 와요' : '';
    const low = a.oy < 24; // 짧은 화면에서는 안내가 하마를 가리지 않게 단추 자리에 띄운다
    if (!tip || !low || r.gauge >= 1) a.yawnButton(ty, r.gauge, 0, () => this.yawn());
    if (tip && (!low || r.gauge < 1)) { const Y = low ? ty : ty - 40; rr(c, 24, Y - 15, 352, 30, 15); c.fillStyle = 'rgba(18,20,60,.85)'; c.fill(); txt(c, tip, 200, Y + 1, 17, '#fff', { max: 334 }); }
  }
  /** 어라? 하는 사이 빛이 번지고 방 이름이 뜬다 */
  private door() {
    const a = this.app, c = a.c, u = this.at, cx = 200, cy = a.oy + 330, hide = Math.max(0, Math.min(1, (DOOR - u) * 2.4));
    c.save(); c.globalAlpha = hide; c.fillStyle = `rgba(12,8,40,${u < 1 ? 1 : 0.62})`; c.fillRect(-a.ox, 0, 400 + a.ox * 2, a.vh);
    glowDoor(c, cx, cy, u < 1 ? 30 + u * 110 : 300);
    for (let i = 0; i < 14; i++) { const q = i / 14 * 6.28 + u * 0.9, R = 40 + u * 95 + (i % 3) * 22; twinkle(c, cx + Math.cos(q) * R, cy + Math.sin(q) * R * 0.8, 7 + 5 * Math.sin(u * 8 + i), ['#ffd84a', '#ff93c2', '#9fe6ff'][i % 3]); }
    if (u < 1) txt(c, '어라...?', cx, cy, 34, '#fff', { stroke: INK, sw: 8 });
    else { const z = 1 + Math.max(0, 1.2 - u) * 1.5; c.translate(cx, cy); c.scale(z, z); txt(c, '숨은 방을 찾았어요!', 0, -40, 21, '#bdeefb', { stroke: INK, sw: 6 }); txt(c, ROOMS[this.id].name, 0, 4, 42, '#ffd84a', { stroke: INK, sw: 10, max: 330 }); }
    c.restore();
  }
  private card() {
    const a = this.app, c = a.c, r = this.room, u = this.endT - 1.1, al = Math.min(1, u * 5), gift = this.first ? 92 : 0, h = 282 + gift, y = (a.vh - h) / 2 + (1 - al) * 30;
    c.save(); a.card(y, h, al);
    txt(c, r.id === 1 ? '반짝이를 모았어요!' : '별을 받았어요!', 200, y + 38, 29, '#7a3fc0', { max: 300 });
    const n = Math.round(r.score * Math.min(1, u * 1.4)); if (r.id === 1) drawGem(c, 132, y + 88, 19, 1, a.t, { big: true }); else star(c, 132, y + 88, 23, true); txt(c, String(n), 164, y + 90, 48, INK, { align: 'left' });
    const best = a.save.rooms[this.id]; if (this.record) txt(c, '새 기록!', 290, y + 90, 22, '#e8407f');
    const L: [string, string][] = [[r.id === 1 ? '한 줄에 가장 많이' : '연달아 가장 많이', `${r.best}개`], ['가장 좋은 기록', String(best)]];
    L.forEach(([p, q], i) => { txt(c, p, 66, y + 134 + i * 26, 18, INK, { align: 'left' }); txt(c, q, 334, y + 134 + i * 26, 18, '#7a3fc0', { align: 'right' }); });
    if (gift) {
      const Y = y + 184; rr(c, 56, Y, 288, 80, 18); c.fillStyle = '#fff0c4'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#e8b84a'; c.stroke();
      drawHippo(c, a.img.hippo, 98, Y + 40, 32, a.t, { wear: { pin: r.id === 1, crown: r.id === 2 }, joy: 1 });
      txt(c, `선물: ${ROOMS[this.id].gift}`, 140, Y + 24, 19, '#8a4305', { align: 'left', max: 196 }); txt(c, '이제 하마가 달고 다녀요', 140, Y + 45, 15, INK, { align: 'left', max: 196 });
      txt(c, r.id === 1 ? '다시 오려면 3장 지도의 조개를!' : '다시 오려면 첫 화면의 별을!', 140, Y + 64, 14, '#5b6d78', { align: 'left', max: 196 });
    }
    a.button('go on', 60, y + h - 86, 170, 54, '계속하기', ['#5cc04a', '#2a7a24'], () => this.after(), 24);
    a.button('once more', 244, y + h - 86, 96, 54, '한 번 더', ['#9b5be0', '#5a2c94'], () => a.enter(this.id, this.after), 19);
    c.restore();
  }
}
