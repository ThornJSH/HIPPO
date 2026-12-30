// 휴대폰 크기 화면을 손가락으로 눌러 보며 그림으로 남긴다: node tools/shot.ts <저장폴더> [장면...]
// 필요한 것(저장소에는 넣지 않음): npm i --no-save @napi-rs/canvas
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { App } from '../src/ui/app.ts';
import { fresh } from '../src/save.ts';
import { STAGE_COUNT } from '../src/game/stages.ts';

const { createCanvas, loadImage, GlobalFonts } = createRequire(process.env.CANVAS_FROM || import.meta.url)('@napi-rs/canvas');
const root = fileURLToPath(new URL('..', import.meta.url));
GlobalFonts.registerFromPath(process.env.JUA || root + 'public/assets/jua.woff2', 'Jua');
export const W = +(process.env.SW || 360), H = +(process.env.SH || 740), D = +(process.env.SD || 2);

export async function boot(w = W, h = H, d = D) {
  const cv = createCanvas(w * d, h * d), sounds: string[] = [];
  const img = { hippo: await loadImage(root + 'public/assets/hippo.png'), background: await loadImage(root + 'public/assets/background.png') };
  const app = new App(cv.getContext('2d'), img, fresh(), { sound: { play: (k: string) => { sounds.push(k); }, on: true, music: true, unlock() {}, theme() {}, feel() {} }, buzz() {}, make: (a, b) => createCanvas(Math.max(1, a), Math.max(1, b)), test: true });
  app.resize(w, h, d);
  const run = (s: number) => { for (let i = 0; i < s * 60; i++) { app.tick(1 / 60); app.draw(); } };
  const px = (x: number, y: number) => [(x + app.ox) * app.s, (y + app.oy) * app.s] as const;
  /** 단계 좌표로 손가락을 끈다 */
  const drag = (p: number[], hold = false, sec = 0.5) => {
    app.pointer('down', ...px(p[0], p[1])); const n = p.length / 2;
    for (let i = 1; i < n; i++) { app.pointer('move', ...px(p[i * 2], p[i * 2 + 1])); for (let k = 0; k < Math.max(1, sec * 60 / n); k++) app.tick(1 / 60); }
    app.draw(); if (!hold) app.pointer('up', ...px(p[p.length - 2], p[p.length - 1]));
  };
  /** 화면 칸(가로 400 기준)을 누른다 */
  const tap = (x: number, y: number) => { app.draw(); const q = [(x + app.ox) * app.s, y * app.s] as const; app.pointer('down', ...q); app.tick(0.05); app.pointer('up', ...q); };
  return { app, cv, run, drag, tap, sounds, px };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dir = process.argv[2] || '/tmp/shots', want = process.argv.slice(3); mkdirSync(dir, { recursive: true });
  const T: Record<string, () => Promise<any>> = {
    title: async () => { const g = await boot(); g.run(1); return g; },
    map: async () => { const g = await boot(); g.app.save.stars = { 1: 7, 2: 3, 3: 7, 4: 1, 5: 5, 6: 7 }; g.app.save.last = 7; g.run(0.2); g.tap(200, g.app.vh * 0.7 + 100); g.run(0.2); return g; },
    ready: async () => { const g = await boot(); g.app.play(12); g.run(0.6); return g; },
    drawing: async () => { const g = await boot(); g.app.play(4); g.run(2); g.drag(g.app.st.hint.slice(0, Math.floor(g.app.st.hint.length * 0.36) * 2), true); return g; },
    win: async () => { const g = await boot(); g.app.play(1); g.run(2); g.drag(g.app.st.hint); g.run(8 + 2.6); return g; },
    graft: async () => { const g = await boot(); g.app.play(20); g.run(2); const h = g.app.st.hint; g.drag(h.slice(0, Math.floor(h.length * 0.4) * 2)); g.run(1.3); const w = g.app.sim.lines[0].wp, e = w.slice(-2); g.drag([e[0], e[1], e[0] + 9, e[1] + 12, e[0] + 16, e[1] + 26, e[0] + 20, e[1] + 42, e[0] + 22, e[1] + 60], true, 0.6); return g; },
    // 들어올리기: LIFTNO 단계에서 모이는 순간과 드는 순간(AFTER초 뒤)
    lift: async () => { const g = await boot(); g.app.play(+(process.env.LIFTNO || 11)); g.run(2); const h = g.app.st.hippo, d: number[] = []; for (let k = 0; k <= 24; k++) { const a = Math.PI * (1 + k / 24); d.push(h.x + Math.cos(a) * 78, h.y + 22 + Math.sin(a) * 76); } g.drag(d); for (let i = 0; i < 900 && !g.app.sim.squad && g.app.sim.phase === 'run'; i++) g.run(1 / 60); g.run(+(process.env.AFTER || 1)); if (process.env.SHAKE && g.app.sim.squad) { g.drag(g.app.sim.squad.hooks.flatMap((q: any) => [q.f.b.x, q.f.b.y]), false, 0.3); console.log('떼어 낸 뒤 조:', g.app.sim.squad?.hooks.filter((q: any) => q.f.crew).length ?? 0); g.run(0.3); } return g; },
    listen: async () => { const g = await boot(); g.run(0.3); g.tap(80, 30); g.run(0.3); return g; },
    yawn: async () => { const g = await boot(); g.app.play(30); g.run(2); g.drag(g.app.st.hint); for (let i = 0; i < 600 && g.app.sim.gauge < 1 && g.app.sim.phase === 'run'; i++) g.run(1 / 60); g.tap(200, 300); g.run(+(process.env.AFTER || 0.55)); return g; },
    // 숨은 방: 조개와 별(잠김/열림), 방 1·2의 놀이 장면(AFTER초 뒤), 결과
    clam: async () => { const g = await boot(); if (process.env.OPEN) for (let i = 1; i <= 30; i++) g.app.save.stars[i] = i <= 20 ? 7 : 1; else for (let i = 1; i <= 22; i++) g.app.save.stars[i] = 3; g.app.save.last = 23; g.app.chapter = 2; g.app.screen = 'map'; g.run(0.4); if (process.env.TAP) g.tap(350, 166); g.run(0.3); return g; },
    home: async () => { const g = await boot(); for (let i = 1; i <= 34; i++) g.app.save.stars[i] = 7; g.app.save.last = 35; g.app.save.rooms = { 1: 300, 2: 90 }; g.app.save.party = { 1: 1, 2: 1, 3: 1 }; g.app.dress(); g.run(1.2); return g; },
    door: async () => { const g = await boot(); for (let i = 1; i <= 30; i++) g.app.save.stars[i] = 1; g.app.save.last = 31; g.run(0.2); g.tap(200, g.app.vh * 0.7 + 30); g.run(+(process.env.AFTER || 1.4)); console.log('go →', g.app.screen); return g; },
    gems: async () => { const g = await boot(); g.app.enter(1, () => {}); g.run(+(process.env.AFTER || 4.4)); const q = (g.app.bonus as any).room.gems.filter((e: any) => e.x > 15 && e.x < 385).sort((a: any, b: any) => a.x - b.x); if (process.env.YAWN) { (g.app.bonus as any).room.gauge = 1; g.app.key(' '); g.run(0.9); } else g.drag(q.slice(0, 9).flatMap((e: any) => [e.x, e.y]), true, 0.4); g.run(0.05); return g; },
    stars: async () => { const g = await boot(); g.app.enter(2, () => {}); g.run(3); g.drag([60, 300, 110, 330, 200, 400, 240, 470], false, 0.4); g.run(+(process.env.AFTER || 2.5)); return g; },
    prize: async () => { const g = await boot(), id = +(process.env.ROOM || 1) as 1 | 2; g.app.enter(id, () => {}); g.run(2.5); (g.app.bonus as any).room.score = 287; (g.app.bonus as any).room.best = 9; (g.app.bonus as any).room.t = 60; g.run(3); return g; },
    // 잔치(PARTY번, AFTER초 뒤, 끝나면 END=1), 옷장, 닳고 끊어지는 덩굴(NO단계, LEVEL)
    party: async () => { const g = await boot(), id = +(process.env.PARTY || 1) as 1 | 2 | 3 | 4 | 5; g.app.feast(id, () => {}); g.run(2); const p = g.app.party!.party; for (let i = 0; i < +(process.env.HITS || 8); i++) { const d = p.dots.filter((q) => !q.on && q.k > 0)[0]; if (id === 2) g.tap(232, g.app.oy + 520); else if (id === 5) g.tap(80 + (i * 97) % 260, g.app.oy + 160 + (i * 61) % 220); else if (id === 4 && d) g.drag([d.x - 40, d.y, d.x + 40, d.y, d.x - 40, d.y + 9, d.x + 40, d.y, d.x - 40, d.y, d.x + 40, d.y - 9], false, 0.2); else if (d) g.tap(d.x, d.y + g.app.oy); g.run(0.12); } g.run(+(process.env.AFTER || 0.3)); if (process.env.END) { p.got = p.need; g.run(2.6); } return g; },
    closet: async () => { const g = await boot(); g.app.save.party = { 1: 1, 2: 1, 3: 1, 4: 1, ...(process.env.ALL ? { 5: 1 } : {}) }; g.app.save.rooms = { 1: 200 }; g.app.dress(); g.app.screen = 'closet'; g.run(0.6); return g; },
    vine: async () => { const g = await boot(); g.app.save.level = (process.env.LEVEL || 'hard') as any; g.app.play(+(process.env.NO || 2)); g.run(2); if (process.env.HINT) (g.app as any).hint = true; g.drag(g.app.st.hint); const s = g.app.sim; let n = 0; for (let i = 0; i < 1500 && s.phase === 'run'; i++) { g.run(1 / 60); const w = Math.max(...s.lines.flatMap((b) => b.data.wear)); if (process.env.CUT ? s.snaps > 0 : w > 0.7) { n++; if (n > +(process.env.WAIT || 6)) break; } } return g; },
    lose: async () => { const g = await boot(); g.app.fails[7] = 2; g.app.play(7); g.run(2); g.drag([250, 300, 290, 300, 330, 300]); g.run(5); return g; },
  };
  for (const a of want.length ? want : Object.keys(T)) {
    let g: any;
    if (T[a]) g = await T[a]();
    else { const [no, sec] = a.split('@').map(Number); g = await boot(); g.app.play(Math.min(no, STAGE_COUNT)); g.run(2); g.drag(g.app.st.hint); g.run(sec || 0); }
    writeFileSync(`${dir}/${a}.png`, g.cv.toBuffer('image/png')); console.log(a, g.app.screen, g.app.sim.phase, g.app.sim.t.toFixed(1));
  }
}
