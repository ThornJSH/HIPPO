// 단계별 난이도 맞추기: node tools/tune.ts [단계번호...]   (번호가 없으면 전부)
//  1) "배우는 모의 플레이어" 여러 명이 단계를 깰 때까지 몇 번 시도하는지 재고,
//     그 횟수가 목표 곡선에 오도록 물고기 수·속도·잉크를 정한다.
//  2) 손떨림이 있어도 이기는 선을 찾아 힌트로 적고, 그 선 위에 진주를 놓고, 잉크 별 기준을 정한다.
import { fork } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import type { Level, Pt, Stage, Tuned } from '../src/game/types.ts';
import { makeStage as make, STAGE_COUNT } from '../src/game/stages.ts';
import { Sim, rng } from '../src/game/sim.ts';
import { length } from '../src/game/stroke.ts';
import { draw, mutate, play, randomShape, steady, trace } from './strokes.ts';
import type { Rnd, Shape, Skill } from './strokes.ts';

/** 난이도: LEVEL=easy|normal|hard node tools/tune.ts. 보통을 먼저 맞추고, 쉬움과 어려움은 그 둘레에서 찾는다 */
const LV = (process.env.LEVEL || 'normal') as Level, HOW = { easy: 0.62, normal: 1, hard: 1.5 }[LV];
const file = (v: Level) => fileURLToPath(new URL(`../src/game/tuned${v === 'normal' ? '' : '-' + v}.json`, import.meta.url)), OUT = file(LV);
const makeStage = (i: number, t: Partial<Tuned> = {}) => make(i, t, LV);
const CAP = 40, SALT = +(process.env.SALT || 0); // 힌트가 마음에 안 들면 SALT=1처럼 바꿔 다른 선을 찾는다

/** 목표: 평균 몇 번 만에 깨는가. 장이 바뀌면 숨을 돌리고, 대왕 단계는 솟는다. */
export function target(no: number): number {
  const i = no - 1, k = i % 10;
  const base = 1.3 * Math.exp(Math.log(9) * i / 49);
  return Math.max(LV === 'hard' ? 1.3 : 1.1, HOW * base * (k === 0 ? 0.6 : k === 1 ? 0.75 : k === 9 ? 1.35 : 0.85 + k * 0.035));
}

/** 앞서 가장 오래 버틴 선을 조금씩 고쳐 가며 다시 해 보는 플레이어 */
function learner(st: Stage, r: Rnd, cap: number, keep?: (s: Shape, l: Pt[]) => void, skill: Skill = {}): number {
  const solids = new Sim(st).w.solids;
  let best: Shape | null = null, bt = -1;
  for (let n = 1; n <= cap; n++) {
    let s: Shape, l: Pt[] | null = null, guard = 0;
    do { s = best && n > 2 && r() < 0.8 ? mutate(r, best) : randomShape(r, st); l = draw(trace(s), st, solids); } while (!l && guard++ < 200);
    if (!l) continue;
    const p = play(st, l, skill);
    if (p.win) { keep?.(s, l); return n; }
    if (p.t > bt) { bt = p.t; best = s; }
  }
  return cap;
}
export function attempts(st: Stage, players: number, seed: number, skill: Skill = {}): number {
  let sum = 0;
  for (let i = 0; i < players; i++) sum += Math.log(learner(st, rng(seed * 100 + i), CAP, undefined, skill));
  return Math.exp(sum / players);
}
// 0보다 작은 쪽에서는 천천히 줄여서 떼가 두세 마리로 휑해지지 않게 한다
const params = (d: number) => ({ speed: +(0.72 + (d < 0 ? 0.5 : 0.8) * d).toFixed(3), count: +(0.7 + (d < 0 ? 0.45 : 1) * d).toFixed(3), ink: Math.round((440 - 235 * d) / 5) * 5 });

function tuneOne(no: number): Tuned & { got: number; want: number; d: number } {
  // 협동 들어올리기가 나오는 단계는 하품으로 받아치는 플레이어로 잰다. 힌트는 되도록 손을 안 써도 버티는 선으로 고른다.
  const i = no - 1, want = target(no), skill: Skill = makeStage(i).crew ? { yawn: true } : {};
  let use: Skill = {};
  const cap = Math.min(1, makeStage(i).crew ? 0.5 + 0.025 * no : 0.3 + 0.022 * no); // 앞 단계는 정신없지 않게
  // 세기가 0보다 작으면 물고기는 더 적고 느리고 잉크는 더 넉넉하다(지형이 어려운 단계용)
  let bot = -0.45, top = cap;
  if (LV !== 'normal') { const q = make(i).speed - 0.72, mid = q / (q < 0 ? 0.5 : 0.8); [bot, top] = LV === 'easy' ? [mid - 0.3, mid + 0.05] : [mid - 0.1, Math.min(1.05, mid + 0.3)]; bot = Math.max(-0.45, bot); }
  let lo = bot, hi = top, d = (lo + top) / 2, best = { d, got: 0, e: 9 };
  for (let it = 0; it < 6; it++) {
    const got = attempts(makeStage(i, params(d)), 18, no * 10 + it, skill), e = Math.abs(Math.log(got / want));
    if (e < best.e) best = { d, got, e };
    if (e < (LV === 'normal' ? 0.08 : 0.12)) break;
    if (got < want) lo = d; else hi = d;
    d = (lo + hi) / 2;
  }
  // 세기와 시도 수가 나란하지 않은 단계는 고르게 짚어 보고 가장 가까운 곳을 쓴다
  if (best.e > 0.35) for (let k = 0; k < 6; k++) { const v = bot + (k + 0.5) / 6 * (top - bot), got = attempts(makeStage(i, params(v)), 18, no * 10 + 50 + k, skill), e = Math.abs(Math.log(got / want)); if (e < best.e) best = { d: v, got, e }; }
  const P = params(best.d);
  let st = makeStage(i, { ...P, pearl: { x: -99, y: -99 } });
  const solids = new Sim(st).w.solids, r = rng(no * 31 + SALT * 7001);
  // 게임에 적히는 성긴 점으로 다시 그어도 이기는 선만 힌트로 쓴다
  const thin = (l: Pt[]) => { const o: Pt[] = []; for (let k = 0; k < l.length; k += 3) o.push({ x: Math.round(l[k].x), y: Math.round(l[k].y) }); if ((l.length - 1) % 3) { const e = l[l.length - 1]; o.push({ x: Math.round(e.x), y: Math.round(e.y) }); } return o; };
  // 이기는 선을 모아 손떨림에도 잘 버티는 순서로 세운다
  type Win = { s: Shape; l: Pt[]; len: number; rb: number };
  const search = (use: Skill): { wins: Win[]; h?: Win & { thin: Pt[] } } => {
    const wins: Win[] = [], add = (s: Shape, l: Pt[]) => { wins.push({ s, l, len: length(l), rb: 0 }); };
    for (let k = 0; k < (skill.yawn ? 14 : 40) && wins.length < 10; k++) learner(st, rng(no * 1000 + k + SALT * 50021), CAP, add, use);
    for (let k = 0; k < 110 && wins.length && wins.length < 50; k++) {
      const s = mutate(r, wins[Math.floor(r() * wins.length)].s, 0.8), l = draw(trace(s), st, solids);
      if (l && play(st, l, use).win) add(s, l);
    }
    const robust = (s: Shape) => {
      let ok = 0;
      for (let k = 0; k < 8; k++) { const l = draw(trace({ ...s, cx: s.cx + (r() - 0.5) * 9, cy: s.cy + (r() - 0.5) * 9, rx: s.rx * (0.97 + r() * 0.06), ry: s.ry * (0.97 + r() * 0.06) }), st, solids); if (l && play(st, l, use.yawn ? { yawn: true, late: 0.1 + 0.6 * r() } : use).win) ok++; }
      return ok / 8;
    };
    const cand = wins.slice().sort((a, b) => a.len - b.len).slice(0, use.yawn ? 40 : 24);
    for (const w of cand) w.rb = robust(w.s);
    cand.sort((a, b) => (b.rb - b.len / 1500) - (a.rb - a.len / 1500));
    const h = cand.map((v) => ({ ...v, thin: thin(v.l) }));
    // 하품까지 써야 하는 힌트는 누르는 때가 달라도 가장 잘 버티는 선으로 고른다
    const good = h.filter((v) => { const l = draw(v.thin, st, solids); return l && play(st, l, use).win && (v.l = l); });
    if (use.yawn) { for (const v of good) v.rb = steady(st, v.l); good.sort((a, b) => (b.rb - b.len / 3000) - (a.rb - a.len / 3000)); }
    return { wins, h: good[0] };
  };
  let found = search({});
  if (skill.yawn && (!found.h || found.h.rb < 0.5)) { const alt = search(skill); if (alt.h && alt.h.rb > (found.h?.rb ?? -1)) { found = alt; use = skill; } }
  const { wins, h } = found;
  let pearl = { x: -99, y: -99 }, par = P.ink;
  if (h) {
    par = Math.min(P.ink, Math.ceil((h.len * 1.1 + 6) / 5) * 5);
    // 진주: 힌트 선 위에서 다른 승리 선들이 잘 지나지 않는 곳
    let bs = 9;
    for (let k = Math.floor(h.l.length * 0.12); k < h.l.length * 0.88; k++) {
      const p = h.l[k]; if (p.y < 90 || p.x < 16 || p.x > 384 || p.y > 632) continue;
      const cover = wins.filter((w) => w.l.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 20)).length / wins.length;
      const edge = Math.abs(k / h.l.length - 0.5) * 0.15;
      if (cover + edge < bs) { bs = cover + edge; pearl = { x: Math.round(p.x), y: Math.round(p.y) }; }
    }
  }
  const hint: number[] = [];
  if (h) for (const p of h.thin) hint.push(p.x, p.y);
  let w = 0, c = 0;
  st = makeStage(i, P);
  while (c < 60) { const l = draw(trace(randomShape(r, st)), st, solids); if (!l) continue; c++; if (play(st, l, skill).win) w++; }
  return { ...(use.yawn ? { help: 1 as const } : {}), ...P, par, pearl, hint, rate: Math.round(100 * w / c), got: best.got, want, d: best.d, ...(h ? { rb: h.rb } : { rb: 0 }) } as any;
}

if (process.env.TUNE_WORKER) {
  process.on('message', (no: number) => { process.send!({ no, r: tuneOne(no) }); });
} else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const list = process.argv.slice(2).map(Number).filter(Boolean), todo = list.length ? list : Array.from({ length: STAGE_COUNT }, (_, i) => i + 1);
  const all = JSON.parse(readFileSync(OUT, 'utf8'));
  const save = () => writeFileSync(OUT, '{\n' + Object.keys(all).map(Number).sort((a, b) => a - b).map((k) => `"${k}": ${JSON.stringify(all[k])}`).join(',\n') + '\n}\n');
  let open = 0;
  for (let k = 0; k < Math.min(cpus().length, todo.length); k++) {
    const p = fork(fileURLToPath(import.meta.url), { env: { ...process.env, TUNE_WORKER: '1' } }); open++;
    const next = () => { const n = todo.shift(); if (n) p.send(n); else { p.kill(); if (!--open) { save(); } } };
    p.on('message', (m: any) => {
      const { got, want, d, rb, ...t } = m.r;
      all[m.no] = { ...t, tries: +got.toFixed(1) }; save();
      console.log(String(m.no).padStart(2), makeStage(m.no - 1).name, `목표 ${want.toFixed(1)}번 → ${got.toFixed(1)}번`, `세기 ${d.toFixed(2)}`, `무작위 ${t.rate}%`, `힌트 안정 ${Math.round(rb * 100)}%`, `잉크 ${t.par}/${t.ink}`, t.help ? '힌트에 하품 필요' : '');
      next();
    });
    next();
  }
}
