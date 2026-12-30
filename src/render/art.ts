// 그림 조각들. 전부 캔버스 도형으로 그리고, 하마와 배경만 그림 파일을 쓴다.
import type { FishKind } from '../game/types.ts';
import { YAWN } from '../game/sim.ts';
import type { Fish } from '../game/sim.ts';
import type { Body, Solid } from '../game/physics.ts';
import { drawWear } from './bonus.ts';
import { drawBack, drawFront, drawGold } from './party.ts';
import type { Wear } from './party.ts';

export type Ctx = CanvasRenderingContext2D;
export const INK = '#12303c';
export const FONT = 'Jua, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const TAU = Math.PI * 2;

export interface Images { hippo: CanvasImageSource; background: CanvasImageSource }

export function txt(c: Ctx, s: string, x: number, y: number, size: number, color: string, o: { align?: CanvasTextAlign; stroke?: string; sw?: number; max?: number; alpha?: number } = {}) {
  c.save();
  if (o.alpha !== undefined) c.globalAlpha *= o.alpha;
  c.font = `${size}px ${FONT}`; c.textAlign = o.align || 'center'; c.textBaseline = 'middle';
  if (o.max) { const w = c.measureText(s).width; if (w > o.max) c.font = `${size * o.max / w}px ${FONT}`; }
  if (o.stroke) { c.lineJoin = 'round'; c.lineWidth = o.sw || 4; c.strokeStyle = o.stroke; c.strokeText(s, x, y); }
  c.fillStyle = color; c.fillText(s, x, y);
  c.restore();
}
export function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
export function circle(c: Ctx, x: number, y: number, r: number) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); }

export function star(c: Ctx, x: number, y: number, r: number, on: boolean, off = 'rgba(18,48,60,.22)') {
  c.save(); c.translate(x, y); c.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.5 : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
  c.closePath(); c.lineJoin = 'round';
  if (on) { c.lineWidth = r * 0.34; c.strokeStyle = '#a8560a'; c.stroke(); c.fillStyle = '#ffc933'; c.fill(); c.lineWidth = r * 0.12; c.strokeStyle = '#ffe48a'; c.stroke(); }
  else { c.lineWidth = r * 0.3; c.strokeStyle = off; c.stroke(); c.fillStyle = off; c.fill(); }
  c.restore();
}

// ───────── 물고기
const COL: Record<FishKind, [string, string, string]> = { // 몸, 배, 지느러미
  red: ['#ee4b3c', '#ffd2b8', '#b9271f'], mini: ['#ff9d2b', '#fff0c2', '#d96a08'], dash: ['#2f86ea', '#cfeaff', '#164fa8'],
  smart: ['#9b5be0', '#ecd9ff', '#5f2aa3'], puff: ['#f7cf3a', '#fff8d6', '#c98a0c'], big: ['#c2242f', '#f7b9a0', '#7a0f1c'], gnaw: ['#2fa98c', '#e2ffe0', '#14614f'],
};
export const fishColor = (k: FishKind) => COL[k][0];

export function drawFish(c: Ctx, f: Fish, x: number, y: number, r: number, t: number, look: { x: number; y: number }) {
  const [body, belly, fin] = COL[f.kind], asleep = f.sleep > 0, b = f.b, stir = asleep && f.sleep < YAWN.stir, perk = f.perk || 0;
  const sp = Math.hypot(b.vx, b.vy);
  const sc = f.scout, stare = !asleep && sc?.step === 1, dive = !asleep && sc?.step === 2;
  const bite = !asleep && (f.bite || 0) > 0;
  let ang = bite || stare || f.crew || f.mode === 1 || f.mode === 2 ? Math.atan2(f.dy, f.dx) : asleep || sp < 25 ? Math.atan2(look.y - y, look.x - x) : Math.atan2(b.vy, b.vx);
  let flip = Math.cos(ang) < 0 ? -1 : 1;
  if (asleep) { flip = f.face; ang = flip < 0 ? Math.PI - 0.15 : 0.15; } else f.face = flip;
  c.save(); c.translate(x, y);
  if (f.mode === 1 && f.kind !== 'puff') c.translate(Math.sin(t * 90) * 1.6, 0);
  if (stir) c.rotate(Math.sin(t * 34) * 0.12); // 깨어나기 바로 앞: 꿈틀
  if (perk > 0) c.translate(Math.sin(t * 55) * perk * 2, 0); // 버티거나 막 깨어남: 도리도리
  c.scale(flip, 1); c.rotate(flip < 0 ? Math.PI - ang : ang);
  const s = r * 1.18; c.scale(s, s);
  if ((f.mode === 2 && f.kind !== 'puff') || dive) c.scale(1.18, 0.86);
  if (stare) c.scale(1 - 0.12 * Math.min(1, sc!.t * 4), 1.06); // 움츠렸다가
  c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = Math.max(0.13, 1.5 / s);
  const wag = asleep ? Math.sin(t * 2 + f.ph) * 0.1 : Math.sin(t * (12 + sp * 0.05) + f.ph) * 0.32;
  const big = f.kind === 'puff' && r > 16;
  // 꼬리
  c.fillStyle = fin; c.beginPath(); c.moveTo(-0.75, 0); c.quadraticCurveTo(-1.2, wag * 0.6, -1.65, -0.62 + wag); c.quadraticCurveTo(-1.4, wag, -1.62, 0.58 + wag); c.quadraticCurveTo(-1.15, 0.25 + wag * 0.5, -0.75, 0); c.fill(); c.stroke();
  // 등지느러미
  if (big) { c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = 1.28; c.moveTo(Math.cos(a - 0.12) * 0.95, Math.sin(a - 0.12) * 0.95); c.lineTo(Math.cos(a) * q, Math.sin(a) * q); c.lineTo(Math.cos(a + 0.12) * 0.95, Math.sin(a + 0.12) * 0.95); } c.fill(); c.stroke(); }
  else if (f.kind === 'dash') { c.beginPath(); c.moveTo(0.3, -0.7); c.lineTo(-0.35, -1.45); c.lineTo(-0.3, -1); c.lineTo(-0.85, -1.15); c.lineTo(-0.6, -0.5); c.closePath(); c.fill(); c.stroke(); }
  else { c.beginPath(); c.moveTo(0.35, -0.72); c.quadraticCurveTo(-0.1, -1.38, -0.6, -1.1); c.lineTo(-0.62, -0.5); c.closePath(); c.fill(); c.stroke(); }
  // 몸
  const h = big ? 1 : 0.82;
  c.beginPath(); c.moveTo(-0.95, 0); c.bezierCurveTo(-0.6, -h * 1.25, 0.65, -h * 1.25, 1, -0.05); c.bezierCurveTo(0.75, h * 1.2, -0.6, h * 1.2, -0.95, 0); c.closePath();
  c.fillStyle = body; c.fill();
  c.save(); c.clip(); c.fillStyle = belly; c.beginPath(); c.ellipse(0.1, 0.72, 1, 0.55, 0, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-0.05, -0.62, 0.6, 0.18, 0, 0, TAU); c.fill(); c.restore();
  c.stroke();
  // 입
  const open = asleep ? 0.05 : bite ? 0.12 + 0.3 * Math.abs(Math.sin(t * 17)) : f.crew ? 0.3 : f.mode === 2 ? 0.34 : 0.13 + 0.12 * Math.abs(Math.sin(t * 9 + f.ph));
  c.beginPath(); c.moveTo(1, 0.1 - open * 0.3); c.quadraticCurveTo(0.6, 0.12, 0.34, 0.2); c.quadraticCurveTo(0.62, 0.3 + open, 0.9, 0.24 + open); c.closePath(); c.fillStyle = '#5a1020'; c.fill(); c.stroke();
  if (!asleep) { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 3; i++) { const q = 0.92 - i * 0.18; c.moveTo(q, 0.1); c.lineTo(q - 0.08, 0.1 + 0.16 + open * 0.3); c.lineTo(q - 0.16, 0.13); } c.fill(); }
  if (f.kind === 'gnaw') { c.fillStyle = '#fffbe6'; for (const q of [0.96, 0.7]) { rr(c, q - 0.24, 0.02 - open * 0.2, 0.25, 0.44 + open * 0.3, 0.05); c.fill(); c.stroke(); } } // 큼직한 앞니
  // 눈
  const ex = 0.42, ey = -0.22;
  if (stir && Math.sin(t * 16) > 0) { circle(c, ex, ey, 0.25); c.fillStyle = '#fff'; c.fill(); c.stroke(); circle(c, ex + 0.05, ey + 0.09, 0.1); c.fillStyle = INK; c.fill(); c.beginPath(); c.arc(ex, ey, 0.25, Math.PI, 0); c.closePath(); c.fillStyle = body; c.fill(); c.stroke(); } // 반쯤 뜬 눈
  else if (asleep) { c.beginPath(); c.arc(ex, ey, 0.2, 0.15, Math.PI - 0.15); c.stroke(); }
  else {
    const w = perk > 0 ? 0.4 : 0.27; circle(c, ex, ey, w); c.fillStyle = '#fff'; c.fill(); c.stroke(); circle(c, ex + 0.08, ey + 0.03, perk > 0 ? 0.09 : 0.12); c.fillStyle = INK; c.fill();
    if (f.kind !== 'mini' && f.kind !== 'puff') { c.lineWidth *= 1.3; c.beginPath(); c.moveTo(ex - 0.26, ey - 0.36); c.lineTo(ex + 0.28, ey - 0.16); c.stroke(); c.lineWidth /= 1.3; }
  }
  if (sc) { // 틈새꾼의 눈가면. 노려볼 때와 달려들 때는 눈이 번뜩인다
    c.save(); c.lineWidth = Math.max(0.1, 1.2 / s); c.beginPath(); c.moveTo(0.02, -0.5); c.quadraticCurveTo(0.45, -0.72, 0.86, -0.38); c.quadraticCurveTo(0.9, -0.1, 0.72, 0.04); c.quadraticCurveTo(0.42, 0.1, 0.1, -0.02); c.closePath(); c.fillStyle = f.kind === 'smart' ? '#ff9d2b' : '#3a2470'; c.fill(); c.strokeStyle = INK; c.stroke();
    c.beginPath(); c.moveTo(0.05, -0.3); c.lineTo(-0.62, -0.5 + wag * 0.5); c.lineTo(-0.5, -0.24); c.lineTo(-0.72, -0.04 + wag * 0.4); c.lineTo(0.06, -0.12); c.closePath(); c.fill(); c.stroke();
    if (asleep) { c.strokeStyle = '#fff'; c.beginPath(); c.arc(ex, ey, 0.17, 0.15, Math.PI - 0.15); c.stroke(); }
    else { const hot = stare || dive; c.beginPath(); c.moveTo(ex - 0.24, ey - 0.12); c.lineTo(ex + 0.26, ey + 0.02); c.quadraticCurveTo(ex + 0.08, ey + 0.24, ex - 0.18, ey + 0.12); c.closePath(); c.fillStyle = hot ? '#fff25a' : '#fff'; c.fill(); if (!hot) { circle(c, ex + 0.07, ey + 0.05, 0.075); c.fillStyle = INK; c.fill(); } }
    c.restore();
  }
  if (f.kind === 'smart' && !sc) { c.strokeStyle = '#ffd84a'; c.lineWidth = 0.13; circle(c, ex, ey, 0.36); c.stroke(); c.beginPath(); c.moveTo(ex - 0.36, ey); c.lineTo(-0.5, ey - 0.12); c.stroke(); c.strokeStyle = INK; }
  if (f.kind === 'big') { c.fillStyle = '#ffc933'; c.lineWidth = 0.07; c.beginPath(); c.moveTo(-0.32, -0.86); c.lineTo(-0.44, -1.42); c.lineTo(-0.14, -1.14); c.lineTo(0.06, -1.5); c.lineTo(0.24, -1.14); c.lineTo(0.52, -1.34); c.lineTo(0.38, -0.8); c.closePath(); c.fill(); c.stroke(); }
  if (f.crew) { // 조원의 머리띠
    c.beginPath(); c.moveTo(-0.42, -0.78); c.quadraticCurveTo(0.2, -0.86, 0.76, -0.5); c.strokeStyle = INK; c.lineWidth = 0.46; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 0.28; c.stroke();
    c.strokeStyle = INK; c.lineWidth = 0.3; c.beginPath(); c.moveTo(-0.42, -0.78); c.lineTo(-0.95, -0.95 + wag * 0.5); c.moveTo(-0.42, -0.78); c.lineTo(-0.9, -0.62 + wag * 0.5); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 0.15; c.stroke(); circle(c, 0.2, -0.79, 0.13); c.fillStyle = '#e8372c'; c.fill();
  }
  // 옆지느러미
  c.fillStyle = fin; c.beginPath(); c.ellipse(-0.2, 0.22 + wag * 0.1, 0.26, 0.14, 0.5 + wag, 0, TAU); c.fill();
  c.restore();
  if (stare) { const k = Math.min(1, sc!.t * 5), X = x + flip * r * 0.55, Y = y - r * 0.3, R = r * (0.9 + 0.5 * Math.sin(t * 22)) * k; c.save(); c.fillStyle = '#fff25a'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, q = i % 2 ? R * 0.2 : R; c.lineTo(X + Math.cos(a) * q, Y + Math.sin(a) * q); } c.closePath(); c.fill(); c.restore(); txt(c, '!', x, y - r - 13, 21 * k, '#fff25a', { stroke: '#3a2470', sw: 5 }); }
  if (dive) { c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,242,90,.75)'; c.lineWidth = 2; const l = Math.max(1, sp); c.beginPath(); for (const q of [-0.6, 0, 0.6]) { const X = x - b.vx / l * r * 1.7 - b.vy / l * r * q, Y = y - b.vy / l * r * 1.7 + b.vx / l * r * q; c.moveTo(X, Y); c.lineTo(X - b.vx / l * (10 - Math.abs(q) * 6), Y - b.vy / l * (10 - Math.abs(q) * 6)); } c.stroke(); c.restore(); }
  if (perk > 0 && !asleep) { c.save(); c.globalAlpha *= Math.min(1, perk * 3); c.lineCap = 'round'; for (const [w, col] of [[4.4, INK], [2.2, '#ffd84a']] as const) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); for (const a of [-2.2, -1.57, -0.94]) { c.moveTo(x + Math.cos(a) * r * 1.5, y + Math.sin(a) * r * 1.5); c.lineTo(x + Math.cos(a) * (r * 1.5 + 6), y + Math.sin(a) * (r * 1.5 + 6)); } c.stroke(); } c.restore(); } // 번쩍
  if (asleep && !stir) for (let i = 0; i < 2; i++) { const k = (t * 0.7 + f.ph + i * 0.5) % 1; txt(c, 'Z', x + r * 0.6 + k * 10, y - r - k * 20, 9 + k * 7, '#fff', { alpha: 1 - k, stroke: 'rgba(18,48,60,.6)', sw: 2.5 }); }
}

// ───────── 하마가 탄 공기 방울
export function drawHippo(c: Ctx, img: CanvasImageSource, x: number, y: number, r: number, t: number, o: { tilt?: number; danger?: number; yawn?: number; joy?: number; popped?: number; sad?: boolean; wear?: Wear | null }) {
  c.save(); c.translate(x, y);
  const wear = o.wear, joy = o.joy || 0, fear = o.danger && o.danger > 0 ? o.danger : 0;
  const wob = 1 + Math.sin(t * 3) * 0.012;
  if (!o.popped) { const g = c.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.1, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,.5)'); g.addColorStop(0.7, 'rgba(190,240,255,.28)'); g.addColorStop(1, 'rgba(140,220,250,.5)'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, r * wob, r / wob, 0, 0, TAU); c.fill(); }
  c.save();
  c.translate(fear > 0.6 ? Math.sin(t * 60) * 1.1 : 0, joy ? -Math.abs(Math.sin(t * 7)) * r * 0.16 : 0);
  c.rotate((o.tilt || 0) + (joy ? Math.sin(t * 7) * 0.12 : 0));
  const s = r * 1.86, k = s / 140;
  if (wear) drawBack(c, k, wear, t);
  c.drawImage(img, -s / 2, -s / 2 + r * 0.02, s, s);
  if (wear) { drawWear(c, k, wear); drawFront(c, k, wear); }
  if (o.yawn && o.yawn > 0) { // 하품: 커다란 입
    const q = Math.sin(Math.min(1, o.yawn / 0.9) * Math.PI);
    c.save(); c.translate(-1 * k, -16 * k); c.fillStyle = '#8c2447'; c.strokeStyle = '#7a2a4a'; c.lineWidth = 2.4 * k; c.beginPath(); c.ellipse(0, 6 * k * q, 21 * k, (4 + 24 * q) * k, 0, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#ff8fa8'; c.beginPath(); c.ellipse(0, (6 + 15 * q) * k, 13 * k, 9 * q * k, 0, 0, TAU); c.fill();
    c.fillStyle = '#fff'; for (const d of [-1, 1]) { rr(c, d * 10 * k - 4 * k, (6 + 15 * q) * k, 8 * k, 9 * q * k, 3 * k); c.fill(); }
    c.restore();
  }
  if (fear > 0.25 || o.sad) { // 땀방울, 눈물
    c.fillStyle = '#7fd8ff'; c.strokeStyle = '#2a7fb0'; c.lineWidth = 1.6 * k;
    const y0 = -34 * k + ((t * 30) % 10) * k;
    const drop = (X: number, Y: number, q: number) => { c.beginPath(); c.moveTo(X, Y - 9 * q); c.quadraticCurveTo(X + 7 * q, Y + 1 * q, X, Y + 5 * q); c.quadraticCurveTo(X - 7 * q, Y + 1 * q, X, Y - 9 * q); c.fill(); c.stroke(); };
    if (o.sad) { drop(-26 * k, y0 + 4 * k, k * 1.2); drop(26 * k, y0 + 4 * k, k * 1.2); } else drop(38 * k, y0 - 12 * k, k * 1.3);
  }
  c.restore();
  if (!o.popped) {
    c.lineWidth = Math.max(1.4, r * 0.06); c.strokeStyle = fear > 0.6 ? 'rgba(255,140,120,.95)' : 'rgba(255,255,255,.9)'; c.beginPath(); c.ellipse(0, 0, r * wob, r / wob, 0, 0, TAU); c.stroke();
    if (wear?.gold && fear <= 0.6) drawGold(c, r, wob, t);
    c.lineWidth = r * 0.09; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(0, 0, r * 0.78, 3.6, 4.35); c.stroke(); c.beginPath(); c.arc(0, 0, r * 0.78, 4.55, 4.65); c.stroke();
  }
  c.restore();
}

// ───────── 덩굴(그은 선)
export type Poly = { x: number; y: number }[];
export function strands(b: Body, x: number, y: number, a: number): Poly[] {
  const out: Poly[] = [[]], p = b.pts!, c = Math.cos(a), s = Math.sin(a);
  for (let i = 0; i < p.length; i += 2) {
    out[out.length - 1].push({ x: x + p[i] * c - p[i + 1] * s, y: y + p[i] * s + p[i + 1] * c });
    if (b.cut[i >> 1]) out.push([]);
  }
  return out.filter((q) => q.length);
}
export function smoothPath(c: Ctx, p: Poly) {
  c.beginPath(); c.moveTo(p[0].x, p[0].y);
  if (p.length === 1) { c.lineTo(p[0].x + 0.01, p[0].y); return; }
  for (let i = 1; i < p.length - 1; i++) c.quadraticCurveTo(p[i].x, p[i].y, (p[i].x + p[i + 1].x) / 2, (p[i].y + p[i + 1].y) / 2);
  c.lineTo(p[p.length - 1].x, p[p.length - 1].y);
}
/** grow 0~1: 잎이 돋는 정도 */
export function drawVine(c: Ctx, ps: Poly[], grow: number, bad = false) {
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  const lay = (w: number, col: string, dy = 0) => { c.lineWidth = w; c.strokeStyle = col; for (const p of ps) { c.save(); c.translate(0, dy); smoothPath(c, p); c.stroke(); c.restore(); } };
  if (grow > 0) for (const p of ps) for (let i = 5, k = 0; i < p.length - 3; i += 8, k++) {
    const a = Math.atan2(p[i + 1].y - p[i - 1].y, p[i + 1].x - p[i - 1].x) + (k % 2 ? 1 : -1) * 1.05, g = Math.min(1, Math.max(0, grow * 1.6 - k * 0.05));
    if (g <= 0) continue;
    c.save(); c.translate(p[i].x, p[i].y); c.rotate(a); c.translate(5, 0); c.scale(g, g);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(6, -6.5, 14, 0); c.quadraticCurveTo(6, 6.5, 0, 0); c.fillStyle = '#58b83c'; c.fill(); c.lineWidth = 1.8; c.strokeStyle = '#1d4a22'; c.stroke(); c.restore();
  }
  lay(14.5, bad ? '#8f1d16' : '#1d4a22'); lay(10, bad ? '#ff7a5c' : '#c3ec4e'); lay(3, bad ? '#ffd0c0' : '#f3ffb5', -2);
  c.restore();
}

/** 닳은 자리: 누렇게 바래다가, 많이 닳으면 실오라기가 일어나고 빨갛게 깜빡인다 */
export function drawWorn(c: Ctx, b: Body, x: number, y: number, a: number, t: number) {
  const w: number[] | undefined = b.data?.wear, p = b.pts!; if (!w) return; const C = Math.cos(a), S = Math.sin(a), X = (i: number) => x + p[i * 2] * C - p[i * 2 + 1] * S, Y = (i: number) => y + p[i * 2] * S + p[i * 2 + 1] * C;
  c.save(); c.lineCap = 'round';
  for (let i = 0; i < w.length - 1; i++) { if (b.cut[i]) continue; const k = Math.min(1, (w[i] + w[i + 1]) / 2); if (k < 0.18) continue; c.globalAlpha = Math.min(1, k * 1.25); c.lineWidth = 10; c.strokeStyle = k > 0.72 && Math.sin(t * 22) > 0 ? '#ff5a3c' : k > 0.45 ? '#d9822b' : '#e6c23f'; c.beginPath(); c.moveTo(X(i), Y(i)); c.lineTo(X(i + 1), Y(i + 1)); c.stroke(); }
  c.lineWidth = 1.9; c.strokeStyle = '#7a3d10';
  for (let i = 1; i < w.length - 1; i++) { if (w[i] < 0.5 || b.cut[i] || b.cut[i - 1]) continue; c.globalAlpha = 1; const n = Math.atan2(Y(i + 1) - Y(i - 1), X(i + 1) - X(i - 1)); c.beginPath(); for (const d of [-1, 1]) { const q = n + d * (1.1 + 0.5 * Math.sin(i * 7)), l = 6 + 7 * w[i]; c.moveTo(X(i), Y(i)); c.lineTo(X(i) + Math.cos(q) * l, Y(i) + Math.sin(q) * l); } c.stroke(); }
  c.restore();
}

// ───────── 지형
export function drawSolid(c: Ctx, s: Solid, x: number, y: number, a: number, t: number, left: number) {
  const w = s.hw * 2, h = s.hh * 2, kind = s.tag;
  if (kind === 'wall') return;
  c.save(); c.translate(x, y); c.lineJoin = 'round';
  if (kind === 'urchin') {
    const r = s.hw; c.strokeStyle = INK; c.fillStyle = '#4b2a7a'; c.lineWidth = 2;
    c.beginPath(); for (let i = 0; i < 36; i++) { const q = i % 2 ? r * 0.72 : r * (1.12 + 0.05 * Math.sin(t * 3 + i)), k = i / 36 * TAU; c.lineTo(Math.cos(k) * q, Math.sin(k) * q); } c.closePath(); c.fill(); c.stroke();
    circle(c, 0, 0, r * 0.62); c.fillStyle = '#6d45ab'; c.fill(); c.fillStyle = 'rgba(255,255,255,.3)'; circle(c, -r * 0.2, -r * 0.22, r * 0.16); c.fill();
    c.fillStyle = '#fff'; for (const d of [-1, 1]) { circle(c, d * r * 0.22, r * 0.06, r * 0.14); c.fill(); } c.fillStyle = INK; for (const d of [-1, 1]) { circle(c, d * r * 0.2, r * 0.08, r * 0.07); c.fill(); }
    c.restore(); return;
  }
  if (kind === 'jelly') {
    const r = s.hw, p = Math.sin(t * 4) * 0.08; c.strokeStyle = '#a03a86'; c.lineWidth = 2.6; c.lineCap = 'round';
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * r * 0.32, r * 0.2); c.quadraticCurveTo(i * r * 0.4 + Math.sin(t * 5 + i) * 5, r * 0.8, i * r * 0.32 + Math.sin(t * 5 + i + 1) * 5, r * 1.35); c.stroke(); }
    c.scale(1 + p, 1 - p); c.beginPath(); c.arc(0, r * 0.15, r, Math.PI, 0); c.quadraticCurveTo(r * 0.7, r * 0.55, r * 0.4, r * 0.25); c.quadraticCurveTo(0, r * 0.62, -r * 0.4, r * 0.25); c.quadraticCurveTo(-r * 0.7, r * 0.55, -r, r * 0.15); c.closePath();
    c.fillStyle = 'rgba(255,130,214,.88)'; c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(-r * 0.35, -r * 0.42, r * 0.22, r * 0.13, -0.6, 0, TAU); c.fill();
    c.fillStyle = INK; circle(c, -r * 0.28, 0, 2.2); c.fill(); circle(c, r * 0.28, 0, 2.2); c.fill();
    c.restore(); return;
  }
  c.rotate(a);
  if (kind === 'coral') { // 가시 산호: 둘레에 뾰족한 가지가 돋아 있다
    const X = -s.hw, Y = -s.hh, tip = (x0: number, y0: number, n: number, i: number) => { const l = 7 + (i * 5) % 4; c.moveTo(x0 - Math.sin(n) * 5, y0 + Math.cos(n) * 5); c.lineTo(x0 + Math.cos(n) * l, y0 + Math.sin(n) * l); c.lineTo(x0 + Math.sin(n) * 5, y0 - Math.cos(n) * 5); };
    c.beginPath(); const nx = Math.max(2, Math.round(w / 12)), ny = Math.max(1, Math.round(h / 12)); for (let i = 0; i < nx; i++) { const q = X + w * (i + 0.5) / nx; tip(q, Y, -Math.PI / 2, i); tip(q, -Y, Math.PI / 2, i + 1); } for (let i = 0; i < ny; i++) { const q = Y + h * (i + 0.5) / ny; tip(X, q, Math.PI, i); tip(-X, q, 0, i + 2); }
    c.fillStyle = '#ffd2e0'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#7b1f4a'; c.stroke(); const g = c.createLinearGradient(0, Y, 0, -Y); g.addColorStop(0, '#ff7fa6'); g.addColorStop(1, '#b8367a'); rr(c, X, Y, w, h, Math.min(9, h / 2)); c.fillStyle = g; c.fill(); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < w * h / 260; i++) { circle(c, X + 6 + (i * 31.7) % Math.max(1, w - 12), Y + 5 + (i * 17.9) % Math.max(1, h - 10), 1.8 + i % 2); c.fill(); }
    if (s.spin) { circle(c, 0, 0, Math.min(7, s.hh - 1)); c.fillStyle = '#ffc933'; c.fill(); c.lineWidth = 2; c.stroke(); } c.restore(); return;
  }
  if (kind === 'crumble' && s.data.gone) c.translate(Math.sin(t * 70) * 1.8, 0);
  const X = -s.hw, Y = -s.hh, steep = Math.abs(Math.sin(a)) > 0.8;
  const base = { stone: ['#8fa1ad', '#6d808e'], floor: ['#8fa1ad', '#60727f'], sponge: ['#ffb3d1', '#ff86b6'], slime: ['#8fa1ad', '#6d808e'], crumble: ['#c9b08a', '#a58a62'] }[kind as string] || ['#8fa1ad', '#6d808e'];
  rr(c, X, Y, w, h, kind === 'floor' ? 10 : Math.min(9, h / 2));
  const g = c.createLinearGradient(0, Y, 0, Y + Math.min(h, 90)); g.addColorStop(0, base[0]); g.addColorStop(1, base[1]); c.fillStyle = g; c.fill();
  c.save(); c.clip();
  if (kind === 'sponge') { c.fillStyle = 'rgba(190,40,110,.28)'; for (let i = 0; i < w * h / 210; i++) { circle(c, X + (i * 37.7) % w, Y + (i * 23.3) % h, 2 + i % 3); c.fill(); } }
  else {
    c.strokeStyle = 'rgba(18,48,60,.24)'; c.lineWidth = 2; // 벽돌 줄눈
    for (let r = 0; r * 26 < h; r++) { const yy = Y + 14 + r * 26; c.beginPath(); c.moveTo(X, yy); c.lineTo(X + w, yy); c.stroke(); for (let k = (r % 2) * 22; k < w; k += 44) { c.beginPath(); c.moveTo(X + k + 8, yy); c.lineTo(X + k + 8, yy + 26); c.stroke(); } }
    if (kind === 'crumble') { c.strokeStyle = 'rgba(70,40,10,.75)'; c.lineWidth = 2; for (let k = 14; k < w; k += 34) { c.beginPath(); c.moveTo(X + k, Y); c.lineTo(X + k + 6, Y + h * 0.35); c.lineTo(X + k - 3, Y + h * 0.6); c.lineTo(X + k + 5, Y + h); c.stroke(); } }
    c.fillStyle = 'rgba(255,255,255,.2)'; c.fillRect(X, Y, w, 3);
  }
  c.restore();
  c.lineWidth = 2.6; c.strokeStyle = INK; rr(c, X, Y, w, h, kind === 'floor' ? 10 : Math.min(9, h / 2)); c.stroke();
  // 이끼
  if ((kind === 'stone' || kind === 'floor' || kind === 'slime') && !steep && !s.spin && w > 26) {
    const m = kind === 'slime' ? ['#3fe0b0', '#0f7f68'] : ['#86c93a', '#2f6a1c'], d = kind === 'slime' ? 8 : 6;
    c.beginPath(); c.moveTo(X + 3, Y - 2); c.lineTo(X + w - 3, Y - 2); c.quadraticCurveTo(X + w + 3, Y + 1, X + w - 1, Y + d);
    const n = Math.max(2, Math.round(w / 15)); for (let i = n; i > 0; i--) { const q = X + w * (i - 1) / n, k = X + w * (i - 0.5) / n; c.quadraticCurveTo(k, Y + d + 3 + (i * 7) % 5, i === 1 ? X + 1 : q, Y + d - (i % 2)); }
    c.quadraticCurveTo(X - 3, Y + 1, X + 3, Y - 2); c.closePath(); c.fillStyle = m[0]; c.fill(); c.lineWidth = 2; c.strokeStyle = m[1]; c.stroke();
    if (kind === 'slime') { c.fillStyle = 'rgba(255,255,255,.65)'; for (let k = 12; k < w; k += 40) { c.beginPath(); c.ellipse(X + (k + t * 26) % w, Y + 1.5, 6, 1.5, 0, 0, TAU); c.fill(); } }
  }
  if (s.spin) { circle(c, 0, 0, Math.min(7, s.hh - 1)); c.fillStyle = '#ffc933'; c.fill(); c.lineWidth = 2; c.stroke(); }
  c.restore();
}
export function drawLog(c: Ctx, p: Poly) {
  c.save(); c.lineCap = 'round'; for (const [w, col] of [[19, INK], [14.5, '#b9793f'], [4, '#dda264']] as [number, string][]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(p[0].x, p[0].y); c.lineTo(p[p.length - 1].x, p[p.length - 1].y); c.stroke(); }
  c.restore();
}
export function drawRock(c: Ctx, x: number, y: number, r: number, a: number) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); for (let i = 0; i < 9; i++) { const k = i / 9 * TAU, q = r * (0.98 + ((i * 7) % 4) * 0.035); c.lineTo(Math.cos(k) * q, Math.sin(k) * q); } c.closePath();
  c.fillStyle = '#7d8791'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.fillStyle = 'rgba(255,255,255,.28)'; c.beginPath(); c.ellipse(-r * 0.3, -r * 0.35, r * 0.35, r * 0.2, -0.5, 0, TAU); c.fill(); c.restore();
}
export function drawNest(c: Ctx, x: number, y: number, kinds: { kind: FishKind; n: number }[], t: number, busy: boolean) {
  c.save(); c.translate(x, y);
  c.strokeStyle = INK; c.lineWidth = 2.4;
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, q = 32; c.save(); c.translate(Math.cos(a) * q, Math.sin(a) * q * 0.86); c.rotate(a); rr(c, -8 - (i % 3), -12, 17 + (i % 3) * 2, 24, 8); c.fillStyle = ['#8b7a68', '#9b8a77', '#7a6a59'][i % 3]; c.fill(); c.stroke(); c.restore(); }
  c.beginPath(); c.ellipse(0, 0, 28, 24, 0, 0, TAU); c.fillStyle = '#16121f'; c.fill(); c.stroke();
  c.strokeStyle = 'rgba(160,140,255,.35)'; c.lineWidth = 2; for (let i = 0; i < 2; i++) { c.beginPath(); c.ellipse(0, 0, 9 + i * 8, 7 + i * 7, 0, t * (busy ? 5 : 1.6) + i * 2, t * (busy ? 5 : 1.6) + i * 2 + 3.6); c.stroke(); }
  if (!busy) { const on = (t * 0.7 + x) % 3 > 0.2; for (const d of [-1, 1]) { c.fillStyle = '#fff3a0'; if (on) { c.beginPath(); c.ellipse(d * 7, -2, 4, 5, 0, 0, TAU); c.fill(); c.fillStyle = '#16121f'; circle(c, d * 7 + Math.sin(t) * 1.4, -1, 2); c.fill(); } } }
  c.restore();
  // 무엇이 몇 마리 나오는지
  const W = kinds.length * 46, y0 = y + 41;
  kinds.forEach((k, i) => { const X = x - W / 2 + 23 + i * 46; rr(c, X - 21, y0 - 9, 42, 18, 9); c.fillStyle = COL[k.kind][0]; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); txt(c, `×${k.n}`, X, y0 + 1, 13, '#fff', { stroke: INK, sw: 3 }); });
}
export function drawPearl(c: Ctx, x: number, y: number, t: number, got: number) {
  c.save(); c.translate(x, y + Math.sin(t * 2.4) * 2);
  if (got > 0) { c.globalAlpha = Math.max(0, 1 - got); c.scale(1 + got * 1.6, 1 + got * 1.6); }
  const g = c.createRadialGradient(0, 0, 4, 0, 0, 22); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; circle(c, 0, 0, 22); c.fill();
  const q = c.createRadialGradient(-3, -4, 1, 0, 0, 11); q.addColorStop(0, '#fff'); q.addColorStop(0.6, '#fbe3f2'); q.addColorStop(1, '#d9a7cf'); circle(c, 0, 0, 10); c.fillStyle = q; c.fill(); c.lineWidth = 2.2; c.strokeStyle = '#7b3f73'; c.stroke();
  c.restore();
}
