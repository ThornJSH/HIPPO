// 자동 점검: npm test
//  - 50단계 모두 힌트 선(별 셋)으로 깨지는지, 승패가 뒤집히지 않는지, 덧그리기와 하품이 되는지, 뒤로 갈수록 어려운지
import { makeStage, STAGE_COUNT } from '../src/game/stages.ts';
import { DT, Sim } from '../src/game/sim.ts';
import { length } from '../src/game/stroke.ts';
import type { Pt } from '../src/game/types.ts';
import { draw, play } from './strokes.ts';

let bad = 0;
const ok = (c: boolean, m: string) => { if (!c) { bad++; console.log('  ✗', m); } };
const pts = (h: number[]) => { const p: Pt[] = []; for (let i = 0; i < h.length; i += 2) p.push({ x: h[i], y: h[i + 1] }); return p; };

const tries: number[] = []; let helped = 0;
for (let i = 0; i < STAGE_COUNT; i++) {
  const st = makeStage(i); let sim = new Sim(st); const l = draw(pts(st.hint), st, sim.w.solids), tag = `${st.no}단계 ${st.name}`;
  tries.push(st.tries);
  ok(sim.phase === 'ready', tag);
  if (!l) { ok(false, `${tag}: 힌트 선을 그을 수 없음`); continue; }
  const len = length(l), r = play(st, l, st.help ? { yawn: true } : {}); sim = r.sim; helped += st.help ? 1 : 0;
  ok(sim.phase === 'won', `${tag}: 힌트로 못 깸 (${sim.why} ${sim.t.toFixed(1)}초)`);
  ok(len <= st.par + 0.5, `${tag}: 힌트가 잉크 별 기준을 넘음 ${len.toFixed(0)}/${st.par}`);
  ok(l.some((p) => Math.hypot(p.x - st.pearl.x, p.y - st.pearl.y) < 17), `${tag}: 힌트가 진주를 못 지남`);
  const was = sim.phase; for (let k = 0; k < 180; k++) { sim.coast(); sim.step(); } ok(sim.phase === was, `${tag}: 끝난 뒤 승패가 바뀜`);
}
const avg = (c: number) => Math.exp(tries.slice(c * 10, c * 10 + 10).reduce((a, b) => a + Math.log(b), 0) / 10);
const ch = [0, 1, 2, 3, 4].map(avg);
console.log(`힌트 선에 하품까지 필요한 단계: ${helped}개`);
console.log('장별 평균 시도 수:', ch.map((v) => v.toFixed(1)).join(' → '));
for (let c = 1; c < 5; c++) ok(ch[c] > ch[c - 1], `${c + 1}장이 ${c}장보다 쉬움`);

{ // 덧그리기: 닿으면 한 몸, 떨어져 있으면 따로
  const st = makeStage(3), sim = new Sim(st), l = draw(pts(st.hint), st, sim.w.solids)!; sim.start(l.slice(0, 20), 95); for (let k = 0; k < 6; k++) sim.step();
  const e = sim.lines[0].wp, a = { x: e[e.length - 2], y: e[e.length - 1] }, m0 = sim.lines[0].mass;
  sim.graft([a, { x: a.x + 6, y: a.y - 5 }, { x: a.x + 12, y: a.y - 10 }, { x: a.x + 18, y: a.y - 14 }], 24); ok(sim.lines.length === 1 && sim.lines[0].mass > m0, '덧그은 선이 붙지 않음');
  sim.graft([{ x: 30, y: 300 }, { x: 40, y: 300 }, { x: 50, y: 300 }], 20); ok(sim.lines.length === 2, '떨어진 선이 따로 서지 않음');
}
{ // 하품: 가까운 녀석이 잠들고 멀리 있는 녀석에게도 옮는다
  const st = makeStage(2), sim = new Sim(st), l = draw(pts(st.hint), st, sim.w.solids)!; sim.start(l, length(l)); let near = 0, far = 0, used = 0;
  while (sim.phase === 'run') { sim.step(); if (sim.gauge >= 1 && !used) { used = sim.t; sim.yawn(); near = sim.fish.filter((f) => f.sleep > 0).length; } if (used && sim.t < used + 1.5) far = Math.max(far, sim.fish.filter((f) => f.sleep > 0 && f.gen > 0).length); }
  console.log(`하품: ${used.toFixed(1)}초에 한 번, 바로 ${near}마리 + 옮아서 ${far}마리`); ok(near > 0, '하품이 듣지 않음');
}
{ // 협동 들어올리기: 그냥 두면 눈에 띄게 들리고, 하품이나 덧긋기로 떼어 내면 들지 못한다. 10단계까지는 나오지 않는다
  for (let i = 0; i < 10; i++) ok(!makeStage(i).crew, `${i + 1}단계에 협동이 나옴`);
  const dome: Pt[] = []; for (let k = 0; k <= 24; k++) { const a = Math.PI * (1 + k / 24); dome.push({ x: 200 + Math.cos(a) * 78, y: 633 + Math.sin(a) * 76 }); }
  const go = (how: '' | 'yawn' | 'graft') => {
    const st = makeStage(10), s = new Sim(st), l = draw(dome, st, s.w.solids)!; s.start(l, length(l)); let y0 = 0, up = 0, i = -1, did = false;
    while (s.phase === 'run' && !(up > 0 && !s.squad)) {
      s.step(); const q = s.squad;
      if (q && !did && q.phase === 'gather' && q.t > 0.7) { did = true; if (how === 'yawn') { s.gauge = 1; s.yawn(); } if (how === 'graft') { const c = q.hooks.map((h) => ({ x: h.f.b.x, y: h.f.b.y })); s.graft(c, length(c)); } if (how) { for (let k = 0; k < 60; k++) s.step(); return s.events.some((e) => e.t === 'heave') ? 99 : 0; } }
      if (q && q.phase === 'heave') { if (i < 0) { i = q.hooks[0].i; y0 = q.line.wp[i * 2 + 1]; } up = Math.max(up, y0 - q.line.wp[i * 2 + 1], 0.1); }
    }
    return up;
  };
  const a = go(''), b = go('yawn'), c = go('graft'); console.log(`협동: 그냥 두면 ${a.toFixed(0)}칸 들림, 하품 ${b ? '못 막음' : '막음'}, 덧긋기 ${c ? '못 막음' : '막음'}`);
  ok(a > 30, '협동으로 선이 들리지 않음'); ok(!b, '하품으로 못 막음'); ok(!c, '덧긋기로 못 막음');
}
{ // 같은 선이면 같은 결과
  const run = () => { const st = makeStage(24), s = new Sim(st), l = draw(pts(st.hint), st, s.w.solids)!; s.start(l, length(l)); for (let k = 0; k < 5 / DT; k++) s.step(); return s.lines[0].x + s.lines[0].a + s.hippo.x; }; ok(run() === run(), '같은 입력인데 결과가 다름');
}
console.log(bad ? `문제 ${bad}건` : '모두 통과'); process.exit(bad ? 1 : 0);
