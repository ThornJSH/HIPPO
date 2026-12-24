// 하품이 얼마나 센지 재기: node tools/yawn.ts [선 수]
// 단계마다 아무렇게나 그은 선 여러 개로, 하품을 안 쓸 때와 찰 때마다 쓸 때를 견준다.
import { makeStage, STAGE_COUNT } from '../src/game/stages.ts';
import { DT, rng, Sim } from '../src/game/sim.ts';
import { length } from '../src/game/stroke.ts';
import { draw, randomShape, trace } from './strokes.ts';

const N = +(process.argv[2] || 24), win = { no: [0, 0, 0, 0, 0], yes: [0, 0, 0, 0, 0] }, tot = [0, 0, 0, 0, 0];
let first = 0, spread = 0, alive = 0, yawns = 0, asleepT = 0, runT = 0, block = 0, squads = 0; const curve = new Array(12).fill(0), cn = new Array(12).fill(0); let gaps = 0, gapN = 0;
for (let i = 2; i < STAGE_COUNT; i++) {
  const r = rng(i * 77 + 5), ch = Math.floor(i / 10); let c = 0, guard = 0;
  while (c < N && guard++ < 4000) {
    const st = makeStage(i), l = draw(trace(randomShape(r, st)), st, new Sim(st).w.solids); if (!l) continue; c++; tot[ch]++;
    const a = new Sim(st); a.start(l, length(l)); while (a.phase === 'run') a.step(); if (a.phase === 'won') win.no[ch]++;
    const s = new Sim(st); s.start(l, length(l)); let since = -1, late = 0, sq: any = null, hit = false;
    while (s.phase === 'run') {
      s.step(); if (s.squad && s.squad !== sq) { sq = s.squad; hit = false; }
      if (s.gauge >= 1) { late += DT; if (late > 0.45 && (s.danger < 60 || s.squad)) { // 사람이 보고 누르는 데 걸리는 시간
        late = 0; s.yawn(); yawns++; if (since >= 0) { gaps += since; gapN++; } since = 0; alive += s.fish.length; first += s.fish.filter((f) => f.sleep > 0 && f.gen === 0).length; if (s.squad && !hit) { hit = true; squads++; for (let k = 0; k < 30 && s.phase === 'run'; k++) s.step(); if (!s.squad || s.squad !== sq) block++; } } }
      if (since >= 0) { const z = s.fish.filter((f) => f.sleep > 0).length; asleepT += z / s.fish.length; runT++; const k = Math.floor(since / 0.5); if (k < 12) { curve[k] += z / s.fish.length; cn[k]++; } if (Math.abs(since - 1.2) < DT / 2) spread += s.fish.filter((f) => f.sleep > 0 && f.gen > 0).length; since += DT; }
    }
    if (s.phase === 'won') win.yes[ch]++;
  }
}
const pc = (a: number, b: number) => Math.round(100 * a / b) + '%';
console.log('장별 성공률  하품 없이', win.no.map((v, k) => pc(v, tot[k])).join(' '), '| 하품 쓰면', win.yes.map((v, k) => pc(v, tot[k])).join(' '));
console.log(`하품 한 번: 나와 있는 ${(alive / yawns).toFixed(1)}마리 가운데 바로 ${(first / yawns).toFixed(1)}마리, 옮아서 ${(spread / yawns).toFixed(1)}마리`);
console.log(`하품을 쓰기 시작한 뒤 자고 있는 비율 평균 ${pc(asleepT, runT)}, 모인 조를 깨뜨린 비율 ${pc(block, squads)} (${squads}번)`);
console.log('하품 뒤 0.5초마다 자고 있는 비율:', curve.map((v, k) => pc(v, cn[k] || 1)).join(' '), `| 다음 하품까지 평균 ${(gaps / gapN).toFixed(1)}초, 단계마다 ${(yawns / tot.reduce((a, b) => a + b)).toFixed(1)}번`);
