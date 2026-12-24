// 자동 점검: npm test
//  - 50단계 모두 힌트 선(별 셋)으로 깨지는지, 승패가 뒤집히지 않는지, 덧그리기와 하품이 되는지, 뒤로 갈수록 어려운지
import { LEVELS, makeStage, STAGE_COUNT } from '../src/game/stages.ts';
import { DT, Sim } from '../src/game/sim.ts';
import { length } from '../src/game/stroke.ts';
import type { Level, Pt } from '../src/game/types.ts';
import { draw, LATES, play, steady } from './strokes.ts';
import { GemRoom, progress, roomOpen, StarRoom, tidy, worth } from '../src/game/bonus.ts';

import { App } from '../src/ui/app.ts';
import { best, fresh } from '../src/save.ts';
import type { Save } from '../src/save.ts';

let bad = 0;
const ok = (c: boolean, m: string) => { if (!c) { bad++; console.log('  ✗', m); } };
const pts = (h: number[]) => { const p: Pt[] = []; for (let i = 0; i < h.length; i += 2) p.push({ x: h[i], y: h[i + 1] }); return p; };

const mean = (v: number[]) => Math.exp(v.reduce((a, b) => a + Math.log(b), 0) / v.length), table = {} as Record<Level, number[]>;
for (const v of Object.keys(LEVELS) as Level[]) {
  const tries: number[] = [], firm: number[] = []; let helped = 0; const name = LEVELS[v].name;
  for (let i = 0; i < STAGE_COUNT; i++) {
    const st = makeStage(i, {}, v); let sim = new Sim(st); const l = draw(pts(st.hint), st, sim.w.solids), tag = `${name} ${st.no}단계 ${st.name}`;
    tries.push(st.tries);
    if (!l) { ok(false, `${tag}: 힌트 선을 그을 수 없음`); continue; }
    const len = length(l), r = play(st, l, st.help ? { yawn: true } : {}); sim = r.sim; if (st.help) { helped++; const q = steady(st, l); firm.push(q); ok(q >= 0.6, `${tag}: 하품 때가 달라지면 힌트로 잘 못 깸 ${q * 10}/10`); }
    ok(sim.phase === 'won', `${tag}: 힌트로 못 깸 (${sim.why} ${sim.t.toFixed(1)}초)`);
    ok(len <= st.par + 0.5, `${tag}: 힌트가 잉크 별 기준을 넘음 ${len.toFixed(0)}/${st.par}`);
    ok(l.some((p) => Math.hypot(p.x - st.pearl.x, p.y - st.pearl.y) < 17), `${tag}: 힌트가 진주를 못 지남`);
    const was = sim.phase; for (let k = 0; k < 180; k++) { sim.coast(); sim.step(); } ok(sim.phase === was, `${tag}: 끝난 뒤 승패가 바뀜`);
  }
  table[v] = tries; const ch = [0, 1, 2, 3, 4].map((c) => mean(tries.slice(c * 10, c * 10 + 10)));
  console.log(`${name}: 장별 평균 시도 수 ${ch.map((q) => q.toFixed(1)).join(' → ')}, 힌트에 하품까지 필요한 단계 ${helped}개${firm.length ? `(누르는 때를 바꿔도 깨는 비율 ${Math.round(100 * firm.reduce((a, b) => a + b, 0) / firm.length)}%)` : ''}`);
  for (let c = 1; c < 5; c++) ok(ch[c] > ch[c - 1], `${name}: ${c + 1}장이 ${c}장보다 쉬움`);
}
for (let c = 0; c < 5; c++) { const [e, n, h] = (['easy', 'normal', 'hard'] as Level[]).map((v) => mean(table[v].slice(c * 10, c * 10 + 10))); ok(e <= n && n <= h, `${c + 1}장: 난이도 순서가 뒤집힘 ${e.toFixed(1)}/${n.toFixed(1)}/${h.toFixed(1)}`); }

{ // 틈새꾼: 난이도마다 정한 수만큼 나오고, 돌아가 노려보다가 달려들고, 어려울수록 옆과 아래에서 더 온다
  const side = {} as Record<Level, number>;
  for (const v of Object.keys(LEVELS) as Level[]) {
    let low = 0, all = 0, dives = 0, seen = 0, stages = 0, spots = 0;
    for (let i = 0; i < STAGE_COUNT; i++) { const st = makeStage(i, {}, v), s = new Sim(st), l = draw(pts(st.hint), st, s.w.solids); if (!l) continue; s.start(l, length(l)); let d = 0; while (s.phase === 'run') { s.step(); for (const f of s.fish) if (s.frame % 6 === 0 && f.sleep <= 0 && Math.hypot(f.b.x - s.hippo.x, f.b.y - s.hippo.y) < 130) { all++; const a = Math.atan2(f.b.y - s.hippo.y, f.b.x - s.hippo.x); if (a > -Math.PI / 4 || a < -Math.PI * 3 / 4) low++; } d += s.events.filter((e) => e.t === 'dive').length; spots += s.events.filter((e) => e.t === 'spot').length; s.events.length = 0; } if (s.t > st.time * 0.8) { const n = s.fish.filter((f) => f.scout).length; ok(n <= st.scouts, '틈새꾼이 너무 많음'); if (st.scouts) { stages++; seen += d ? 1 : 0; } } dives += d; }
    side[v] = low / all; console.log(`${LEVELS[v].name}: 하마 둘레의 피라니아 가운데 옆과 아래 ${Math.round(100 * side[v])}%, 달려들기 단계마다 ${(dives / STAGE_COUNT).toFixed(1)}번, 틈새꾼이 실제로 달려든 단계 ${seen}/${stages}`); ok(seen / stages > 0.8, `${v}: 틈새꾼이 할 일을 못 하는 단계가 많음`); ok(spots >= dives, '노려보지 않고 달려듦');
  }
  ok(side.easy < side.normal && side.normal < side.hard, '어려울수록 옆과 아래에서 더 오지 않음');
}

{ // 덧그리기: 닿으면 한 몸, 떨어져 있으면 따로
  const st = makeStage(3), sim = new Sim(st), l = draw(pts(st.hint), st, sim.w.solids)!; sim.start(l.slice(0, 20), 95); for (let k = 0; k < 6; k++) sim.step();
  const e = sim.lines[0].wp, a = { x: e[e.length - 2], y: e[e.length - 1] }, m0 = sim.lines[0].mass;
  sim.graft([a, { x: a.x + 6, y: a.y - 5 }, { x: a.x + 12, y: a.y - 10 }, { x: a.x + 18, y: a.y - 14 }], 24); ok(sim.lines.length === 1 && sim.lines[0].mass > m0, '덧그은 선이 붙지 않음');
  sim.graft([{ x: 30, y: 300 }, { x: 40, y: 300 }, { x: 50, y: 300 }], 20); ok(sim.lines.length === 2, '떨어진 선이 따로 서지 않음');
}
{ // 하품: 코앞의 녀석은 반드시, 나머지는 가까울수록 잘 잠들고, 친구에게 옮고, 버티는 녀석이 있고, 저마다 다른 때에 모두 깨어난다
  let out = 0, slept = 0, caught = 0, held = 0, n = 0, missed = 0; const wakes: number[] = [];
  for (const no of [2, 5, 11, 15, 20]) for (let d = 0; d < 6; d++) {
    const st = makeStage(no), sim = new Sim(st), l = draw(pts(st.hint), st, sim.w.solids)!; sim.start(l, length(l)); let at = 0;
    while (sim.phase === 'run' && !at) { sim.step(); if (sim.gauge >= 1 && sim.danger < 40) { for (let k = 0; k < d * 7; k++) sim.step(); if (sim.phase !== 'run') break; const near = sim.fish.filter((f) => Math.hypot(f.b.x - sim.hippo.x, f.b.y - sim.hippo.y) - f.b.r - sim.hippo.r < 5 && f.kind !== 'big'); sim.events.length = 0; sim.yawn(); at = sim.t; missed += near.filter((f) => f.sleep <= 0).length; } }
    if (!at) continue; n++; const all = sim.fish.length, set = new Set(sim.fish.filter((f) => f.sleep > 0));
    while (sim.phase === 'run' && sim.t < at + 4) { sim.step(); for (const f of sim.fish) if (f.sleep > 0) set.add(f); if (sim.t < at + 1.2) caught += sim.events.filter((e) => e.t === 'doze' && e.v > 0).length; for (const e of sim.events) if (e.t === 'wake') wakes.push(sim.t - at); held += sim.events.filter((e) => e.t === 'resist').length; sim.events.length = 0; }
    out += all; slept += set.size; if (sim.phase === 'run') ok(!sim.fish.some((f) => f.sleep > 0 && sim.t > at + 4), '4초가 지나도 자는 녀석이 있음');
  }
  wakes.sort((a, b) => a - b); const q = (k: number) => wakes[Math.floor((wakes.length - 1) * k)];
  console.log(`하품 ${n}번: 잠든 비율 ${Math.round(100 * slept / out)}%, 옮아서 ${(caught / n).toFixed(1)}마리, 버틴 횟수 ${(held / n).toFixed(1)}번, 깨는 때 ${q(0.05).toFixed(1)}~${q(0.95).toFixed(1)}초(가운데 ${q(0.5).toFixed(1)}초)`);
  ok(slept / out > 0.4 && slept / out < 0.85, '잠드는 비율이 너무 높거나 낮음'); ok(caught > 0, '하품이 옮지 않음'); ok(held > 0, '버티는 녀석이 없음'); ok(!missed, '코앞의 녀석이 잠들지 않음'); ok(q(0.95) - q(0.05) > 0.8, '모두 한꺼번에 깨어남');
}
{ // 협동 들어올리기: 그냥 두면 눈에 띄게 들리고, 하품이나 덧긋기로 떼어 내면 들지 못한다. 10단계까지는 나오지 않는다
  for (let i = 0; i < 10; i++) ok(!makeStage(i).crew, `${i + 1}단계에 협동이 나옴`);
  const dome: Pt[] = []; for (let k = 0; k <= 24; k++) { const a = Math.PI * (1 + k / 24); dome.push({ x: 200 + Math.cos(a) * 78, y: 633 + Math.sin(a) * 76 }); }
  const go = (how: '' | 'yawn' | 'graft', late = 0.7) => {
    const st = makeStage(10), s = new Sim(st), l = draw(dome, st, s.w.solids)!; s.start(l, length(l)); let y0 = 0, up = 0, i = -1, did = false;
    while (s.phase === 'run' && !(up > 0 && !s.squad)) {
      s.step(); const q = s.squad;
      if (q && !did && q.phase === 'gather' && q.t > late) { did = true; if (how === 'yawn') { s.gauge = 1; s.yawn(); } if (how === 'graft') { const c = q.hooks.map((h) => ({ x: h.f.b.x, y: h.f.b.y })); s.graft(c, length(c)); } if (how) { for (let k = 0; k < 60; k++) s.step(); return s.events.some((e) => e.t === 'heave') ? 99 : 0; } }
      if (q && q.phase === 'heave') { if (i < 0) { i = q.hooks[0].i; y0 = q.line.wp[i * 2 + 1]; } up = Math.max(up, y0 - q.line.wp[i * 2 + 1], 0.1); }
    }
    return up;
  };
  const a = go(''), b = LATES.filter((v) => !go('yawn', v)).length / LATES.length, c = go('graft'); console.log(`협동: 그냥 두면 ${a.toFixed(0)}칸 들림, 하품은 열에 ${(b * 10).toFixed(0)}번 막음, 덧긋기 ${c ? '못 막음' : '막음'}`);
  ok(a > 30, '협동으로 선이 들리지 않음'); ok(b >= 0.6, '하품으로 잘 막지 못함'); ok(!c, '덧긋기로 못 막음');
}
{ // 같은 선이면 같은 결과
  const run = () => { const st = makeStage(24), s = new Sim(st), l = draw(pts(st.hint), st, s.w.solids)!; s.start(l, length(l)); for (let k = 0; k < 7 / DT; k++) { s.step(); if (s.gauge >= 1) s.yawn(); } return s.lines[0].x + s.lines[0].a + s.hippo.x + s.fish.reduce((a, f) => a + f.b.x + f.sleep, 0); }; ok(run() === run(), '같은 입력인데 결과가 다름');
}
{ // 숨은 방: 여는 조건, 값 매기기, 끝까지 진행, 하품
  const S = (n: number, b: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, b]));
  ok(!roomOpen(1, S(29, 7)) && roomOpen(1, S(30, 1)), '방 1이 30단계에서 열리지 않음'); ok(!roomOpen(2, S(50, 3)) && !roomOpen(2, S(19, 7)) && roomOpen(2, S(20, 7)), '방 2가 별 셋 20단계에서 열리지 않음'); ok(progress(2, { ...S(5, 7), 6: 5 }) === 5, '별 셋 세기가 틀림');
  ok(worth([1, 1, 1], false) === 6 && worth([1, 1, 1], true) === 12 && worth([1, 1, 1, 1, 1, 1], false) > 2 * worth([1, 1, 1], false), '많이 꿰어도 값이 커지지 않음');
  const a = new GemRoom(3), pts0 = a.score; a.step(); const row = a.gems.slice(0, 5); a.pen(row[0], true); for (const g of row.slice(1)) a.pen(g, false); const got = a.release(); ok(got.n >= 5 && a.score > pts0, '선으로 꿰어지지 않음');
  while (a.t < 9) a.step(); a.gauge = 1; let slept = 0, big = 0; while (!a.done) { a.step(); if (a.gauge >= 1 && a.fish.some((f) => f.sleep <= 0 && Math.abs(f.b.x - 200) < 60)) { a.yawn(); } slept = Math.max(slept, a.fish.filter((f) => f.sleep > 0).length); big = Math.max(big, a.gems.filter((g) => g.big).length); }
  ok(slept >= 4 && big >= 4, `하품해도 보물이 나오지 않음 ${slept}/${big}`); ok(a.done && a.t < 33, '방 1이 끝나지 않음');
  const run = (help: boolean) => { const r = new StarRoom(3); let next = 0.8; while (!r.done) { r.step(); r.events.length = 0; if (help && r.gauge >= 1) r.yawn(); if (help && r.t > next && r.ink > 230) { next = r.t + 2.2; const h = r.hippo.x, d = r.cloud < h ? 1 : -1, x0 = Math.max(12, Math.min(388, r.cloud - d * 55)), x1 = h - d * 12; const l = tidy(Array.from({ length: 21 }, (_, i) => ({ x: x0 + (x1 - x0) * i / 20, y: 430 + 5.5 * i })), r.ink); r.pen(l[0], true); r.pen(l[1], false, length(l)); r.place(l); } } return r.score; };
  const idle = run(false), help = run(true); console.log(`숨은 방: 꿰기 ${got.n}개 ${got.pts}점, 잠든 피라니아 ${slept}마리, 별 받기 그냥 두면 ${idle}, 미끄럼틀 놓으면 ${help}`); ok(help > idle * 1.4, '미끄럼틀이 별을 모으지 못함');
}
{ // 화면 흐름: 예전 기록으로 켜도 별이 그대로이고, 30단계를 깨고 "다음 단계"를 누르면 방에 들렀다가 31단계로 간다. 공개판에는 시험용 단추가 없다
  const grad = { addColorStop() {} }, ctx: any = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 40 }) : String(k).startsWith('create') ? () => grad : () => {}), set: () => true });
  const boot = (save: Partial<Save>, test = false) => { const a = new App(ctx, { hippo: null as any, background: null as any }, { ...fresh(), ...save }, { sound: { play() {}, on: true, music: true, unlock() {}, theme() {}, feel() {} }, buzz() {}, make: () => ({ getContext: () => ctx }) as any, test }); a.resize(400, 800, 1); return a; };
  const go = (a: App, sec: number) => { for (let i = 0; i < sec * 60; i++) { a.tick(1 / 60); if (i % 10 === 0) a.draw(); } a.draw(); };
  const press = (a: App, id: string) => { a.draw(); const b = (a as any).btns.find((q: any) => q.id === id); if (!b) return false; const x = (b.x + b.w / 2 + a.ox) * a.s, y = (b.y + b.h / 2) * a.s; a.pointer('down', x, y); a.tick(0.05); a.pointer('up', x, y); return true; };
  const stars: Record<string, number> = {}; for (let i = 1; i <= 29; i++) stars[i] = 1;
  const old = { stars, sound: true, last: 30, seen: {}, open: false } as any, a = boot(old); // 새 칸이 없는 예전 기록
  a.play(30); go(a, 2.2); const h = pts(a.st.hint).map((p) => [(p.x + a.ox) * a.s, (p.y + a.oy) * a.s] as const);
  a.pointer('down', ...h[0]); for (const p of h.slice(1)) a.pointer('move', ...p); a.pointer('up', ...h[h.length - 1]);
  for (let i = 0; i < 1200 && a.sim.phase === 'run'; i++) { a.tick(1 / 60); if (a.sim.gauge >= 1) a.key(' '); } go(a, 2.5);
  if (a.sim.phase !== 'won') { a.save.stars[30] = 1; (a as any).next(); } else ok(press(a, 'next'), '다음 단계 단추가 없음');
  ok(a.screen === 'bonus' && a.bonus?.id === 1, `30단계 뒤에 방이 열리지 않음(${a.sim.phase}, ${a.screen})`);
  go(a, 38); ok(a.save.rooms[1] !== undefined && !!a.scene.wear?.pin && !a.scene.wear?.crown, '방 1의 기록과 장식이 남지 않음'); ok(press(a, 'go on') && a.screen === 'play' && a.no === 31, '방에서 31단계로 돌아오지 않음');
  ok(Object.keys(a.save.stars).length === 30 && a.save.stars[7] === 1, '예전 별 기록이 바뀜'); ok(a.save.music === true, '예전 기록에서 음악이 꺼져 있음');
  a.chapter = 2; a.screen = 'map'; ok(press(a, 'clam') && (a.screen as string) === 'bonus', '조개로 다시 들어가지 못함'); press(a, 'leave'); ok(a.screen === 'map' && a.chapter === 2, '방에서 나오지 못함');
  a.screen = 'title'; press(a, 'star'); ok((a.screen as string) === 'title', '별 방이 미리 열림'); for (let i = 1; i <= 20; i++) a.save.stars[i] = 7; ok(press(a, 'star') && a.bonus?.id === 2 && (a.screen as string) === 'bonus', '첫 화면의 별로 들어가지 못함'); go(a, 42); press(a, 'go on'); ok((a.screen as string) === 'title' && !!a.scene.wear?.crown, '별 방에서 첫 화면으로 돌아오지 못함');
  const b = boot({ stars: { ...a.save.stars, 30: 1 }, last: 31 }); press(b, 'go'); ok(b.screen === 'bonus', '이미 조건을 채운 사람에게 방이 열리지 않음');
  { const l = boot({}, true); ok(press(l, 'listen') && press(l, 'th3') && press(l, 'st3') && press(l, 'fxyawn') && l.listen?.id === 'ruin', '소리 들어 보기가 안 열림'); l.key('Escape'); ok(l.screen === 'title', '소리 들어 보기에서 나오지 못함'); }
  { // 난이도: 처음은 보통이고 예전 별은 보통에 남는다. 별은 난이도마다 따로, 단계 열기와 숨은 방은 합쳐서 센다
    const l = boot({ stars: { 1: 7, 2: 3 }, last: 3 }); ok(l.save.level === 'normal' && l.total === 5 && l.unlocked === 3, '예전 별이 보통에 남지 않음');
    ok(press(l, 'lvhard') && l.total === 0 && l.unlocked === 3 && l.save.stars[1] === 7, '어려움으로 바꾸면 별이 섞이거나 단계가 잠김'); l.play(1); ok(l.st.level === 'hard' && l.st.scouts === 1, '고른 난이도로 시작하지 않음');
    l.stars[1] = 1; l.screen = 'map'; ok(press(l, 'level') && (l.save.level as string) === 'easy' && (l.total as number) === 0 && press(l, 'level') && (l.total as number) === 5, '지도에서 난이도가 바뀌지 않음'); ok(best(l.save)[1] === 7 && l.save.more.hard[1] === 1, '합친 기록이 틀림');
    const m = fresh(); for (let i = 1; i <= 30; i++) (i % 2 ? m.stars : m.more.easy)[i] = i <= 20 ? 7 : 1; ok(roomOpen(1, best(m)) && roomOpen(2, best(m)), '숨은 방이 난이도를 합쳐 세지 않음');
  }
  const pub = boot({}), dev = boot({}, true); ok(!press(pub, 'test1') && !press(pub, 'test2') && !press(pub, 'listen'), '공개판에 시험용 단추가 보임'); ok(press(dev, 'test2') && dev.bonus?.id === 2 && !dev.save.seen.room2, '시험용 단추로 들어가지 못함');
}
console.log(bad ? `문제 ${bad}건` : '모두 통과'); process.exit(bad ? 1 : 0);
