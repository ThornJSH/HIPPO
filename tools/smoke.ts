// 만들어진 파일(dist-single/hippo.html)을 가짜 브라우저에 얹어 실제 입력 경로로 1단계를 깨 본다.
// 필요한 것: npm i --no-save @napi-rs/canvas
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeStage } from '../src/game/stages.ts';
const { createCanvas, loadImage, GlobalFonts } = createRequire(process.env.CANVAS_FROM || import.meta.url)('@napi-rs/canvas');
const root = fileURLToPath(new URL('..', import.meta.url)), html = readFileSync(root + 'dist-single/hippo.html', 'utf8');
GlobalFonts.registerFromPath(root + 'public/assets/jua.woff2', 'Jua');
const [plain, mod] = [...html.matchAll(/<script(?: type="module")?>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
const L: Record<string, Function[]> = {}, on = (k: string, f: Function) => (L[k] ||= []).push(f);
const cv = createCanvas(10, 10); Object.assign(cv, { addEventListener: on, setPointerCapture() {} });
const G = globalThis as any, store: Record<string, string> = {}; let raf: Function | null = null, now = 0;
Object.assign(G, { window: G, innerWidth: 384, innerHeight: 760, devicePixelRatio: 2, addEventListener: on, requestAnimationFrame: (f: Function) => { raf = f; return 1; }, localStorage: { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } },
  document: { hidden: false, addEventListener() {}, getElementById: (i: string) => i === 'game' ? cv : { textContent: '' }, createElement: () => createCanvas(8, 8), fonts: { load: async () => null }, querySelector: () => null, querySelectorAll: () => [] },
  Image: class { onload: any; set src(v: string) { loadImage(v).then((i: any) => { this.onload.call(i); Object.setPrototypeOf(this, null); }); } } });
G.MutationObserver = class { observe() {} };
// 그림은 진짜 이미지 객체로 바꿔 준다
const code = mod.replace(/new Image\b(\(\))?/g, 'new Image()');
G.Image = class { onload: any; set src(v: string) { loadImage(v).then((i: any) => { G.__img ||= new Map(); G.__img.set(this, i); this.onload?.(); }); } };
const ctx = cv.getContext('2d'), dI = Object.getPrototypeOf(ctx).drawImage; Object.getPrototypeOf(ctx).drawImage = function (i: any, ...a: any[]) { return dI.call(this, G.__img?.get(i) || i, ...a); };
new Function(plain)(); writeFileSync('/tmp/hippo-mod.mjs', code); const at: string = 'file:///tmp/hippo-mod.mjs'; await import(at);
await new Promise((r) => setTimeout(r, 600));
let frames = 0; const go = (s: number) => { for (let i = 0; i < s * 60; i++) { now += 1000 / 60; const f = raf; raf = null; f!(now + 1e7); frames++; } };
const fire = (k: string, x: number, y: number, id = 1) => L[k]?.forEach((f) => f({ pointerId: id, pointerType: 'touch', button: 0, clientX: x, clientY: y, preventDefault() {}, getCoalescedEvents: () => [] }));
go(0.5);
const s = Math.min(384 / 400, 760 / 700), vh = 760 / s, oy = (vh - 700) * 0.6;
fire('pointerdown', 200 * s, (vh * 0.7 + 30) * s); fire('pointerup', 200 * s, (vh * 0.7 + 30) * s); go(2.2);
const h = makeStage(0).hint; fire('pointerdown', h[0] * s, (h[1] + oy) * s); fire('pointerdown', 10, 10, 2); // 둘째 손가락은 무시돼야 한다
for (let i = 2; i < h.length; i += 2) { fire('pointermove', h[i] * s, (h[i + 1] + oy) * s); fire('pointermove', 5, 5, 2); go(0.03); }
fire('pointerup', h[h.length - 2] * s, (h[h.length - 1] + oy) * s); go(11);
const save = JSON.parse(store['save-baby-hippo.v2'] || '{}'), t0 = performance.now(); go(5); const ms = (performance.now() - t0) / 300;
writeFileSync(process.argv[2] || '/tmp/smoke.png', cv.toBuffer('image/png'));
console.log('1단계 별 기록:', save.stars, '다음 단계:', save.last, `한 장면 ${ms.toFixed(1)}ms(그림판 기준)`);
if (save.stars?.[1] !== 7) process.exit(1);
process.exit(0);
