// 숨은 방 두 곳의 그림. 반짝이, 별, 조개, 동굴, 밤하늘 모두 도형으로 그린다.
import type { GemKind } from '../game/bonus.ts';
import { circle, INK, star } from './art.ts';
import type { Ctx } from './art.ts';
const TAU = Math.PI * 2;

// ───────── 반짝이 네 가지: 빛깔뿐 아니라 모양도 달라서 색을 가리기 어려워도 구별된다
const GEM: [string, string, string][] = [['#59c8ff', '#1c78d6', '#0d3f80'], ['#ff93c2', '#e8407f', '#8a1748'], ['#7fe08a', '#1f9e5a', '#0c5232'], ['#ffd25e', '#f08a1c', '#8a4305']];
export const gemColor = (k: GemKind) => GEM[k][0];
function gemPath(c: Ctx, k: GemKind, r: number) {
  c.beginPath();
  if (k === 0) { c.moveTo(0, -r * 1.2); c.bezierCurveTo(r * 0.35, -r * 0.55, r * 0.95, -r * 0.1, r * 0.95, r * 0.25); c.arc(0, r * 0.25, r * 0.95, 0, Math.PI); c.bezierCurveTo(-r * 0.95, -r * 0.1, -r * 0.35, -r * 0.55, 0, -r * 1.2); } // 물방울
  else if (k === 1) { c.moveTo(0, r); for (let i = 0; i < 5; i++) { const a = Math.PI + 0.12 + i * (Math.PI - 0.24) / 5, b = a + (Math.PI - 0.24) / 5, m = (a + b) / 2; if (!i) c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.9 + r * 0.05); c.quadraticCurveTo(Math.cos(m) * r * 1.32, Math.sin(m) * r * 1.22 + r * 0.05, Math.cos(b) * r, Math.sin(b) * r * 0.9 + r * 0.05); } } // 부채 조개
  else if (k === 2) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + TAU / 12; c.lineTo(Math.cos(a) * r * 1.05, Math.sin(a) * r * 1.05); } // 육각
  else { c.moveTo(-r * 0.62, -r * 0.72); c.lineTo(r * 0.62, -r * 0.72); c.lineTo(r * 1.12, -r * 0.16); c.lineTo(0, r * 1.05); c.lineTo(-r * 1.12, -r * 0.16); } // 깎은 돌
  c.closePath();
}
export function drawGem(c: Ctx, x: number, y: number, r: number, k: GemKind, t: number, o: { big?: boolean; lit?: boolean; ph?: number } = {}) {
  const [a, b, d] = GEM[k], ph = o.ph || 0;
  c.save(); c.translate(x, y); c.rotate(Math.sin(t * 1.5 + ph) * 0.14);
  if (o.big || o.lit) { const R = r * (o.big ? 2 : 1.8), g = c.createRadialGradient(0, 0, r * 0.5, 0, 0, R); g.addColorStop(0, 'rgba(255,250,200,.75)'); g.addColorStop(1, 'rgba(255,250,200,0)'); c.fillStyle = g; circle(c, 0, 0, R); c.fill(); }
  c.lineJoin = 'round'; gemPath(c, k, r); c.lineWidth = r * 0.34; c.strokeStyle = d; c.stroke();
  const g = c.createLinearGradient(-r, -r, r, r); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.fillStyle = 'rgba(255,255,255,.38)'; c.beginPath(); // 깎은 면
  if (k === 1) { for (let i = 1; i < 5; i++) { const q = Math.PI + 0.12 + i * (Math.PI - 0.24) / 5; c.moveTo(0, r); c.lineTo(Math.cos(q - 0.05) * r, Math.sin(q - 0.05) * r); c.lineTo(Math.cos(q + 0.05) * r, Math.sin(q + 0.05) * r); } }
  else if (k === 3) { c.moveTo(-r * 0.3, -r * 0.18); c.lineTo(r * 0.3, -r * 0.18); c.lineTo(0, r); c.closePath(); c.moveTo(-r * 0.62, -r * 0.72); c.lineTo(0, -r * 0.72); c.lineTo(-r * 0.3, -r * 0.18); c.lineTo(-r * 1.1, -r * 0.18); }
  else if (k === 2) { for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + TAU / 12; c.lineTo(Math.cos(q) * r * 0.55, Math.sin(q) * r * 0.55); } }
  else c.ellipse(-r * 0.32, r * 0.18, r * 0.24, r * 0.46, 0.3, 0, TAU);
  c.fill(); c.restore();
  c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.ellipse(-r * 0.36, -r * 0.34, r * 0.2, r * 0.12, -0.7, 0, TAU); c.fill();
  c.restore();
  const tw = (t * 0.55 + ph) % 1.6; if (tw < 0.4) twinkle(c, x + r * 0.55, y - r * 0.6, r * 0.75 * Math.sin(tw / 0.4 * Math.PI));
}
export function twinkle(c: Ctx, x: number, y: number, r: number, col = '#fff') {
  if (r <= 0) return; c.save(); c.translate(x, y); c.fillStyle = col; c.beginPath();
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU, b = a + TAU / 8; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(b) * r * 0.24, Math.sin(b) * r * 0.24); }
  c.closePath(); c.fill(); c.restore();
}

/** 조개. open 0(꼭 닫힘)~1(활짝), dim이면 잠든 빛깔 */
export function drawClam(c: Ctx, x: number, y: number, r: number, open: number, t: number, dim = false) {
  const [a, b, d] = dim ? ['#cfdbe2', '#8fa3b0', INK] : ['#ffc3dd', '#ef77a9', '#7b2450'];
  const half = (s: number) => { // 부채꼴 껍데기 한 짝
    c.beginPath(); c.moveTo(-r, 0); for (let i = 0; i < 6; i++) { const p = Math.PI + i * Math.PI / 6, q = p + Math.PI / 6, m = (p + q) / 2; c.quadraticCurveTo(Math.cos(m) * r * 1.14, Math.sin(m) * r * 0.98 * s, Math.cos(q) * r, Math.sin(q) * r * 0.84 * s); } c.closePath();
    const g = c.createLinearGradient(0, -r * s, 0, 0); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fill(); c.lineWidth = Math.max(2, r * 0.07); c.strokeStyle = d; c.stroke();
    c.lineWidth = Math.max(1.2, r * 0.045); c.globalAlpha = 0.4; for (let i = 1; i < 6; i++) { const q = Math.PI + i * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(q) * r * 0.2, Math.sin(q) * r * 0.1 * s); c.lineTo(Math.cos(q) * r * 0.92, Math.sin(q) * r * 0.77 * s); c.stroke(); } c.globalAlpha = 1;
  };
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.lineCap = 'round';
  c.save(); c.translate(0, -r * 0.1 * open); half((dim ? 0.82 : 0.62) + 0.5 * open); c.restore();
  if (open > 0.05) { const g = c.createRadialGradient(0, 0, 1, 0, 0, r * 1.5); g.addColorStop(0, `rgba(255,246,190,${0.9 * open})`); g.addColorStop(1, 'rgba(255,246,190,0)'); c.fillStyle = g; circle(c, 0, -r * 0.1, r * 1.5); c.fill(); c.beginPath(); c.ellipse(0, 0, r * 0.94, r * 0.2 * open + 1, 0, 0, TAU); c.fillStyle = '#fff2c4'; c.fill(); }
  c.scale(1, -1); half(dim ? 0.6 : 0.5); c.restore();
  void t;
}

// ───────── 방의 풍경. 놀이판 가로 -ox~W-ox, 세로 0~vh(화면 기준), fy는 바닥 윗면
export function drawCave(c: Ctx, x0: number, W: number, vh: number, fy: number, t: number) {
  const x1 = x0 + W; c.save(); c.lineJoin = 'round';
  const cry = (x: number, y: number, h: number, w: number, a: number, col: [string, string], i: number) => {
    c.save(); c.translate(x, y); c.rotate(a); const g = c.createLinearGradient(-w, 0, w, 0); g.addColorStop(0, col[0]); g.addColorStop(0.5, col[1]); g.addColorStop(1, col[0]); c.fillStyle = g; c.globalAlpha = 0.86;
    c.beginPath(); c.moveTo(-w, 4); c.lineTo(-w * 0.8, -h * 0.75); c.lineTo(0, -h); c.lineTo(w * 0.8, -h * 0.75); c.lineTo(w, 4); c.closePath(); c.fill(); c.lineWidth = 2; c.strokeStyle = 'rgba(20,10,50,.65)'; c.stroke();
    c.globalAlpha = 0.5; c.beginPath(); c.moveTo(-w * 0.2, 0); c.lineTo(-w * 0.15, -h * 0.72); c.lineTo(0, -h); c.lineTo(w * 0.15, -h * 0.72); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.restore();
    const q = (t * 0.4 + i * 0.37) % 2; if (q < 0.5) twinkle(c, x + Math.sin(a) * h * 0.7, y - Math.cos(a) * h * 0.7, 9 * Math.sin(q / 0.5 * Math.PI));
  };
  const C: [string, string][] = [['#5a3fc0', '#b59bff'], ['#1f7fb8', '#9fe6ff'], ['#b03f92', '#ffb3e4']];
  // 바위 테두리
  c.fillStyle = '#1b1440'; c.beginPath(); c.moveTo(x0, 0); for (let i = 0; i <= 12; i++) c.lineTo(x0 + W * i / 12, 20 + ((i * 29) % 5) * 7 + (i % 2) * 10); c.lineTo(x1, 0); c.closePath(); c.fill();
  c.beginPath(); c.moveTo(x0, vh); c.lineTo(x0, fy); for (let i = 0; i <= 14; i++) c.lineTo(x0 + W * i / 14, fy + ((i * 17) % 4) * 4 - 2); c.lineTo(x1, vh); c.closePath(); const g = c.createLinearGradient(0, fy, 0, vh); g.addColorStop(0, '#3a2b78'); g.addColorStop(1, '#150f36'); c.fillStyle = g; c.fill(); c.lineWidth = 3; c.strokeStyle = '#6b55c9'; c.beginPath(); for (let i = 0; i <= 14; i++) c.lineTo(x0 + W * i / 14, fy + ((i * 17) % 4) * 4 - 2); c.stroke();
  for (const [s, e] of [[1, x0], [-1, x1]]) { const F: [number, number, number, number, number][] = [[14, 6, 78, 12, 0.25], [38, 4, 48, 9, 0.5], [2, 8, 120, 15, 0.1], [62, 6, 28, 7, 0.4]]; F.forEach(([dx, dy, h, w, a], i) => cry(e + s * dx, fy + dy, h, w, s * a, C[(i + (s > 0 ? 0 : 1)) % 3], i + (s > 0 ? 0 : 5))); }
  c.restore();
}
export function drawNight(c: Ctx, x0: number, W: number, vh: number, fy: number, t: number) {
  c.save();
  const g = c.createLinearGradient(0, 0, 0, vh); g.addColorStop(0, 'rgba(14,16,62,.93)'); g.addColorStop(0.65, 'rgba(58,44,122,.86)'); g.addColorStop(1, 'rgba(150,92,160,.8)'); c.fillStyle = g; c.fillRect(x0, 0, W, vh);
  for (let i = 0; i < 46; i++) { const x = x0 + ((i * 137.5) % 1000) / 1000 * W, y = ((i * 71.3) % 100) / 100 * vh * 0.8, a = 0.35 + 0.35 * Math.sin(t * 1.7 + i * 2.1); c.globalAlpha = a; circle(c, x, y, 1 + i % 3 * 0.6); c.fillStyle = '#fff'; c.fill(); }
  c.globalAlpha = 1;
  // 초승달
  const mx = x0 + W * 0.86, my = vh * 0.31; c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(mx, my, 22, 0.6, 4.7); c.quadraticCurveTo(mx - 12, my + 2, mx + 18.2, my + 12.4); c.closePath(); c.fill();
  // 구름 바다
  for (const [dy, col, sp, k] of [[-6, 'rgba(214,190,255,.5)', 9, 0], [14, 'rgba(236,222,255,.75)', -13, 40]] as [number, string, number, number][]) { c.fillStyle = col; c.beginPath(); c.moveTo(x0 - 70, vh + 40); const n = Math.ceil(W / 62) + 3; for (let i = -1; i < n; i++) { const x = x0 + i * 62 + (((t * sp + k) % 62) + 62) % 62 - 62, y = fy + dy + ((i * 7 + 21) % 3) * 4; c.lineTo(x, y + 14); c.arc(x + 31, y + 14, 33, Math.PI, 0); } c.lineTo(x0 + W + 90, vh + 40); c.closePath(); c.fill(); }
  c.restore();
}
/** 별이 나오는 구름 */
export function drawCloud(c: Ctx, x: number, y: number, t: number) {
  c.save(); c.translate(x, y + Math.sin(t * 2) * 2); c.beginPath(); c.arc(-30, 4, 15, Math.PI * 0.5, Math.PI * 1.5); c.arc(-12, -9, 17, Math.PI, Math.PI * 1.75); c.arc(13, -7, 15, Math.PI * 1.25, Math.PI * 1.95); c.arc(31, 5, 14, Math.PI * 1.5, Math.PI * 0.5); c.closePath();
  c.fillStyle = '#fff'; c.fill(); c.lineWidth = 2.6; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
  c.fillStyle = INK; for (const d of [-1, 1]) { circle(c, d * 8, 2, 2.4); c.fill(); } c.beginPath(); c.arc(0, 4, 4, 0.3, Math.PI - 0.3); c.lineWidth = 2; c.stroke(); c.fillStyle = 'rgba(255,130,170,.6)'; for (const d of [-1, 1]) { circle(c, d * 16, 6, 3.4); c.fill(); } c.restore();
}
/** 하마가 탄 나뭇잎 배 */
export function drawLeafBoat(c: Ctx, x: number, y: number, t: number) {
  c.save(); c.translate(x, y + Math.sin(t * 2.2) * 1.5); c.rotate(Math.sin(t * 1.7) * 0.03); c.lineJoin = 'round';
  c.beginPath(); c.moveTo(-54, -10); c.quadraticCurveTo(-34, 24, 4, 23); c.quadraticCurveTo(38, 21, 58, -16); c.quadraticCurveTo(30, 2, 0, 2); c.quadraticCurveTo(-30, 2, -54, -10); c.closePath(); c.fillStyle = '#6fc84a'; c.fill(); c.lineWidth = 2.8; c.strokeStyle = '#1d4a22'; c.stroke();
  c.lineWidth = 2; c.strokeStyle = 'rgba(29,74,34,.5)'; c.beginPath(); c.moveTo(-42, 0); c.quadraticCurveTo(0, 22, 48, -4); c.stroke(); c.restore();
}
export function drawFallStar(c: Ctx, x: number, y: number, r: number, a: number, big: boolean, t: number) {
  if (big) { const g = c.createRadialGradient(x, y, 2, x, y, r * 2.3); g.addColorStop(0, 'rgba(255,240,170,.8)'); g.addColorStop(1, 'rgba(255,240,170,0)'); c.fillStyle = g; circle(c, x, y, r * 2.3); c.fill(); }
  c.save(); c.translate(x, y); c.rotate(a); star(c, 0, 0, r * 1.22, true); c.restore();
  if (big) for (const d of [-1, 1]) { circle(c, x + d * r * 0.26, y - r * 0.02, r * 0.11); c.fillStyle = INK; c.fill(); }
  void t;
}

// ───────── 하마의 장식 가운데 숨은 방에서 받는 둘(나머지는 render/party.ts). 좌표는 하마 그림(140칸)의 가운데 기준, k는 배율
export function drawWear(c: Ctx, k: number, w: { pin?: boolean; crown?: boolean }) {
  if (w.crown) { // 별 왕관
    c.save(); c.translate(-1 * k, -56 * k); c.scale(k, k); c.lineJoin = 'round'; c.beginPath(); c.moveTo(-21, 7); c.lineTo(-23, -8); c.lineTo(-11, 0); c.lineTo(0, -13); c.lineTo(11, 0); c.lineTo(23, -8); c.lineTo(21, 7); c.quadraticCurveTo(0, 12, -21, 7); c.closePath(); c.fillStyle = '#ffd84a'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#a8560a'; c.stroke();
    star(c, 0, -14, 7.5, true); for (const d of [-1, 1]) { circle(c, d * 22.5, -9, 3); c.fillStyle = '#ff93c2'; c.fill(); c.lineWidth = 1.4; c.stroke(); } c.restore();
  }
  if (w.pin) { c.save(); c.translate(27 * k, -41 * k); c.rotate(0.45); c.scale(k, k); gemPath(c, 1, 11); c.lineJoin = 'round'; c.fillStyle = '#7fd8ff'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = '#1c5f94'; c.stroke(); c.lineWidth = 1.5; for (const q of [-0.6, 0, 0.6]) { c.beginPath(); c.moveTo(0, 8); c.lineTo(Math.sin(q) * 10, -Math.cos(q) * 7); c.stroke(); } circle(c, 0, 9, 3.6); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.6; c.stroke(); c.restore(); }
}
export function glowDoor(c: Ctx, x: number, y: number, R: number) { const g = c.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(255,250,215,.95)'); g.addColorStop(0.5, 'rgba(255,225,150,.5)'); g.addColorStop(1, 'rgba(255,225,150,0)'); c.fillStyle = g; circle(c, x, y, R); c.fill(); }
