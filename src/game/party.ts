// 10단계마다의 잔치: 대왕을 막아 낸 뒤 잠깐 노는 자리. 지는 일이 없고, 끝나면 하마가 달고 다닐 선물을 받는다.
//  1 방울 터뜨리기  2 보물 상자 두드리기  3 반딧불 이어 켜기  4 구름 닦아 무지개 찾기  5 불꽃놀이
import { DT, rng } from './sim.ts';
import type { Pt } from './types.ts';

export type PartyId = 1 | 2 | 3 | 4 | 5;
export type Gift = 'pin' | 'crown' | 'lei' | 'hat' | 'specs' | 'wings' | 'gold';
/** 장식. slot이 같은 것은 하나만 할 수 있다 */
export const GIFTS: Record<Gift, { name: string; slot: string; from: string }> = {
  lei: { name: '꽃 목걸이', slot: 'neck', from: '10단계' }, hat: { name: '탐험 모자', slot: 'head', from: '20단계' }, specs: { name: '반딧불 안경', slot: 'face', from: '30단계' },
  wings: { name: '무지개 날개', slot: 'back', from: '40단계' }, gold: { name: '황금 물방울', slot: 'ball', from: '50단계' },
  pin: { name: '조개 머리핀', slot: 'ear', from: '???' }, crown: { name: '별 왕관', slot: 'head', from: '???' },
};
export const PARTIES: Record<PartyId, { name: string; tip: string; need: number; gift: Gift; done: string }> = {
  1: { name: '방울 잔치', tip: '방울을 톡톡! 쓱 그어도 터져요', need: 22, gift: 'lei', done: '방울을 다 터뜨렸어요!' },
  2: { name: '보물 상자', tip: '상자를 톡톡 두드려 열어 주세요', need: 14, gift: 'hat', done: '상자가 열렸어요!' },
  3: { name: '반딧불 켜기', tip: '반딧불을 쓱쓱 이어 모두 켜 주세요', need: 14, gift: 'specs', done: '동굴이 환해졌어요!' },
  4: { name: '구름 닦기', tip: '구름을 문질러 닦으면 무지개가 나와요', need: 9, gift: 'wings', done: '무지개가 떴어요!' },
  5: { name: '불꽃놀이', tip: '하늘을 톡톡! 불꽃을 쏘아 올려요', need: 15, gift: 'gold', done: '50단계를 모두 지켰어요!' },
};
/** 이만큼 지나면 다 하지 않아도 끝난다 */
export const LIMIT = 24;
export interface Dot { x: number; y: number; r: number; hue: number; ph: number; /** 구름은 남은 두께, 불꽃은 올라가는 정도 */ k: number; v: number; on: boolean }
const seg = (px: number, py: number, a: Pt, b: Pt) => { const ex = b.x - a.x, ey = b.y - a.y, q = Math.max(0, Math.min(1, ((px - a.x) * ex + (py - a.y) * ey) / (ex * ex + ey * ey || 1))); return Math.hypot(px - a.x - ex * q, py - a.y - ey * q); };

export class Party {
  id: PartyId; t = 0; got = 0; need: number; done = false; dots: Dot[] = []; hippo: Pt;
  events: { t: string; x: number; y: number; v: number; hue?: number }[] = [];
  /** 상자가 흔들린 정도 */ jolt = 0;
  private rnd: () => number; private next = 0; private last: Pt | null = null; private n = 0;
  constructor(id: PartyId, seed = 1) {
    this.id = id; this.need = PARTIES[id].need; this.rnd = rng(seed * 733 + id * 17); this.hippo = { x: id === 2 ? 92 : 200, y: 588 };
    if (id === 1) for (let i = 0; i < 7; i++) { const r = 18 + this.rnd() * 13; this.add(50 + i * 50, 420 + this.rnd() * 200, r, this.n++).v = 45 + this.rnd() * 30; } // 처음부터 몇 개는 떠 있다
    if (id === 3) for (let i = 0; i < this.need; i++) { const a = i / this.need * Math.PI * 2, s = Math.sin(a), x = 16 * s ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); this.add(200 + x * 8.4, 300 - y * 9, 13, i); } // 이으면 하트가 된다
    if (id === 4) for (let i = 0; i < this.need; i++) this.add(62 + (i % 3) * 138 + (this.rnd() - 0.5) * 26, 200 + Math.floor(i / 3) * 92 + (this.rnd() - 0.5) * 20, 66, i);
  }
  private add(x: number, y: number, r: number, hue: number): Dot { const d: Dot = { x, y, r, hue: hue % 6, ph: this.rnd() * 6.28, k: 1, v: 0, on: false }; this.dots.push(d); return d; }
  private score(x: number, y: number, t: string, hue = 0) { this.got = Math.min(this.need, this.got + 1); this.events.push({ t, x, y, v: this.got, hue }); }
  /** 손가락: 누른 순간이면 first */
  pen(p: Pt, first: boolean) {
    if (this.done) return; const a = first || !this.last ? p : this.last, far = Math.hypot(p.x - a.x, p.y - a.y); this.last = p;
    if (this.id === 1) { for (const d of this.dots) if (!d.on && seg(d.x, d.y, a, p) < d.r + 8) { d.on = true; this.score(d.x, d.y, 'bub', d.hue); } this.dots = this.dots.filter((d) => !d.on); }
    else if (this.id === 2) { if (first && Math.hypot(p.x - 232, p.y - 520) < 130) { this.jolt = 1; this.score(232 + (this.rnd() - 0.5) * 60, 470, 'knock'); } }
    else if (this.id === 3) { for (const d of this.dots) if (!d.on && seg(d.x, d.y, a, p) < d.r + 13) { d.on = true; this.score(d.x, d.y, 'glow', d.hue); } }
    else if (this.id === 4) { for (const d of this.dots) if (d.k > 0 && seg(d.x, d.y, a, p) < d.r) { d.k -= far / 330 + (first ? 0.08 : 0); if (d.k <= 0) this.score(d.x, d.y, 'wipe'); else if (far > 3) this.events.push({ t: 'rub', x: p.x, y: p.y, v: 0 }); } }
    else if (first && p.y < 560) { const d = this.add(p.x, Math.max(120, p.y), 4, this.n++); d.k = 0; d.v = 640; this.events.push({ t: 'launch', x: p.x, y: 640, v: 0 }); }
  }
  lift() { this.last = null; }
  step() {
    if (this.done) return; this.t += DT; this.jolt = Math.max(0, this.jolt - DT * 5);
    if (this.id === 1) {
      if (this.t >= this.next) { this.next += 0.3; const r = 17 + this.rnd() * 15; this.add(30 + this.rnd() * 340, 690 + r, r, this.n++).v = 70 + this.rnd() * 55 + this.t * 2; }
      for (const d of this.dots) { d.y -= d.v * DT; d.x += Math.sin(this.t * 2 + d.ph) * 18 * DT; } this.dots = this.dots.filter((d) => d.y > 60);
    }
    if (this.id === 5) { for (const d of this.dots) if (d.k < 1) { d.k = Math.min(1, d.k + DT * 1.9); if (d.k >= 1) { d.on = true; this.score(d.x, d.y, 'fire', d.hue); } } this.dots = this.dots.filter((d) => !d.on); }
    if (this.got >= this.need || this.t >= LIMIT) { this.done = true; this.events.push({ t: 'end', x: 200, y: 300, v: 1 }); }
  }
}
