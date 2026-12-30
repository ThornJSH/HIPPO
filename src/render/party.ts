// 잔치의 그림과 하마의 장식. 모두 도형으로 그린다.
import type { Dot, Gift, Party } from '../game/party.ts';
import { circle, INK, rr } from './art.ts';
import type { Ctx } from './art.ts';
import { twinkle } from './bonus.ts';
const TAU = Math.PI * 2;
export const HUES = ['#ff7f9c', '#ffb03a', '#ffe25a', '#74d86a', '#5cc4ff', '#b98bff'];

// ───────── 장식. 좌표는 하마 그림(140칸)의 가운데 기준, k는 배율
export type Wear = Partial<Record<Gift, boolean>>;
/** 하마 뒤에 그리는 것 */
export function drawBack(c: Ctx, k: number, w: Wear, t: number) {
  if (!w.wings) return; c.save(); c.scale(k, k); c.lineJoin = 'round';
  for (const d of [-1, 1]) {
    c.save(); c.translate(d * 20, 6); c.scale(d, 1); c.rotate(-0.12 + Math.sin(t * 3.2) * 0.1);
    HUES.slice(0, 5).forEach((h, i) => { const q = 1 - i * 0.17; c.beginPath(); c.moveTo(0, 6); c.bezierCurveTo(10 * q, -46 * q, 60 * q, -44 * q, 50 * q, -10 * q); c.bezierCurveTo(56 * q, 4 * q, 44 * q, 14 * q, 36 * q, 12 * q); c.bezierCurveTo(34 * q, 28 * q, 8 * q, 26 * q, 0, 6); c.closePath(); c.fillStyle = h; c.fill(); if (!i) { c.lineWidth = 2.4; c.strokeStyle = '#7a3a6a'; c.stroke(); } });
    c.restore();
  }
  c.restore();
}
/** 하마 앞에 그리는 것(왕관과 머리핀은 render/bonus.ts) */
export function drawFront(c: Ctx, k: number, w: Wear) {
  c.save(); c.scale(k, k); c.lineJoin = 'round'; c.lineCap = 'round';
  if (w.lei) for (let i = 0; i < 9; i++) { // 꽃 목걸이
    const u = i / 8, a = Math.PI * (0.06 + 0.88 * u), x = -1 - Math.cos(a) * 33, y = -8 + Math.sin(a) * 17, r = 6.2; c.save(); c.translate(x, y); c.rotate(i); c.fillStyle = HUES[(i * 2) % 6]; c.strokeStyle = 'rgba(90,30,60,.75)'; c.lineWidth = 1.2;
    for (let p = 0; p < 5; p++) { const q = p / 5 * TAU; c.beginPath(); c.arc(Math.cos(q) * r * 0.62, Math.sin(q) * r * 0.62, r * 0.52, 0, TAU); c.fill(); c.stroke(); } circle(c, 0, 0, r * 0.4); c.fillStyle = '#fff3b0'; c.fill(); c.restore();
  }
  if (w.specs) { // 반딧불 안경
    for (const d of [-1, 1]) { const x = -0.5 + d * 17.5, g = c.createRadialGradient(x - 3, -26, 1, x, -23, 13); g.addColorStop(0, 'rgba(250,255,190,.55)'); g.addColorStop(1, 'rgba(190,255,120,.16)'); circle(c, x, -23, 12.5); c.fillStyle = g; c.fill(); c.lineWidth = 3.4; c.strokeStyle = '#2f6a1c'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = '#c3ec4e'; c.stroke(); }
    c.lineWidth = 3; c.strokeStyle = '#2f6a1c'; c.beginPath(); c.arc(-0.5, -22, 5.5, Math.PI * 1.15, Math.PI * 1.85); c.stroke();
  }
  if (w.hat) { // 탐험 모자
    c.translate(-1, -47); c.rotate(-0.05); c.beginPath(); c.moveTo(-21, 0); c.bezierCurveTo(-22, -27, 22, -27, 21, 0); c.closePath(); c.fillStyle = '#e9cf93'; c.fill(); c.lineWidth = 2.3; c.strokeStyle = '#6d4a1c'; c.stroke();
    c.beginPath(); c.moveTo(-21, -1); c.quadraticCurveTo(0, 5, 21, -1); c.lineTo(20.6, -7); c.quadraticCurveTo(0, -1, -20.6, -7); c.closePath(); c.fillStyle = '#8a5a2a'; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(0, 1, 34, 6.5, 0, 0, TAU); c.fillStyle = '#f3dda9'; c.fill(); c.stroke(); circle(c, 0, -15, 3.6); c.fillStyle = '#ffd84a'; c.fill(); c.lineWidth = 1.5; c.stroke();
  }
  c.restore();
}
/** 황금 물방울의 테두리와 도는 반짝이 */
export function drawGold(c: Ctx, r: number, wob: number, t: number) {
  c.lineWidth = Math.max(2, r * 0.1); c.strokeStyle = '#ffcf3f'; c.beginPath(); c.ellipse(0, 0, r * wob, r / wob, 0, 0, TAU); c.stroke(); c.lineWidth = Math.max(0.8, r * 0.03); c.strokeStyle = '#fff6c4'; c.stroke();
  for (let i = 0; i < 3; i++) { const a = t * 1.1 + i * TAU / 3; twinkle(c, Math.cos(a) * r, Math.sin(a) * r, r * (0.16 + 0.07 * Math.sin(t * 6 + i * 2)), '#fff3a0'); }
}

/** 선물 상자. open이면 뚜껑이 들린다 */
export function drawBox(c: Ctx, x: number, y: number, r: number, open: number, dim: boolean) {
  const [a, b] = dim ? ['#a9b7bf', '#8697a1'] : ['#ff7f9c', '#ffd84a']; c.save(); c.translate(x, y); c.lineJoin = 'round'; c.lineWidth = Math.max(1.8, r * 0.13); c.strokeStyle = INK;
  rr(c, -r * 0.85, -r * 0.25, r * 1.7, r * 1.15, 3); c.fillStyle = a; c.fill(); c.stroke(); c.fillStyle = b; c.fillRect(-r * 0.17, -r * 0.18, r * 0.34, r * 1.02);
  c.save(); c.translate(-r, -r * 0.3); c.rotate(-0.5 * open); c.translate(r, 0); rr(c, -r, -r * 0.38, r * 2, r * 0.42, 3); c.fillStyle = a; c.fill(); c.stroke(); c.fillStyle = b; c.fillRect(-r * 0.17, -r * 0.31, r * 0.34, r * 0.28);
  c.fillStyle = b; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(0, -r * 0.38); c.quadraticCurveTo(d * r * 0.9, -r * 1.15, d * r * 0.62, -r * 0.45); c.closePath(); c.fill(); c.stroke(); } c.restore(); c.restore();
}

// ───────── 잔치 장면(놀이판 좌표)
const bubble = (c: Ctx, d: Dot, t: number) => { const w = 1 + Math.sin(t * 5 + d.ph) * 0.05; c.save(); c.translate(d.x, d.y); c.scale(w, 1 / w); const g = c.createRadialGradient(-d.r * 0.3, -d.r * 0.35, 1, 0, 0, d.r); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.55, HUES[d.hue] + '66'); g.addColorStop(1, HUES[d.hue] + 'cc'); circle(c, 0, 0, d.r); c.fillStyle = g; c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); c.beginPath(); c.ellipse(-d.r * 0.35, -d.r * 0.4, d.r * 0.24, d.r * 0.13, -0.7, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.restore(); };
function chest(c: Ctx, p: Party, t: number) {
  const o = p.got / p.need, wide = p.done ? 1 : o * 0.45; c.save(); c.translate(232 + Math.sin(t * 70) * 5 * p.jolt, 560); c.scale(1 + p.jolt * 0.05, 1 - p.jolt * 0.06); c.lineJoin = 'round'; c.lineWidth = 3.4; c.strokeStyle = INK;
  if (wide > 0.05) { const g = c.createRadialGradient(0, -70, 5, 0, -70, 90 + 110 * wide); g.addColorStop(0, `rgba(255,244,170,${0.95 * Math.min(1, wide * 1.6)})`); g.addColorStop(1, 'rgba(255,244,170,0)'); c.fillStyle = g; circle(c, 0, -70, 90 + 110 * wide); c.fill(); }
  c.save(); c.translate(-84, -64); c.rotate(-0.75 * wide); c.translate(84, 0); c.beginPath(); c.moveTo(-88, 4); c.bezierCurveTo(-88, -62, 88, -62, 88, 4); c.closePath(); c.fillStyle = '#b9793f'; c.fill(); c.stroke(); c.fillStyle = '#ffd84a'; for (const x of [-62, 48]) { c.beginPath(); c.moveTo(x, 2); c.lineTo(x, -37); c.lineTo(x + 14, -41); c.lineTo(x + 14, 2); c.closePath(); c.fill(); c.stroke(); } c.restore();
  if (wide > 0.1) { c.fillStyle = '#ffd84a'; for (let i = 0; i < 9; i++) { circle(c, -68 + i * 17, -62 - (i % 3) * 7, 11); c.fill(); c.lineWidth = 2; c.stroke(); } c.lineWidth = 3.4; }
  rr(c, -88, -62, 176, 84, 8); c.fillStyle = '#a5672f'; c.fill(); c.stroke(); c.fillStyle = 'rgba(60,30,8,.3)'; c.fillRect(-84, -34, 168, 3); c.fillRect(-84, -6, 168, 3); c.fillStyle = '#ffd84a'; for (const x of [-62, 48]) { c.fillRect(x, -61, 14, 82); c.strokeRect(x, -61, 14, 82); }
  rr(c, -15, -72, 30, 34, 6); c.fillStyle = '#ffe48a'; c.fill(); c.stroke(); circle(c, 0, -58, 4.5); c.fillStyle = INK; c.fill(); c.fillRect(-2, -58, 4, 12); c.restore();
}
function rainbow(c: Ctx, a: number) { c.save(); c.globalAlpha = a; c.lineWidth = 17; HUES.forEach((h, i) => { c.strokeStyle = h; c.beginPath(); c.arc(200, 420, 215 - i * 17, Math.PI, 0); c.stroke(); }); c.restore(); }
const cloud = (c: Ctx, d: Dot, t: number) => { const k = Math.max(0, d.k); if (k <= 0) return; c.save(); c.globalAlpha = 0.35 + 0.6 * k; c.translate(d.x + Math.sin(t * 0.8 + d.ph) * 5, d.y); const s = 0.62 + 0.38 * k; c.scale(s, s); c.fillStyle = '#54657f'; for (const [x, y, r] of [[-44, 10, 34], [0, -14, 46], [44, 8, 36], [0, 22, 38]]) { circle(c, x, y, r); c.fill(); } c.fillStyle = '#8fa3bd'; for (const [x, y, r] of [[-42, 4, 27], [0, -20, 37], [42, 2, 28], [0, 14, 30]]) { circle(c, x, y, r); c.fill(); } c.restore(); };
/** 하마 뒤에 놓이는 것 */
export function drawParty(c: Ctx, p: Party, t: number) {
  if (p.id === 1) for (const d of p.dots) bubble(c, d, t);
  else if (p.id === 2) chest(c, p, t);
  else if (p.id === 3) {
    c.save(); c.fillStyle = `rgba(8,6,30,${0.55 * (1 - p.got / p.need)})`; c.fillRect(-3000, -1500, 6400, 4000); c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(240,255,150,.75)';
    for (let i = 0; i < p.dots.length; i++) { const a = p.dots[i], b = p.dots[(i + 1) % p.dots.length]; if (a.on && b.on) { c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); } }
    for (const d of p.dots) { const y = d.y + (d.on ? 0 : Math.sin(t * 2.4 + d.ph) * 3), R = d.on ? 34 + Math.sin(t * 5 + d.ph) * 4 : 15, g = c.createRadialGradient(d.x, y, 1, d.x, y, R); g.addColorStop(0, d.on ? 'rgba(255,255,190,1)' : 'rgba(215,240,170,.75)'); g.addColorStop(1, 'rgba(200,255,120,0)'); c.fillStyle = g; circle(c, d.x, y, R); c.fill(); circle(c, d.x, y, 5.5); c.fillStyle = d.on ? '#fffbd0' : '#9fb878'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 4; c.strokeStyle = 'rgba(240,255,150,.75)'; }
    c.restore();
  } else if (p.id === 4) { rainbow(c, 0.25 + 0.75 * p.got / p.need); for (const d of p.dots) cloud(c, d, t); }
  else for (const d of p.dots) { const e = 1 - (1 - d.k) ** 2, y = 640 + (d.y - 640) * e; c.save(); c.lineCap = 'round'; c.lineWidth = 4; c.strokeStyle = HUES[d.hue]; c.beginPath(); c.moveTo(d.x + Math.sin(t * 30) * 2, y + 26); c.lineTo(d.x, y); c.stroke(); circle(c, d.x, y, 4.5); c.fillStyle = '#fff'; c.fill(); c.restore(); }
}
