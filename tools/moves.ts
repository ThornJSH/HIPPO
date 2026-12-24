// 피라니아가 어디서 오는지, 하마를 폭 감싸는 선 하나로 다 풀리는지 재기: node tools/moves.ts [난이도...]
import { makeStage, STAGE_COUNT } from '../src/game/stages.ts';
import { DT, rng, Sim } from '../src/game/sim.ts';
import { length } from '../src/game/stroke.ts';
import type { Level, Pt } from '../src/game/types.ts';
import { draw, trace } from './strokes.ts';
const pc = (a: number, b: number) => Math.round(100 * a / Math.max(1, b)) + '%';
for (const v of (process.argv.slice(2).length ? process.argv.slice(2) : ['easy', 'normal', 'hard']) as Level[]) {
  const at = [0, 0, 0], hits = [0, 0, 0], ring = [0, 0, 0, 0, 0], rn = [0, 0, 0, 0, 0]; let dives = 0, gaps = 0, bites = 0, lost = 0, stageDive = 0;
  const part = (x: number, y: number, s: Sim) => { const a = Math.atan2(y - s.hippo.y, x - s.hippo.x) * 180 / Math.PI; return a < -45 && a > -135 ? 0 : a > 20 && a < 160 ? 2 : 1; };
  for (let i = 0; i < STAGE_COUNT; i++) {
    const st = makeStage(i, {}, v), r = rng(i * 91 + 3), p: Pt[] = []; for (let k = 0; k < st.hint.length; k += 2) p.push({ x: st.hint[k], y: st.hint[k + 1] });
    const l = draw(p, st, new Sim(st).w.solids); if (l) { const s = new Sim(st); s.start(l, length(l)); let n = 0; while (s.phase === 'run') { s.step(); if (s.frame % 6 === 0) for (const f of s.fish) if (f.sleep <= 0 && Math.hypot(f.b.x - s.hippo.x, f.b.y - s.hippo.y) < 130) at[part(f.b.x, f.b.y, s)]++; for (const e of s.events) { if (e.t === 'hit') hits[part(e.x, e.y, s)]++; if (e.t === 'spot') { gaps += e.v === 2 ? 1 : 0; } if (e.t === 'dive') n++; } s.events.length = 0; } dives += n; if (n) stageDive++; if (s.phase === 'lost') lost++; }
    for (let k = 0, g = 0; k < 8 && g < 200; g++) { // 폭 감싸기
      const c = draw(trace({ cx: st.hippo.x, cy: st.hippo.y + r() * 6, rx: 38 + r() * 14, ry: 38 + r() * 14, a0: r() * 6.28, sw: 5.7 + r() * 0.5, p: 1, tail0: 0, tail1: 0, rot: 0 }), st, new Sim(st).w.solids); if (!c) continue; k++; const ch = Math.floor(i / 10); rn[ch]++; const s = new Sim(st); s.start(c, length(c)); while (s.phase === 'run') s.step(); if (s.phase === 'won') ring[ch]++; else if (s.why === 'fish') bites++;
    }
  }
  const T = at.reduce((a, b) => a + b, 0), H = hits.reduce((a, b) => a + b, 0);
  console.log(`${v}: 하마 둘레에 있는 곳 위 ${pc(at[0], T)} 옆 ${pc(at[1], T)} 아래 ${pc(at[2], T)} | 부딪는 곳 위 ${pc(hits[0], H)} 옆 ${pc(hits[1], H)} 아래 ${pc(hits[2], H)} | 달려들기 ${(dives / STAGE_COUNT).toFixed(1)}번(${stageDive}단계, 빈틈 보고 ${gaps}번), 지금 힌트로 짐 ${lost} | 폭 감싼 선의 성공률 ${ring.map((q, k) => pc(q, rn[k])).join(' ')}`);
  void DT;
}
