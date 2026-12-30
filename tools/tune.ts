// 단계별 난이도 맞추기: LEVEL=easy|normal|hard node tools/tune.ts [단계번호...]   (번호가 없으면 전부)
//  사람처럼 막는 모의 플레이어(빈틈과 닳은 곳에 덧긋고, 급하면 하품)로 잰다.
//  1) 하마 둘레에 동그라미를 칠 때 한 번에 깨는 비율이 목표(goal)에 오도록 물고기 수·속도·잉크를 정한다.
//  2) 손떨림이 있어도 가장 잘 버티는 선을 찾아 힌트로 적는다. 그래도 잘 안 깨지면 조금 쉽게 해서 다시 찾는다.
//  3) 힌트 선 위에 진주를 놓고, 힌트대로 했을 때 쓰는 잉크로 잉크 별 기준을 정한다.
//  HINT=1이면 물고기와 잉크는 그대로 두고, 약한 힌트만 새로 찾는다(FORCE=1이면 약하지 않아도 찾는다). SALT=1처럼 바꾸면 다른 선을 찾는다.
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { Level, Pt, Stage, Tuned } from '../src/game/types.ts';
import { makeStage as make, STAGE_COUNT } from '../src/game/stages.ts';
import { Sim, rng } from '../src/game/sim.ts';
import { length, MIN_LEN } from '../src/game/stroke.ts';
import { follow } from '../src/game/coach.ts';
import { chance, draw, human, mutate, play, randomShape, shake, trace } from './strokes.ts';
import type { Shape } from './strokes.ts';

const LV = (process.env.LEVEL || 'normal') as Level, HINT = !!process.env.HINT, SALT = +(process.env.SALT || 0);
const OUT = fileURLToPath(new URL(`../src/game/tuned${LV === 'normal' ? '' : '-' + LV}.json`, import.meta.url));
const makeStage = (i: number, t: Partial<Tuned> = {}) => make(i, t, LV);

/** 목표: 동그라미를 치고 덧긋고 하품하는 사람이 한 번에 깨는 비율. 장마다 [첫 단계, 마지막 단계] */
const GOAL: Record<Level, [number, number][]> = {
  easy: [[0.95, 0.8], [0.75, 0.5], [0.65, 0.45], [0.55, 0.35], [0.62, 0.42]],
  normal: [[0.88, 0.7], [0.65, 0.4], [0.55, 0.35], [0.45, 0.22], [0.38, 0.2]],
  hard: [[0.42, 0.24], [0.24, 0.14], [0.2, 0.12], [0.16, 0.08], [0.18, 0.08]],
};
export const goal = (no: number) => { const [a, b] = GOAL[LV][Math.floor((no - 1) / 10)]; return a + (b - a) * ((no - 1) % 10) / 9; };
// 0보다 작은 쪽에서는 천천히 줄여서 떼가 두세 마리로 휑해지지 않게 한다
const params = (d: number) => ({ speed: +(0.72 + (d < 0 ? 0.5 : 0.8) * d).toFixed(3), count: +(0.7 + (d < 0 ? 0.45 : 1) * d).toFixed(3), ink: Math.round((440 - 235 * d) / 5) * 5 });

/** 게임에 적히는 성긴 점 */
const thin = (l: Pt[]) => { const o: Pt[] = []; for (let k = 0; k < l.length; k += 3) o.push({ x: Math.round(l[k].x), y: Math.round(l[k].y) }); if ((l.length - 1) % 3) { const e = l[l.length - 1]; o.push({ x: Math.round(e.x), y: Math.round(e.y) }); } return o; };
interface Found { l: Pt[]; p: number; wins: Pt[][] }
/** 손떨림에도 가장 잘 깨지는 선 */
function bestLine(st: Stage, salt = SALT): Found | null {
  const r = rng(st.id * 131 + salt * 7001 + 17), solids = new Sim(st).w.solids, seen: { s: Shape; l: Pt[]; v: number }[] = [];
  const trial = (s: Shape) => { const l = draw(trace(s), st, solids); if (!l) return; const t = thin(l), a = human(st, t); if (!a) return; seen.push({ s, l: t, v: a.phase === 'won' ? 1 + a.danger / 1e4 : a.t / st.time }); };
  for (let k = 0; k < 400 && seen.length < 70; k++) trial(randomShape(r, st));
  for (let k = 0; k < 90 && seen.length; k++) { seen.sort((a, b) => b.v - a.v); trial(mutate(r, seen[Math.floor(r() * Math.min(12, seen.length))].s, 0.7)); }
  // 첫 선이 제 몫을 해야 힌트다: 덧긋지 않아도 절반은 버티는 선만 쓴다(그런 선이 없으면 있는 것 가운데서)
  const all = seen.filter((q) => q.v >= 1), stands = (l: Pt[]) => { const d = follow(l, st, solids, st.ink, MIN_LEN); return !!d && length(d) > 90 && play(st, d, { yawn: true }).t >= 0.5; };
  const good = all.filter((q) => stands(q.l)), wins = good.length >= 3 ? good : all; if (!wins.length) return null;
  const rate = (l: Pt[], n: number, seed: number) => { const q = rng(seed); let w = 0; for (let k = 0; k < n; k++) if (human(st, shake(l, q, 8))?.phase === 'won') w++; return w / n; };
  const short = (l: Pt[]) => length(l) / 2500; // 비슷하면 짧은 선
  let top = wins.sort((a, b) => length(a.l) - length(b.l)).slice(0, 36).map((q) => ({ ...q, p: rate(q.l, 8, 3) })).sort((a, b) => b.p - short(b.l) - a.p + short(a.l)).slice(0, 8);
  for (const q of top.slice(0, 4)) for (let k = 0; k < 4; k++) { const s = mutate(r, q.s, 0.35), l0 = draw(trace(s), st, solids); if (!l0) continue; const l = thin(l0); if (human(st, l)?.phase === 'won' && (wins !== good || stands(l))) top.push({ s, l, v: 1, p: rate(l, 8, 3) }); }
  top = top.sort((a, b) => b.p - short(b.l) - a.p + short(a.l)).slice(0, 5).map((q) => ({ ...q, p: rate(q.l, 32, 11) })).sort((a, b) => b.p - short(b.l) - a.p + short(a.l));
  return { l: top[0].l, p: top[0].p, wins: wins.map((q) => q.l) };
}
/** 진주는 힌트 선 위에서 다른 승리 선들이 잘 지나지 않는 곳에, 잉크 별 기준은 힌트대로 했을 때 쓰는 잉크로 */
function dress(st: Stage, f: Found): Partial<Tuned> {
  let pearl = { x: -99, y: -99 }, bs = 9; const drawn = follow(f.l, st, new Sim(st).w.solids, st.ink, MIN_LEN) || f.l;
  for (let k = Math.floor(drawn.length * 0.12); k < drawn.length * 0.88; k++) {
    const p = drawn[k]; if (p.y < 90 || p.x < 16 || p.x > 384 || p.y > 632) continue;
    const c = f.wins.filter((w) => w.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 20)).length / f.wins.length + Math.abs(k / drawn.length - 0.5) * 0.15; if (c < bs) { bs = c; pearl = { x: Math.round(p.x), y: Math.round(p.y) }; }
  }
  const len = length(drawn), r = rng(7), used: number[] = []; for (let k = 0; k < 24; k++) { const s = human(st, shake(f.l, r, 8)); if (s?.phase === 'won') used.push(s.used); }
  used.sort((a, b) => a - b); const base = human(st, f.l)!.used, quiet = play(st, drawn).win, calm = quiet || play(st, drawn, { yawn: true }).win; // 손을 안 써도, 하품만 해도 버티는 선인가
  const mid = !st.tough && calm ? len : Math.max(base, used[Math.floor(used.length / 2)] || 0); // 덧그어야 버티는 선이면 덧긋는 잉크까지 넉넉히
  return { hint: f.l.flatMap((p) => [p.x, p.y]), pearl, par: Math.min(Math.round((st.ink + 60) / 5) * 5, Math.ceil((mid * 1.08 + 6) / 5) * 5), ...(st.crew && !quiet ? { help: 1 as const } : {}) };
}
function tuneOne(no: number): { r: Tuned; note: string } {
  const i = no - 1, old = makeStage(i), want = goal(no), base = old.speed - 0.72; let d = base / (base < 0 ? 0.5 : 0.8), got = 0;
  let P = { speed: old.speed, count: old.count, ink: old.ink }, f: Found | null = null;
  if (!HINT) {
    const bot = -0.45, top = LV === 'hard' ? 1 : LV === 'normal' ? 0.85 : 0.6; let lo = bot, hi = top, best = { d: bot, e: 9, g: 0 }; if (!old.hint.length) d = 0.3;
    for (let k = 0; k < 6; k++) { got = chance(makeStage(i, params(d)), 'ring', 24, 5 + k); const e = Math.abs(got - want); if (e < best.e) best = { d, e, g: got }; if (e < 0.05) break; if (got > want) lo = d; else hi = d; d = (lo + hi) / 2; }
    // 동그라미가 아예 안 통하는 지형은 힌트로 맞춘다: 너무 휑해지지 않게 예전 세기 가까이에서 시작한다
    if (best.g < want - 0.12) best.d = old.hint.length ? Math.max(best.d, base / (base < 0 ? 0.5 : 0.8) - 0.1) : 0.15;
    d = best.d; got = best.g; const need = +(process.env.NEED || 0) || LV === 'hard' ? +(process.env.NEED || 0.54) : LV === 'normal' ? 0.68 : 0.78; let keep: { d: number; f: Found } | null = null;
    for (let k = 0; k < 5; k++) { P = params(d); f = bestLine(makeStage(i, { ...P, pearl: { x: -99, y: -99 } })); if (f && (!keep || f.p > keep.f.p)) keep = { d, f }; if (f && f.p >= need) break; d = Math.max(bot, d - 0.13); }
    if (keep) { f = keep.f; d = keep.d; P = params(d); }
  } else { // 지금 힌트가 약할 때만 새로 찾고, 확실히 나을 때만 바꾼다. 아니면 잰 비율만 새로 적는다
    const was = chance(old, 'hint', 40); if (process.env.FORCE || was < 0.65) f = bestLine(old);
    if (!f || f.p < (process.env.FORCE ? 0.5 : was + 0.08)) { const { speed, count, ink, par, pearl, hint, help } = old, rate = Math.round(100 * chance(old, 'ring', 40)); return { r: { speed, count, ink, par, pearl, hint, rate, firm: Math.round(100 * was), ...(help ? { help } : {}) }, note: `힌트 그대로 ${Math.round(was * 100)}%, 동그라미 ${rate}%` }; }
  }
  const st = makeStage(i, P), t = f ? dress(st, f) : { hint: [], pearl: { x: 200, y: 540 }, par: st.ink };
  const end = make(i, { ...P, ...t }, LV), rate = Math.round(100 * chance(end, 'ring', 40)), firm = f ? Math.round(100 * chance(end, 'hint', 40)) : 0;
  return { r: { ...P, par: t.par!, pearl: t.pearl!, hint: t.hint!, rate, firm, ...(t.help ? { help: 1 as const } : {}) }, note: `세기 ${d.toFixed(2)} 동그라미 ${rate}%(목표 ${Math.round(want * 100)}) 힌트 ${firm}% 잉크 ${t.par}/${P.ink}` };
}

/** 힌트는 두고 잉크 별 기준만 다시 정한다: PAR=1 */
function reprice(no: number): { r: Tuned; note: string } { const { speed, count, ink, pearl, hint, help, rate, firm, par } = makeStage(no - 1), d = dress(makeStage(no - 1), { l: hint.length ? Array.from({ length: hint.length / 2 }, (_, k) => ({ x: hint[k * 2], y: hint[k * 2 + 1] })) : [], p: 1, wins: [[{ x: -99, y: -99 }]] }), to = Math.max(par, d.par!); return { r: { speed, count, ink, par: to, pearl, hint, rate, firm, ...(help ? { help } : {}) }, note: `잉크 별 ${par} → ${to}` }; }
if (process.env.TUNE_WORKER) process.on('message', (no: number) => { process.send!({ no, ...(process.env.PAR ? reprice(no) : tuneOne(no)) }); });
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const list = process.argv.slice(2).map(Number).filter(Boolean), todo = list.length ? list : Array.from({ length: STAGE_COUNT }, (_, i) => i + 1);
  const save = (no: number, r: Tuned) => { const all = JSON.parse(readFileSync(OUT, 'utf8')); all[no] = r; writeFileSync(OUT, '{\n' + Object.keys(all).map(Number).sort((a, b) => a - b).map((k) => `"${k}": ${JSON.stringify(all[k])}`).join(',\n') + '\n}\n'); };
  for (let k = 0; k < Math.min(cpus().length, todo.length); k++) {
    const p = fork(fileURLToPath(import.meta.url), { env: { ...process.env, TUNE_WORKER: '1' } }), next = () => { const n = todo.shift(); if (n) p.send(n); else p.kill(); };
    p.on('message', (m: any) => { if (m.r) save(m.no, m.r); console.log(String(m.no).padStart(2), makeStage(m.no - 1).name, m.note); next(); }); next();
  }
}
