// 소리 점검: node tools/sound.ts [저장폴더]
// 귀로 듣지는 못해도 잴 수 있는 것을 잰다: 크기, 찢어짐, 되풀이 이음매, 층 길이, 동시에 울리는 수, 멈추고 이어지는지.
// 진짜 Sound(src/audio.ts)를 흉내 낸 AudioContext에 얹어 놀이 몇 판을 돌리고, 폴더를 주면 wav로도 남긴다.
import { mkdirSync, writeFileSync } from 'node:fs';
import { blend, CALM, MUSIC, Sound } from '../src/audio.ts';
import type { Mood } from '../src/audio.ts';
import { bakeFx, FX } from '../src/sound/fx.ts';
import { bake, bars, chord, LAYERS, notes, stepLen, THEMES } from '../src/sound/music.ts';
import type { Baked, Layer, ThemeId } from '../src/sound/music.ts';
import { SR } from '../src/sound/synth.ts';
import { App } from '../src/ui/app.ts';
import { fresh } from '../src/save.ts';

let bad = 0; const ok = (c: boolean, m: string) => { if (!c) { bad++; console.log('  ✗', m); } };
const dir = process.argv[2]; if (dir) mkdirSync(dir, { recursive: true });
const wav = (name: string, w: Float32Array) => { if (!dir) return; const b = Buffer.alloc(44 + w.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + w.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(w.length * 2, 40); for (let i = 0; i < w.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, w[i])) * 32767), 44 + i * 2); writeFileSync(`${dir}/${name}.wav`, b); };
const peak = (w: Float32Array) => { let p = 0; for (const x of w) p = Math.max(p, Math.abs(x)); return p; };
const rms = (w: Float32Array) => { let e = 0; for (const x of w) e += x * x; return Math.sqrt(e / w.length); };
/** 휴대폰 스피커가 거의 못 내는 낮은 소리를 뺀 크기 */
const small = (w: Float32Array) => { const a = Math.exp(-2 * Math.PI * 350 / SR), o = new Float32Array(w.length); let x1 = 0, y1 = 0, x2 = 0, y2 = 0; for (let i = 0; i < w.length; i++) { const y = a * (y1 + w[i] - x1); x1 = w[i]; y1 = y; const z = a * (y2 + y - x2); x2 = y; y2 = z; o[i] = z; } return rms(o); };
const db = (v: number) => (20 * Math.log10(v + 1e-9)).toFixed(0);

// ───── 1. 곡
const STATES: Record<string, Partial<Mood>> = { 긋기전: {}, 막는중: { run: true }, 위급: { run: true, danger: 1 }, 영차: { run: true, crew: true, danger: 1 } };
const all: Partial<Record<ThemeId, Baked>> = {};
for (const id of Object.keys(THEMES) as ThemeId[]) {
  const t = THEMES[id], g = bake(t); let r = g.next(); while (!r.done) r = g.next(); const w = all[id] = r.value, N = w.base!.length, row: string[] = [];
  for (const l of LAYERS) if (w[l]) { const q = w[l]!; ok(N % q.length === 0 && q.length === stepLen(t) * t.beats * t.sub * bars(t, l), `${t.name} ${l}: 길이가 맞지 않음`); let s = 0; for (let i = 1; i < q.length; i++) s = Math.max(s, Math.abs(q[i] - q[i - 1])); ok(Math.abs(q[0] - q[q.length - 1]) <= s, `${t.name} ${l}: 이음매가 튐`); }
  for (const [k, m] of Object.entries(STATES)) {
    if (k !== '긋기전' && !w.tense) continue; const b = blend({ ...CALM, ...m }), o = new Float32Array(N); for (const l of LAYERS) if (w[l]) for (let i = 0; i < N; i++) o[i] += w[l]![i % w[l]!.length] * b.v[l] * MUSIC;
    row.push(`${k} ${peak(o).toFixed(2)}/${db(rms(o))}/${db(small(o))}`); ok(peak(o) < 0.75, `${t.name} ${k}: 너무 큼 ${peak(o).toFixed(2)}`); wav(`음악_${id}_${k}`, o);
  }
  const bar = t.beats * t.sub, ch = t.chords.split(' ').map(chord), miss = notes(t).filter((q) => q.layer === 'lead' && q.v > 0.14 && q.at % bar === 0 && q.at < bar * ch.length && !ch[q.at / bar].tones.includes(((q.n - ch[q.at / bar].root) % 12 + 12) % 12)); ok(miss.length <= 2, `${t.name}: 첫 박 가락이 화음과 어긋나는 마디 ${miss.length}개`);
  console.log(`${t.name.padEnd(9)} ${(N / SR).toFixed(0)}초  가장 큰 곳/크기dB/휴대폰크기dB: ${row.join('  ')}`);
}
// ───── 2. 효과음
let size = 0; for (const k in FX) for (const w of bakeFx(k)) { size += w.length * 4; ok(w.every(Number.isFinite), `${k}: 값이 깨짐`); ok(Math.abs(w[0]) < 0.2 && Math.abs(w[w.length - 1]) < 0.02, `${k}: 시작이나 끝이 툭 끊김`); ok(w.length < SR * 2.2, `${k}: 너무 김`); wav(`효과_${k}`, w); }
console.log(`효과음 ${Object.keys(FX).length}가지, ${(size / 1e6).toFixed(1)}MB`);

// ───── 3. 흉내 낸 AudioContext로 놀이를 돌린다
let clock = 0; const real = performance.now.bind(performance); (globalThis as any).performance = { now: () => clock * 1000 };
class P { v: number; goal: number; tc = 0; at = 0; ramp: [number, number, number, number] | null = null; constructor(v: number) { this.v = this.goal = v; } get value() { return this.v; } set value(x) { this.v = this.goal = x; } setTargetAtTime(g: number, t: number, c: number) { if (!Number.isFinite(g)) throw new Error('값이 깨짐'); this.goal = g; this.tc = c; this.at = t; this.ramp = null; } setValueAtTime(v: number, t: number) { this.v = this.goal = v; this.at = t; } linearRampToValueAtTime(v: number, t: number) { this.ramp = [this.v, this.at, v, t]; } cancelScheduledValues() { this.ramp = null; } step(t: number, d: number) { if (this.ramp) { const [a, s, b, e] = this.ramp; this.v = t <= s ? a : t >= e ? b : a + (b - a) * (t - s) / (e - s); this.goal = this.v; if (t >= e) this.ramp = null; } else if (this.v !== this.goal) this.v += (this.goal - this.v) * (1 - Math.exp(-d / (this.tc || 1e-6))); return this.v; } }
const BL = 80;
class Ctx { currentTime = 0; state = 'suspended'; destination: any = { ins: [] }; srcs = new Set<any>(); made = 0; most = 0;
  node(o: any) { const n: any = { ins: [], outs: [], connect(m: any) { m.ins.push(n); n.outs.push(m); }, disconnect() { for (const m of n.outs) m.ins = m.ins.filter((q: any) => q !== n); n.outs = []; }, ...o }; return n; }
  createGain() { return this.node({ gain: new P(1) }); }
  createBiquadFilter() { return this.node({ type: '', frequency: new P(350), Q: new P(1), s: [0, 0], filter: true }); }
  createDynamicsCompressor() { return this.node({ threshold: new P(0), knee: new P(0), ratio: new P(1), attack: new P(0), release: new P(0), cap: true, env: 0 }); }
  createBuffer(_c: number, n: number, sr: number) { const d = new Float32Array(n); return { duration: n / sr, length: n, getChannelData: () => d }; }
  createBufferSource() { const s: any = this.node({ playbackRate: new P(1), loop: false, buffer: null, pos: 0, t0: 1e9, t1: 1e9, start: (t = this.currentTime) => { s.t0 = t; this.srcs.add(s); this.made++; }, stop: (t = this.currentTime) => { s.t1 = t; } }); return s; }
  async resume() { this.state = 'running'; } async suspend() { this.state = 'suspended'; }
  pull(n: any, raw: Float32Array): Float32Array { const o = new Float32Array(BL), t = this.currentTime, d = BL / SR;
    if (n.buffer !== undefined) { const r = n.playbackRate.step(t, d), b = n.buffer.getChannelData(); if (t + d > n.t0) for (let i = 0; i < BL; i++) { let p = n.pos; if (n.loop) p %= b.length; else if (p >= b.length - 1) break; const j = p | 0, u = p - j, y = b[(j + 1) % b.length]; o[i] = b[j] + (y - b[j]) * u; n.pos += r; } return o; }
    for (const m of n.ins) { const q = this.pull(m, raw); for (let i = 0; i < BL; i++) o[i] += q[i]; }
    if (n.gain) { const g = n.gain.step(t, d); for (let i = 0; i < BL; i++) o[i] *= g; }
    if (n.filter) { const a = 1 - Math.exp(-2 * Math.PI * n.frequency.step(t, d) / SR); for (let i = 0; i < BL; i++) { n.s[0] += (o[i] - n.s[0]) * a; n.s[1] += (n.s[0] - n.s[1]) * a; o[i] = n.s[1]; } }
    if (n.cap) { raw.set(o); const th = 10 ** (n.threshold.v / 20); for (let i = 0; i < BL; i++) { const x = Math.abs(o[i]); n.env += (x - n.env) * (x > n.env ? 1 - Math.exp(-1 / (n.attack.v * SR)) : 1 - Math.exp(-1 / (n.release.v * SR))); if (n.env > th) o[i] *= (n.env / th) ** (1 / n.ratio.v - 1); } }
    return o; }
  run(sec: number, out: number[], dry: number[]) { for (let k = 0; k < Math.round(sec * SR / BL); k++) { if (this.state === 'running') { const raw = new Float32Array(BL), o = this.pull(this.destination, raw); for (let i = 0; i < BL; i++) { out.push(o[i]); dry.push(raw[i]); } this.currentTime += BL / SR; for (const s of [...this.srcs]) if (this.currentTime > s.t1 || (!s.loop && s.pos >= s.buffer.length - 1)) { this.srcs.delete(s); s.onended?.(); } this.most = Math.max(this.most, [...this.srcs].filter((s) => !s.loop).length); } else { out.push(...new Array(BL).fill(0)); } } }
}
let ac!: Ctx; (globalThis as any).window = { AudioContext: class { constructor() { ac = new Ctx(); return ac as any; } } };
const grad = { addColorStop() {} }, cx: any = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 40 }) : String(k).startsWith('create') ? () => grad : () => {}), set: () => true });
function boot() {
  const sound = new Sound(), counts: Record<string, number> = {}, app = new App(cx, { hippo: null as any, background: null as any }, fresh(), { sound, buzz() {}, make: () => ({ getContext: () => cx }) as any, test: true }); app.resize(400, 800, 1);
  const out: number[] = [], dry: number[] = [], pl = sound.play.bind(sound); sound.play = (k: string, v?: number) => { ok(!!FX[k], `없는 효과음: ${k}`); const n = ac?.made; pl(k, v); if (ac && ac.made > n) counts[k] = (counts[k] || 0) + 1; };
  const go = (sec: number, each?: () => void) => { for (let i = 0; i < Math.round(sec * 60); i++) { clock += 1 / 60; each?.(); app.tick(1 / 60); app.draw(); sound.work(4); ac?.run(1 / 60, out, dry); } };
  const px = (x: number, y: number) => [(x + app.ox) * app.s, (y + app.oy) * app.s] as const;
  const line = (h: number[]) => { app.pointer('down', ...px(h[0], h[1])); for (let i = 2; i < h.length; i += 2) { app.pointer('move', ...px(h[i], h[i + 1])); go(1 / 60); } app.pointer('up', ...px(h[h.length - 2], h[h.length - 1])); };
  return { app, sound, go, line, out, dry, counts };
}
const wait = () => new Promise((r) => setImmediate(r));
for (const [no, how] of [[1, 'win'], [11, 'win'], [20, 'win'], [35, 'win'], [50, 'win'], [49, 'lose']] as [number, string][]) {
  const g = boot(); g.app.pointer('down', 5, 795); g.app.pointer('up', 5, 795); await wait(); g.go(0.4); g.app.play(no); g.go(2.6); const from = g.out.length; g.line(how === 'win' ? g.app.st.hint : [30, 420, 60, 420, 90, 420]);
  g.go(16, () => { if (how === 'win' && g.app.sim.gauge >= 1 && (g.app.sim.squad || g.app.sim.danger < 20)) g.app.key(' '); }); const end = g.app.sim.phase, w = Float32Array.from(g.out), d = Float32Array.from(g.dry.slice(from)), over = d.filter((x) => Math.abs(x) > 10 ** (-9 / 20)).length / d.length; g.app.screen = 'map'; g.go(3);
  const n = Object.values(g.counts).reduce((a, b) => a + b, 0), loops = [...ac.srcs].filter((s) => s.loop).length;
  console.log(`${no}단계 ${end}: 가장 큰 곳 ${peak(w).toFixed(2)}, 크기 ${db(rms(w))}dB, 누름쇠가 일한 시간 ${(over * 100).toFixed(1)}%, 효과음 ${n}번(한꺼번에 ${ac.most}개까지)`, Object.entries(g.counts).map(([k, v]) => `${k}${v}`).join(' '));
  ok(peak(w) < 0.98, `${no}단계: 소리가 찢어짐 ${peak(w).toFixed(2)}`); ok(over < 0.03, `${no}단계: 소리가 너무 자주 눌림`); ok(ac.most <= 14, '효과음이 너무 많이 겹침'); ok(loops === LAYERS.filter((l) => all.title![l]).length, `곡이 바뀐 뒤 앞 곡이 남음 ${loops}`); wav(`놀이_${no}단계`, w);
}
{ // 켜고 끄기, 떠났다 돌아오기
  const g = boot(); g.app.pointer('down', 5, 795); g.app.pointer('up', 5, 795); await wait(); g.go(1.5); const tail = (s: number) => rms(Float32Array.from(g.out.slice(-s * SR))); ok(tail(0.5) > 0.01, '첫 화면 음악이 나오지 않음');
  g.app.toggleMusic(); g.go(1); ok(tail(0.3) < 0.001, '음악만 끄기가 안 됨'); g.sound.play('set'); g.go(0.1); ok(tail(0.1) > 0.005, '음악을 끄면 효과음도 안 남'); ok(g.app.save.music === false && g.app.save.sound, '음악 끄기가 저장되지 않음');
  g.app.toggleMusic(); g.go(1.5); ok(tail(0.5) > 0.01, '음악이 다시 켜지지 않음'); g.sound.hide(true); await wait(); g.go(0.5); ok(tail(0.4) === 0, '화면을 떠나도 소리가 남'); g.app.pointer('down', 5, 795); g.app.pointer('up', 5, 795); await wait(); ok(ac.state === 'suspended', '떠나 있는데 소리가 풀림');
  g.sound.hide(false); await wait(); g.go(0.6); ok(tail(0.4) > 0.01, '돌아와도 음악이 이어지지 않음'); g.app.toggleSound(); await wait(); g.go(0.6); ok(tail(0.4) === 0, '소리 끄기가 음악에 듣지 않음'); g.app.toggleSound(); await wait(); g.go(1.5); ok(tail(0.5) > 0.01, '소리를 다시 켜도 음악이 없음');
}
console.log(bad ? `문제 ${bad}건` : '소리 점검 통과', `(${((real()) / 1000).toFixed(0)}초)`); process.exit(bad ? 1 : 0);
