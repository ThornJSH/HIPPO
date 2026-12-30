// 자동 점검: npm test
//  - 50단계 모두 힌트 선(별 셋)으로 깨지는지, 승패가 뒤집히지 않는지, 덧그리기와 하품이 되는지, 뒤로 갈수록 어려운지
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { LAYOUTS, LEVELS, makeStage, STAGE_COUNT } from '../src/game/stages.ts';
import { DT, Sim } from '../src/game/sim.ts';
import { advise, follow } from '../src/game/coach.ts';
import { GIFTS, LIMIT, PARTIES, Party } from '../src/game/party.ts';
import type { PartyId } from '../src/game/party.ts';
import { length, MIN_LEN } from '../src/game/stroke.ts';
import type { Level, Pt, Stage } from '../src/game/types.ts';
import { chance, draw, human, LATES, play, pts } from './strokes.ts';
import { GemRoom, progress, roomOpen, StarRoom, tidy, worth } from '../src/game/bonus.ts';

import { App } from '../src/ui/app.ts';
import { best, feats, fresh, migrate } from '../src/save.ts';
import type { Save } from '../src/save.ts';

// 네 조각(난이도 셋과 나머지)을 한꺼번에 돌린다. 한 조각만: PART=hard node tools/check.ts
const PART = process.env.PART || '';
if (!PART) {
  const code = await Promise.all(['easy', 'normal', 'hard', 'rest'].map((k) => new Promise<number>((done) => { const p = fork(fileURLToPath(import.meta.url), { env: { ...process.env, PART: k }, silent: true }); let out = ''; p.stdout!.on('data', (d) => { out += d; }); p.stderr!.on('data', (d) => { if (!/Warning|trace-warnings/.test(String(d))) out += d; }); p.on('close', (c) => { console.log(out.trimEnd()); done(c || 0); }); })));
  console.log(code.some(Boolean) ? '문제가 있음' : '모두 통과'); process.exit(code.some(Boolean) ? 1 : 0);
}
let bad = 0;
/** 힌트를 손가락으로 따라 그은 선 */
const hinted = (st: Stage, sim = new Sim(st)) => follow(pts(st.hint), st, sim.w.solids, st.ink, MIN_LEN);
const ok = (c: boolean, m: string) => { if (!c) { bad++; console.log('  ✗', m); } };
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length, table = {} as Record<Level, number[]>;
ok(STAGE_COUNT === 50 && new Set(LAYOUTS.map((l) => l.id)).size === 50, '단계가 50개가 아니거나 번호표가 겹침');
for (const v of Object.keys(LEVELS) as Level[]) table[v] = Array.from({ length: STAGE_COUNT }, (_, i) => makeStage(i, {}, v).rate);
for (const v of (Object.keys(LEVELS) as Level[]).filter((q) => q === PART)) {
  const name = LEVELS[v].name; let helped = 0; const firm: number[] = [];
  for (let i = 0; i < STAGE_COUNT; i++) {
    const st = makeStage(i, {}, v), l = hinted(st), tag = `${name} ${st.no}단계 ${st.name}`; firm.push(st.firm); if (st.help) helped++;
    if (!l) { ok(false, `${tag}: 힌트 선을 그을 수 없음`); continue; }
    ok(length(l) <= st.par + 0.5, `${tag}: 힌트가 잉크 별 기준을 넘음 ${length(l).toFixed(0)}/${st.par}`);
    ok(l.some((p) => Math.hypot(p.x - st.pearl.x, p.y - st.pearl.y) < 17), `${tag}: 힌트가 진주를 못 지남`);
    // 힌트대로 긋고, 알려 주는 곳에 덧긋고, 하품하면 깨진다. 별 셋을 다 받을 수 있다
    const s = human(st, pts(st.hint)), t = s?.phase === 'won' ? s : human(st, l, false), q = chance(st, 'hint', 10); ok(t?.phase === 'won', `${tag}: 힌트로 못 깸`); ok(q >= 0.3 && st.firm >= 40, `${tag}: 손이 떨리면 힌트로 잘 못 깸 ${q}/${st.firm}%`);
    if (!t) continue; const was = t.phase; for (let k = 0; k < 120; k++) { t.coast(); t.step(); } ok(t.phase === was, `${tag}: 끝난 뒤 승패가 바뀜`);
  }
  const ch = [0, 1, 2, 3, 4].map((c) => mean(table[v].slice(c * 10, c * 10 + 10)));
  console.log(`${name}: 동그라미로 한 번에 깨는 비율 ${ch.map((q) => q.toFixed(0) + '%').join(' → ')}, 힌트 ${mean(firm).toFixed(0)}%, 힌트에 하품까지 필요한 단계 ${helped}개`);
  ok(ch[0] > ch[3] && ch[0] > ch[4], `${name}: 뒤쪽 장이 1장보다 쉬움`); ok(mean(firm) > mean(table[v]) + 10, `${name}: 힌트가 동그라미보다 별로 낫지 않음`);
}
if (PART !== 'rest') { console.log(bad ? `${PART}: 문제 ${bad}건` : `${PART}: 통과`); process.exit(bad ? 1 : 0); }
for (let c = 0; c < 5; c++) { const [e, n, h] = (['easy', 'normal', 'hard'] as Level[]).map((v) => mean(table[v].slice(c * 10, c * 10 + 10))); ok(e >= n - 2 && n >= h - 2, `${c + 1}장: 난이도 순서가 뒤집힘 ${e.toFixed(0)}/${n.toFixed(0)}/${h.toFixed(0)}`); }

{ // 끊어지는 덩굴: 어려움과 41단계부터만. 같은 곳을 계속 물리면 끊어지고, 덧그으면 새것이 되고, 끊어진 틈을 덧그으면 다시 한 몸이 된다
  ok(!makeStage(39).tough && !makeStage(0, {}, 'easy').tough && makeStage(40).tough > 0 && makeStage(0, {}, 'hard').tough > 0, '덩굴이 끊어지는 단계가 다름'); ok(makeStage(4, {}, 'hard').time > makeStage(4).time, '어려움에서 막는 시간이 늘지 않음');
  const st = makeStage(0, {}, 'hard'), dome = Array.from({ length: 25 }, (_, k) => { const a = Math.PI * (1 + k / 24); return { x: 200 + Math.cos(a) * 70, y: 633 + Math.sin(a) * 76 }; }), s = new Sim(st), l = draw(dome, st, s.w.solids)!; s.start(l, length(l)); for (let k = 0; k < 5; k++) s.step();
  const wear = (k: number) => { const b = s.lines[0], i = Math.floor(b.wp.length / 4); (s as any).chafe(b, b.wp[i * 2], b.wp[i * 2 + 1], k); return { x: b.wp[i * 2], y: b.wp[i * 2 + 1] }; }, top = () => Math.max(...s.lines.flatMap((b) => b.data.wear));
  const p = wear(0.8); ok(top() > 0.7 && advise(s)?.why === 'worn', '닳은 곳을 알려 주지 않음'); s.graft([{ x: p.x - 24, y: p.y + 3 }, { x: p.x - 8, y: p.y }, { x: p.x + 8, y: p.y }, { x: p.x + 24, y: p.y + 3 }], 48); ok(top() < 0.3, '덧그어도 닳은 곳이 낫지 않음');
  const s2 = new Sim(st); s2.start(l, length(l)); for (let k = 0; k < 5; k++) s2.step(); const b = s2.lines[0], m = b.mass, i = Math.floor(b.wp.length / 4), q = { x: b.wp[i * 2], y: b.wp[i * 2 + 1] }; (s2 as any).chafe(b, q.x, q.y, 1.2); s2.step(); ok(s2.snaps === 1 && s2.lines.length === 2 && s2.lines[0].mass + s2.lines[1].mass < m, '다 닳아도 끊어지지 않음');
  s2.graft([{ x: q.x - 34, y: q.y + 8 }, { x: q.x - 12, y: q.y }, { x: q.x + 12, y: q.y }, { x: q.x + 34, y: q.y + 8 }], 70); ok(s2.lines.length === 1, '끊어진 덩굴이 덧그어도 이어지지 않음');
  let cuts = 0, bites = 0, eaten = 0; for (let n = 40; n < 50; n++) { const g = makeStage(n, {}, 'hard'), r = new Sim(g), h = hinted(g, r)!; r.start(h, length(h)); while (r.phase === 'run') r.step(); cuts += r.snaps; bites += r.events.filter((e) => e.t === 'gnaw').length; }
  { const g = makeStage(42, {}, 'hard'), r = new Sim(g); r.start([0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => ({ x: 78 + k * 5, y: 536 })), 40); for (let k = 0; k < 90; k++) r.step(); eaten = Math.max(0, ...r.lines.flatMap((q) => q.data.wear)); ok(eaten > 0.2 || r.snaps > 0, '가시 산호가 덩굴을 닳게 하지 않음'); }
  console.log(`끊어지는 덩굴: 어려움 5장에서 손을 놓으면 단계마다 ${(cuts / 10).toFixed(1)}번 끊어짐, 갉작이가 갉은 횟수 ${bites}`); ok(cuts > 0 && bites > 0, '5장에서 덩굴이 끊어지지 않거나 갉작이가 일을 안 함');
}

{ // 틈새꾼: 난이도마다 정한 수만큼 나오고, 돌아가 노려보다가 달려들고, 어려울수록 옆과 아래에서 더 온다
  const side = {} as Record<Level, number>;
  for (const v of Object.keys(LEVELS) as Level[]) {
    let low = 0, all = 0, dives = 0, seen = 0, stages = 0, spots = 0;
    for (let i = 0; i < STAGE_COUNT; i++) { const st = makeStage(i, {}, v), s = new Sim(st), l = hinted(st, s); if (!l) continue; s.start(l, length(l)); let d = 0; while (s.phase === 'run') { s.step(); for (const f of s.fish) if (s.frame % 6 === 0 && f.sleep <= 0 && Math.hypot(f.b.x - s.hippo.x, f.b.y - s.hippo.y) < 130) { all++; const a = Math.atan2(f.b.y - s.hippo.y, f.b.x - s.hippo.x); if (a > -Math.PI / 4 || a < -Math.PI * 3 / 4) low++; } d += s.events.filter((e) => e.t === 'dive').length; spots += s.events.filter((e) => e.t === 'spot').length; s.events.length = 0; } if (s.t > st.time * 0.8) { const n = s.fish.filter((f) => f.scout).length; ok(n <= st.scouts, '틈새꾼이 너무 많음'); if (st.scouts) { stages++; seen += d ? 1 : 0; } } dives += d; }
    side[v] = low / all; console.log(`${LEVELS[v].name}: 하마 둘레의 피라니아 가운데 옆과 아래 ${Math.round(100 * side[v])}%, 달려들기 단계마다 ${(dives / STAGE_COUNT).toFixed(1)}번, 틈새꾼이 실제로 달려든 단계 ${seen}/${stages}`); ok(seen / stages > 0.8, `${v}: 틈새꾼이 할 일을 못 하는 단계가 많음`); ok(spots >= dives, '노려보지 않고 달려듦');
  }
  ok(side.easy < side.normal && side.normal < side.hard, '어려울수록 옆과 아래에서 더 오지 않음');
}

{ // 덧그리기: 닿으면 한 몸, 떨어져 있으면 따로
  const st = makeStage(2), sim = new Sim(st), l = hinted(st, sim)!; sim.start(l.slice(0, 20), 95); for (let k = 0; k < 6; k++) sim.step();
  const e = sim.lines[0].wp, a = { x: e[e.length - 2], y: e[e.length - 1] }, m0 = sim.lines[0].mass;
  sim.graft([a, { x: a.x + 6, y: a.y - 5 }, { x: a.x + 12, y: a.y - 10 }, { x: a.x + 18, y: a.y - 14 }], 24); ok(sim.lines.length === 1 && sim.lines[0].mass > m0, '덧그은 선이 붙지 않음');
  sim.graft([{ x: 30, y: 300 }, { x: 40, y: 300 }, { x: 50, y: 300 }], 20); ok(sim.lines.length === 2, '떨어진 선이 따로 서지 않음');
}
{ // 하품: 코앞의 녀석은 반드시, 나머지는 가까울수록 잘 잠들고, 친구에게 옮고, 버티는 녀석이 있고, 저마다 다른 때에 모두 깨어난다
  let out = 0, slept = 0, caught = 0, held = 0, n = 0, missed = 0; const wakes: number[] = [];
  for (const no of [2, 5, 11, 15, 20]) for (let d = 0; d < 6; d++) {
    const st = makeStage(no), sim = new Sim(st), l = hinted(st, sim)!; sim.start(l, length(l)); let at = 0;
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
  for (let i = 0; i < 5; i++) ok(!makeStage(i).crew, `${i + 1}단계에 협동이 나옴`); const first = LAYOUTS.findIndex((l) => l.id === 11);
  const dome: Pt[] = []; for (let k = 0; k <= 24; k++) { const a = Math.PI * (1 + k / 24); dome.push({ x: 200 + Math.cos(a) * 78, y: 633 + Math.sin(a) * 76 }); }
  const go = (how: '' | 'yawn' | 'graft', late = 0.7) => {
    const st = makeStage(first), s = new Sim(st), l = draw(dome, st, s.w.solids)!; s.start(l, length(l)); let y0 = 0, up = 0, i = -1, did = false;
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
  const run = () => { const st = makeStage(24), s = new Sim(st), l = hinted(st, s)!; s.start(l, length(l)); for (let k = 0; k < 7 / DT; k++) { s.step(); if (s.gauge >= 1) s.yawn(); } return s.lines[0].x + s.lines[0].a + s.hippo.x + s.fish.reduce((a, f) => a + f.b.x + f.sleep, 0); }; ok(run() === run(), '같은 입력인데 결과가 다름');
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
  const a = boot({ stars, last: 30, party: { 1: 1, 2: 1 } });
  a.play(30); go(a, 2.2); const h = pts(a.st.hint).map((p) => [(p.x + a.ox) * a.s, (p.y + a.oy) * a.s] as const);
  a.pointer('down', ...h[0]); for (const p of h.slice(1)) a.pointer('move', ...p); a.pointer('up', ...h[h.length - 1]);
  for (let i = 0; i < 1200 && a.sim.phase === 'run'; i++) { a.tick(1 / 60); if (a.sim.gauge >= 1) a.key(' '); } go(a, 2.5);
  if (a.sim.phase !== 'won') { a.save.stars[30] = 1; (a as any).next(); } else ok(press(a, 'next'), '다음 단계 단추가 없음');
  // 30단계를 지키면 잔치가 먼저, 숨은 방은 그다음 단계 뒤에
  ok(a.screen === 'party' && a.party?.id === 3, `30단계 뒤에 잔치가 열리지 않음(${a.sim.phase}, ${a.screen})`); go(a, LIMIT + 4); ok(a.save.party[3] === 1 && !!a.scene.wear?.specs, '잔치 선물이 남지 않음'); ok(press(a, 'go on') && (a.screen as string) === 'play' && a.no === 31, '잔치에서 31단계로 가지 않음');
  a.save.stars[31] = 1; (a as any).next(); ok((a.screen as string) === 'bonus' && a.bonus?.id === 1, '잔치 다음에 숨은 방이 열리지 않음');
  go(a, 38); ok(a.save.rooms[1] !== undefined && !!a.scene.wear?.pin && !a.scene.wear?.crown, '방 1의 기록과 장식이 남지 않음'); ok(press(a, 'go on') && (a.screen as string) === 'play' && a.no === 32, '방에서 32단계로 돌아오지 않음');
  a.chapter = 2; a.screen = 'map'; ok(press(a, 'clam') && (a.screen as string) === 'bonus', '조개로 다시 들어가지 못함'); press(a, 'leave'); ok(a.screen === 'map' && a.chapter === 2, '방에서 나오지 못함');
  a.screen = 'title'; press(a, 'star'); ok((a.screen as string) === 'title', '별 방이 미리 열림'); for (let i = 1; i <= 20; i++) a.save.stars[i] = 7; ok(press(a, 'star') && a.bonus?.id === 2 && (a.screen as string) === 'bonus', '첫 화면의 별로 들어가지 못함'); go(a, 42); press(a, 'go on'); ok((a.screen as string) === 'title' && !!a.scene.wear?.crown, '별 방에서 첫 화면으로 돌아오지 못함');
  const b = boot({ stars: { ...a.save.stars, 30: 1 }, last: 31, party: { 1: 1, 2: 1, 3: 1 } }); press(b, 'go'); ok(b.screen === 'bonus', '이미 조건을 채운 사람에게 방이 열리지 않음');
  { const l = boot({}, true); ok(press(l, 'listen') && press(l, 'th3') && press(l, 'st3') && press(l, 'fxyawn') && l.listen?.id === 'ruin', '소리 들어 보기가 안 열림'); l.key('Escape'); ok(l.screen === 'title', '소리 들어 보기에서 나오지 못함'); }
  { // 처음 50단계의 기록 옮기기: 별은 같은 배치의 새 번호로, 없어진 단계의 별은 따로 남아 숨은 방에 함께 센다
    const st: Record<string, number> = {}; for (let i = 1; i <= 50; i++) st[i] = 1 + (i % 4) * 2; const m = migrate({ stars: st, more: { easy: { 4: 7, 11: 3 }, hard: { 50: 7 } }, level: 'hard', last: 47, seen: { room1: 1 }, rooms: { 1: 120 }, wear: false, sound: false });
    for (let i = 0; i < 40; i++) ok(m.stars[i + 1] === st[LAYOUTS[i].id], `${i + 1}단계 별이 엉뚱한 곳으로 감`); ok(Object.keys(m.stars).length === 40 && Object.keys(m.past.normal).length === 10 && m.past.normal[4] === st[4], '없어진 단계의 별이 사라짐');
    ok(m.more.hard[40] === 7 && m.more.easy[6] === 3 && m.past.easy[4] === 7, '쉬움과 어려움의 별이 틀림'); ok(m.last === 37 && m.level === 'hard' && !m.sound && m.rooms[1] === 120 && m.off.pin === 1, '나머지 기록이 바뀜');
    const half: Record<string, number> = {}; for (let i = 1; i <= 30; i++) half[i] = i <= 20 ? 7 : 1; const h = migrate({ stars: half, last: 31 }); ok(roomOpen(1, feats(h)) && roomOpen(2, feats(h)), '옮긴 뒤 숨은 방이 다시 잠김'); const l = boot(h); ok(l.unlocked === 21 && l.no === 21, `옮긴 뒤 이어 할 단계가 틀림 ${l.unlocked}/${l.no}`); ok(l.waiting === 1, '옮긴 사람에게 잔치가 기다리지 않음'); l.draw();
    const all = migrate({ stars: st, last: 50 }), w = boot(all); ok(w.unlocked === 41 && w.no === 40, '다 깬 사람에게 새 단계가 열리지 않음'); ok(migrate({}).last === 1, '빈 기록을 옮기지 못함');
  }
  { // 잔치 다섯: 손을 안 대도 끝나고, 놀면 더 빨리 끝난다. 선물은 한 번만 새로 받고, 옷장에서 고른다
    for (const id of [1, 2, 3, 4, 5] as PartyId[]) {
      const idle = new Party(id, 3); while (!idle.done) idle.step(); const p = new Party(id, 3); for (let i = 0; i < 60 * LIMIT && !p.done; i++) { p.step(); if (i % 12) continue; if (id === 2) p.pen({ x: 232, y: 520 }, true); else if (id === 5) p.pen({ x: 100 + i % 200, y: 200 }, true); else { const d = p.dots.find((q) => !q.on && q.k > 0 && q.y < 640); if (d) { p.pen({ x: d.x - 40, y: d.y }, true); for (let k = 0; k < 4; k++) p.pen({ x: d.x + (k % 2 ? -40 : 40), y: d.y }, false); } } p.lift(); }
      ok(p.done && p.got >= p.need && p.t < LIMIT * 0.8, `잔치 ${id}: 놀아도 끝나지 않음 ${p.got}/${p.need} ${p.t.toFixed(0)}초`);
      const l = boot({ stars: { [id * 10]: 1 }, last: 5 }); ok(l.waiting === id, `잔치 ${id}가 기다리지 않음`); press(l, 'go'); ok(l.screen === 'party', '이어하기로 잔치에 가지 않음'); go(l, LIMIT + 4); const g = PARTIES[id].gift; ok(!!l.scene.wear?.[g] && press(l, 'go on') && (l.screen as string) === 'play', `잔치 ${id}의 선물을 입지 않음`); ok(!l.waiting, '선물을 두 번 줌');
    }
    const l = boot({ party: { 1: 1, 2: 1 }, rooms: { 2: 5 } }); ok(!!l.scene.wear?.lei && !!l.scene.wear?.crown && !l.scene.wear?.hat, '왕관과 모자를 함께 씀'); ok(press(l, 'dress') && l.screen === 'closet' && press(l, 'gifthat') && !!l.scene.wear?.hat && !l.scene.wear?.crown && press(l, 'giftlei') && !l.scene.wear?.lei && !press(l, 'nothing'), '옷장에서 바꿔 입지 못함'); press(l, 'giftgold'); ok(!l.scene.wear?.gold, '받지 않은 선물을 입음'); press(l, 'leave'); ok((l.screen as string) === 'title', '옷장에서 나오지 못함');
    const m = boot({ stars: { 1: 1 } }); m.screen = 'map'; press(m, 'parcel'); ok(m.screen === 'map', '잠긴 선물이 열림'); m.save.stars[10] = 1; ok(press(m, 'parcel') && (m.screen as string) === 'party', '지도의 선물 상자가 안 열림'); ok(Object.keys(GIFTS).length === 7, '장식 수가 다름');
  }
  { // 힌트를 보고 시작하면 막는 동안 덧그을 곳이 뜬다
    const l = boot({ level: 'hard' }); l.play(12); go(l, 2.2); (l as any).hint = true; const h = pts(l.st.hint).map((p) => [(p.x + l.ox) * l.s, (p.y + l.oy) * l.s] as const); l.pointer('down', ...h[0]); for (const p of h.slice(1)) l.pointer('move', ...p); l.pointer('up', ...h[h.length - 1]); let seen = 0; for (let i = 0; i < 900 && l.sim.phase === 'run'; i++) { l.tick(1 / 60); if ((l as any).guide) seen++; } ok(seen > 0, '덧그을 곳을 알려 주지 않음');
  }
  { // 난이도: 처음은 보통이고 예전 별은 보통에 남는다. 별은 난이도마다 따로, 단계 열기와 숨은 방은 합쳐서 센다
    const l = boot({ stars: { 1: 7, 2: 3 }, last: 3 }); ok(l.save.level === 'normal' && l.total === 5 && l.unlocked === 3, '예전 별이 보통에 남지 않음');
    ok(press(l, 'lvhard') && l.total === 0 && l.unlocked === 3 && l.save.stars[1] === 7, '어려움으로 바꾸면 별이 섞이거나 단계가 잠김'); l.play(1); ok(l.st.level === 'hard' && l.st.scouts === 1, '고른 난이도로 시작하지 않음');
    l.stars[1] = 1; l.screen = 'map'; ok(press(l, 'level') && (l.save.level as string) === 'easy' && (l.total as number) === 0 && press(l, 'level') && (l.total as number) === 5, '지도에서 난이도가 바뀌지 않음'); ok(best(l.save)[1] === 7 && l.save.more.hard[1] === 1, '합친 기록이 틀림');
    const m = fresh(); for (let i = 1; i <= 30; i++) (i % 2 ? m.stars : m.more.easy)[i] = i <= 20 ? 7 : 1; ok(roomOpen(1, best(m)) && roomOpen(2, best(m)), '숨은 방이 난이도를 합쳐 세지 않음');
  }
  const pub = boot({}), dev = boot({}, true); ok(!press(pub, 'feast1') && press(dev, 'feast5') && dev.screen === 'party', '시험용 잔치 단추가 잘못됨'); dev.screen = 'title'; ok(!press(pub, 'test1') && !press(pub, 'test2') && !press(pub, 'listen'), '공개판에 시험용 단추가 보임'); ok(press(dev, 'test2') && dev.bonus?.id === 2 && !dev.save.seen.room2, '시험용 단추로 들어가지 못함');
}
console.log(bad ? `나머지: 문제 ${bad}건` : '나머지: 통과'); process.exit(bad ? 1 : 0);
