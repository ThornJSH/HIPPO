// 난이도 재기: node tools/measure.ts [easy|normal|hard|all] [한 단계에 몇 번(24)] [단계번호...]
// 사람처럼 막는 플레이어(덧긋고 하품함)가 동그라미를 칠 때와 힌트를 따라 그을 때 한 번에 깨는 비율을 잰다.
import { fork } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { makeStage, STAGE_COUNT } from '../src/game/stages.ts';
import type { Level } from '../src/game/types.ts';
import { chance, ring, human } from './strokes.ts';
import { rng } from '../src/game/sim.ts';
if (process.env.MEASURE) process.on('message', ([v, i, n]: [Level, number, number]) => {
  const st = makeStage(i, {}, v), r = rng(3); let snaps = 0; if (st.tough) for (let k = 0; k < 8; k++) snaps += human(st, ring(r, st.hippo))?.snaps || 0;
  process.send!([v, i, chance(st, 'ring', n), st.hint.length ? chance(st, 'hint', n) : 0, snaps / 8]);
});
else {
  const vs = (process.argv[2] || 'all') === 'all' ? ['easy', 'normal', 'hard'] as Level[] : [process.argv[2] as Level], n = +(process.argv[3] || 24), only = process.argv.slice(4).map(Number);
  const jobs = vs.flatMap((v) => Array.from({ length: STAGE_COUNT }, (_, i) => [v, i, n] as const)).filter((j) => !only.length || only.includes(j[1] + 1)), got: any[] = []; let open = 0;
  const report = () => {
    for (const v of vs) {
      const g = got.filter((q) => q[0] === v).sort((a, b) => a[1] - b[1]), three = (p: number) => 1 - (1 - p) ** 3, av = (l: any[], f: (q: any) => number) => Math.round(100 * l.reduce((a, q) => a + f(q), 0) / (l.length || 1));
      console.log(`\n[${v}] 한 번에 동그라미 ${av(g, (q) => q[2])}% 힌트 ${av(g, (q) => q[3])}%, 세 번 안에 동그라미 ${av(g, (q) => three(q[2]))}% 힌트 ${av(g, (q) => three(q[3]))}%`);
      for (let c = 0; c < 5; c++) { const l = g.filter((q) => Math.floor(q[1] / 10) === c); if (l.length) console.log(` ${c + 1}장 동그라미 ${av(l, (q) => q[2])}%(세 번 ${av(l, (q) => three(q[2]))}%) 힌트 ${av(l, (q) => q[3])}% 끊어짐 ${(l.reduce((a, q) => a + q[4], 0) / l.length).toFixed(1)} | ` + l.map((q) => `${q[1] + 1}:${Math.round(q[2] * 100)}/${Math.round(q[3] * 100)}`).join(' ')); }
    }
  };
  for (let k = 0; k < Math.min(cpus().length, jobs.length); k++) { const p = fork(fileURLToPath(import.meta.url), { env: { ...process.env, MEASURE: '1' } }); open++; const next = () => { const j = jobs.shift(); if (j) p.send(j); else { p.kill(); if (!--open) report(); } }; p.on('message', (m) => { got.push(m); next(); }); next(); }
}
