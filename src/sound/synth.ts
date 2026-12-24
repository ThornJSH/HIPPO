// 소리 재료. 악기, 타악기, 목소리를 모두 셈으로 만들어 파형(Float32Array)으로 돌려준다.
// 브라우저 기능을 쓰지 않아서 도구(tools/sound.ts)에서도 똑같은 파형을 뽑아 잴 수 있다.
export const SR = 24000;
export type Wave = Float32Array;
const TAU = Math.PI * 2;

/** 음 이름 → 진동수. c4가 가운데 도, 올림은 #, 내림은 b(예: bb4) */
export const midi = (s: string) => {
  const m = /^([a-g])(#|b)?(-?\d)$/.exec(s); if (!m) throw new Error('음 이름이 틀림: ' + s);
  return { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }[m[1] as 'c']! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
};
export const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

// 늘 같은 잡음
const NOISE = new Float32Array(1 << 15); { let s = 12345; for (let i = 0; i < NOISE.length; i++) { s = (Math.imul(s, 1103515245) + 12345) | 0; NOISE[i] = ((s >>> 8) & 0xffff) / 32768 - 1; } }
const len = (d: number) => Math.max(1, Math.round(d * SR));

/** 두드리면 울리다 잦아드는 소리: [배음 비율, 크기, 잦아드는 시간] */
export function modal(f: number, d: number, parts: [number, number, number][], thump = 0): Wave {
  const n = len(d), o = new Float32Array(n);
  for (const [k, a, dec] of parts) {
    const w = TAU * f * k / SR; if (w > 2.7) continue;
    const r = Math.exp(-1 / (dec * SR)), c = 2 * r * Math.cos(w), q = r * r; let y1 = a * Math.sin(w), y2 = 0;
    o[0] += 0; for (let i = 1; i < n; i++) { o[i] += y1; const y = c * y1 - q * y2; y2 = y1; y1 = y; }
  }
  if (thump) for (let i = 0, m = Math.min(n, len(0.012)); i < m; i++) o[i] += NOISE[i * 3 & 32767] * thump * (1 - i / m) ** 2;
  return ends(o, 0.001, Math.min(0.03, d / 4));
}
/** 시작과 끝이 툭 끊기지 않게 */
export function ends(o: Wave, a: number, b: number): Wave {
  const n = o.length, p = Math.min(n >> 1, len(a)), q = Math.min(n >> 1, len(b));
  for (let i = 0; i < p; i++) o[i] *= i / p; for (let i = 0; i < q; i++) o[n - 1 - i] *= i / q; return o;
}

const tables = new Map<string, Wave>();
/** 배음 모음을 한 바퀴 파형으로. 음이 높으면 배음을 줄여 지저분한 소리가 끼지 않게 한다 */
function table(name: string, amp: (k: number) => number, f: number): Wave {
  const top = Math.max(1, Math.min(40, Math.floor(9500 / f))), key = name + top; let t = tables.get(key);
  if (!t) { t = new Float32Array(1025); for (let k = 1; k <= top; k++) { const a = amp(k); if (a) for (let i = 0; i <= 1024; i++) t[i] += a * Math.sin(TAU * k * i / 1024); } let m = 0; for (const v of t) m = Math.max(m, Math.abs(v)); for (let i = 0; i <= 1024; i++) t[i] /= m; tables.set(key, t); }
  return t;
}
interface Blow { a: number; r: number; vib?: number; rate?: number; scoop?: number; breath?: number; fall?: number; /** 밝기가 지는 빠르기 */ dim?: number; hold?: number }
/** 부는 소리: 어두운 파형과 밝은 파형을 섞는다 */
function blow(f: number, d: number, dull: Wave, bright: Wave, o: Blow): Wave {
  const n = len(d + o.r), out = new Float32Array(n), A = o.a * SR, D = d * SR, R = o.r * SR, hold = o.hold ?? 0.75; let ph = 0;
  for (let i = 0; i < n; i++) {
    const s = i / SR, v = 1 + (o.vib || 0) * Math.sin(TAU * (o.rate || 5.5) * s) * Math.min(1, s * 4) - (o.scoop || 0) * Math.exp(-s * 28) - (o.fall || 0) * s;
    ph += f * v / SR * 1024; if (ph >= 1024) ph -= 1024; const j = ph | 0, u = ph - j;
    const e = i < A ? i / A : i < D ? hold + (1 - hold) * Math.exp(-(i - A) / SR * 6) : (hold + (1 - hold) * Math.exp(-(D - A) / SR * 6)) * Math.max(0, 1 - (i - D) / R) ** 2;
    const b = Math.min(1, e * (0.35 + 0.65 * Math.exp(-s * (o.dim ?? 2)))), x = dull[j] + (dull[j + 1] - dull[j]) * u, y = bright[j] + (bright[j + 1] - bright[j]) * u;
    out[i] = e * (x * (1 - b) + y * b) + (o.breath ? e * o.breath * (NOISE[i & 32767] - NOISE[(i + 32767) & 32767]) * 0.5 : 0);
  }
  return out;
}
const SAW = (k: number) => 1 / k, ODD = (k: number) => (k % 2 ? 1 / k ** 1.6 : 0), SOFT = (k: number) => 1 / k ** 2.4;

export type Inst = (f: number, d: number) => Wave;
/** 줄 튕기기 */
const string = (f: number, d: number, bright: number, damp: number): Wave => {
  const n = len(d), o = new Float32Array(n), P = SR / f, N = Math.floor(P - 0.5), fr = P - 0.5 - N, buf = new Float32Array(N + 1); let l = 0;
  for (let i = 0; i <= N; i++) { l += (NOISE[(i * 7 + 91) & 32767] - l) * bright; buf[i] = l; }
  let m = 0; for (const v of buf) m += v; m /= N + 1; let pk = 0; for (let i = 0; i <= N; i++) { buf[i] -= m; pk = Math.max(pk, Math.abs(buf[i])); }
  let w = 0, last = 0; const g = Math.exp(-1 / (damp * f));
  for (let i = 0; i < n; i++) { const a = buf[w], b = buf[(w + 1) % (N + 1)], x = a + (b - a) * (1 - fr); o[i] = x / pk; const y = g * (x + last) * 0.5; last = x; buf[w] = y; w = (w + 1) % (N + 1); }
  return ends(o, 0.001, Math.min(0.04, d / 3));
};
export const INST: Record<string, Inst> = {
  marimba: (f, d) => modal(f, Math.max(0.3, Math.min(0.7, d + 0.3)), [[1, 0.8, 0.16], [3.93, 0.22, 0.045], [9.2, 0.08, 0.018]], 0.12),
  kalimba: (f, d) => modal(f, Math.max(0.5, Math.min(1.1, d + 0.5)), [[1, 0.75, 0.3], [2.01, 0.12, 0.2], [5.4, 0.16, 0.05], [8.9, 0.07, 0.02]], 0.16),
  box: (f, d) => modal(f, Math.max(0.7, Math.min(1.4, d + 0.7)), [[1, 0.6, 0.42], [2, 0.22, 0.3], [3.01, 0.16, 0.16], [6.3, 0.1, 0.05]], 0.05),
  bell: (f, d) => modal(f, Math.max(0.8, Math.min(1.5, d + 0.9)), [[0.5, 0.12, 0.5], [1, 0.55, 0.45], [2.76, 0.2, 0.2], [5.4, 0.12, 0.08]], 0.04),
  pluck: (f, d) => string(f, Math.max(0.35, Math.min(1.1, d + 0.35)), 0.55, 0.3),
  oud: (f, d) => string(f, Math.max(0.3, Math.min(0.9, d + 0.25)), 0.85, 0.2),
  pizz: (f) => modal(f, 0.34, [[1, 0.7, 0.09], [2, 0.35, 0.06], [3, 0.2, 0.04], [4, 0.12, 0.03]], 0.2),
  whistle: (f, d) => blow(f, d * 0.92, table('sine', (k) => (k === 1 ? 1 : 0), f), table('wh', (k) => (k === 1 ? 1 : k === 2 ? 0.16 : k === 3 ? 0.05 : 0), f), { a: 0.035, r: 0.07, vib: 0.007, rate: 5.6, scoop: 0.05, breath: 0.05, hold: 0.85 }),
  flute: (f, d) => blow(f, d * 0.95, table('sine', (k) => (k === 1 ? 1 : 0), f), table('fl', (k) => [0, 1, 0.42, 0.22, 0.07, 0.03][k] || 0, f), { a: 0.05, r: 0.09, vib: 0.006, rate: 5, scoop: 0.02, breath: 0.12, hold: 0.85 }),
  tuba: (f, d) => blow(f, Math.min(d, 0.42) * 0.85, table('soft', SOFT, f), table('tb', (k) => [0, 1, 0.95, 0.8, 0.55, 0.38, 0.25, 0.16, 0.1, 0.06][k] || 0, f), { a: 0.025, r: 0.07, scoop: 0.05, hold: 0.7, dim: 3 }),
  brass: (f, d) => blow(f, d * 0.88, table('soft', SOFT, f), table('br', (k) => SAW(k) * Math.min(1, 14 / k / 2), f), { a: 0.03, r: 0.06, vib: 0.004, scoop: 0.03, hold: 0.7, dim: 1.2 }),
  spic: (f) => blow(f, 0.06, table('odd', ODD, f), table('saw', SAW, f), { a: 0.008, r: 0.09, hold: 0.6, dim: 6 }),
  bass: (f, d) => blow(f, Math.min(0.5, d) * 0.9, table('soft', SOFT, f), table('bs', (k) => [0, 1, 0.7, 0.45, 0.3, 0.16, 0.08][k] || 0, f), { a: 0.008, r: 0.06, hold: 0.55, dim: 5 }),
  pad: (f, d) => { const a = blow(f * 1.003, d, table('soft', SOFT, f), table('odd', ODD, f), { a: Math.min(0.35, d / 3), r: 0.35, vib: 0.002, rate: 4, hold: 1, dim: 1 }), b = blow(f * 0.997, d, table('soft', SOFT, f), table('odd', ODD, f), { a: Math.min(0.35, d / 3), r: 0.35, hold: 1, dim: 1 }); for (let i = 0; i < a.length; i++) a[i] = (a[i] + b[i]) * 0.5; return a; },
};

/** 잡음을 [lo, hi] 사이만 남긴다 */
export function hiss(d: number, lo: number, hi: number, dec: number, at = 0): Wave {
  const n = len(d), o = new Float32Array(n), a = 1 - Math.exp(-TAU * hi / SR), b = 1 - Math.exp(-TAU * lo / SR); let x = 0, y = 0, x2 = 0;
  for (let i = 0; i < n; i++) { x += (NOISE[(i + at) & 32767] - x) * a; x2 += (x - x2) * a; y += (x2 - y) * b; o[i] = (x2 - y) * Math.exp(-i / SR / dec) * 1.6; }
  return ends(o, 0.001, Math.min(0.02, d / 4));
}
export type Shape = 'sine' | 'tri' | 'soft' | 'saw';
const TAB: Record<Shape, () => Wave> = { sine: () => table('sine', (k) => (k === 1 ? 1 : 0), 900), tri: () => table('odd', ODD, 900), soft: () => table('soft', SOFT, 900), saw: () => table('saw', SAW, 700) };
/** 높낮이가 미끄러지는 소리. 진동수는 [시간 비율, 값]을 잇고, 크기는 a초 동안 커졌다가 스러진다 */
export function slide(d: number, path: [number, number][], shape: Shape = 'sine', o: { a?: number; pow?: number; vib?: number; rate?: number; trem?: number; hold?: number } = {}): Wave {
  const n = len(d), out = new Float32Array(n), t = TAB[shape](), a = (o.a ?? 0.008) * SR; let ph = 0, k = 0;
  for (let i = 0; i < n; i++) {
    const q = i / n; while (k < path.length - 2 && q > path[k + 1][0]) k++;
    const [p0, f0] = path[k], [p1, f1] = path[k + 1], u = Math.max(0, Math.min(1, (q - p0) / (p1 - p0 || 1))), f = f0 * (f1 / f0) ** u * (1 + (o.vib || 0) * Math.sin(TAU * (o.rate || 7) * i / SR));
    ph += f / SR * 1024; ph -= 1024 * Math.floor(ph / 1024); const j = ph | 0, h = o.hold ?? 0, e = q < h ? 1 : (1 - (q - h) / (1 - h)) ** (o.pow ?? 1.6);
    out[i] = (t[j] + (t[j + 1] - t[j]) * (ph - j)) * Math.min(1, i / a) * e * (1 - (o.trem || 0) * (0.5 + 0.5 * Math.sin(TAU * (o.rate || 7) * i / SR)));
  }
  return ends(out, 0.001, 0.01);
}
/** 여러 소리를 시간에 맞춰 섞는다: [파형, 시작(초), 크기] */
export function mix(list: [Wave, number, number][]): Wave {
  let n = 0; for (const [w, at] of list) n = Math.max(n, len(at) + w.length); const o = new Float32Array(n);
  for (const [w, at, g] of list) { const s = at > 0 ? len(at) : 0; for (let i = 0; i < w.length; i++) o[s + i] += w[i] * g; } return o;
}
/** 가장 큰 곳이 v가 되게 */
export function level(o: Wave, v: number): Wave { let m = 1e-6; for (const x of o) m = Math.max(m, Math.abs(x)); for (let i = 0; i < o.length; i++) o[i] *= v / m; return o; }

// ───── 목소리: 목청 파형을 입 모양(울림 세 곳)으로 거른다
const VOWEL: Record<string, [number, number, number, number]> = { // 울림 자리 셋과 크기
  a: [850, 1300, 2700, 1], eo: [620, 1050, 2600, 0.95], o: [470, 820, 2500, 0.85], u: [340, 780, 2300, 0.7], eu: [380, 1400, 2400, 0.7], i: [310, 2250, 3000, 0.7], e: [540, 1850, 2600, 0.9], m: [260, 950, 2200, 0.32], ng: [280, 1150, 2300, 0.36], '-': [500, 1500, 2500, 0],
};
export interface Say { /** [소리, 길이(초), 끝 높이(Hz)] */ s: [string, number, number][]; f0: number; /** 입 크기: 클수록 어린 목소리 */ size?: number; breath?: number; rough?: number; vib?: number }
export function voice(o: Say): Wave {
  const size = o.size ?? 1, tot = o.s.reduce((a, q) => a + q[1], 0), n = len(tot), out = new Float32Array(n), st = [[0, 0], [0, 0], [0, 0]]; let ph = 0, i = 0, prev = VOWEL[o.s[0][0]] || VOWEL['-'], f = o.f0, tilt = 0, amp = 0;
  const saw = table('saw', SAW, 380), Q = [6, 9, 11], G = [1, 0.62, 0.3];
  for (const [name, d, f1] of o.s) {
    const cur = VOWEL[name] || VOWEL['-'], m = len(d), from = f, glide = Math.min(m, len(0.07));
    for (let k = 0; k < m && i < n; k++, i++) {
      const u = Math.min(1, k / glide), e = u * u * (3 - 2 * u); f = from + (f1 - from) * k / m; const s = i / SR, w = f * (1 + (o.vib || 0) * Math.sin(TAU * 6 * s));
      ph += w / SR * 1024; if (ph >= 1024) ph -= 1024; const j = ph | 0; amp += ((prev[3] + (cur[3] - prev[3]) * e) - amp) * 0.004;
      let x = saw[j] + (saw[j + 1] - saw[j]) * (ph - j); x = x * (1 - (o.rough || 0) * (0.5 + 0.5 * Math.sin(TAU * 31 * s))) + NOISE[(i * 5) & 32767] * (o.breath ?? 0.06); tilt += (x - tilt) * 0.55; let y = 0;
      for (let b = 0; b < 3; b++) { // 울림 하나
        const F = Math.min(9000, (prev[b] + (cur[b] - prev[b]) * e) * size), g = 2 * Math.sin(Math.PI * F / SR / 1), q = 1 / Q[b], z = st[b]; for (let r = 0; r < 2; r++) { const G2 = g / 2, h = tilt - z[0] - q * z[1]; z[1] += G2 * h; z[0] += G2 * z[1]; } y += z[1] * G[b];
      }
      out[i] = y * amp;
    }
    prev = cur; f = f1;
  }
  return ends(level(out, 1), 0.012, 0.05);
}

// ───── 타악기
export const DRUM: Record<string, () => Wave> = {
  kick: () => mix([[slide(0.2, [[0, 170], [0.25, 72], [1, 46]], 'sine', { a: 0.002, pow: 1.5 }), 0, 0.9], [hiss(0.02, 300, 3000, 0.005), 0, 0.35]]),
  snare: () => mix([[hiss(0.16, 900, 7000, 0.045), 0, 0.9], [slide(0.09, [[0, 260], [1, 170]], 'tri', { a: 0.001 }), 0, 0.5]]),
  clap: () => mix([[hiss(0.03, 900, 4200, 0.008, 50), 0, 0.7], [hiss(0.03, 900, 4200, 0.008, 900), 0.012, 0.7], [hiss(0.14, 900, 4200, 0.04, 1700), 0.024, 0.9]]),
  hat: () => hiss(0.05, 6000, 11000, 0.012, 300),
  open: () => hiss(0.2, 5500, 11000, 0.06, 700),
  shake: () => ends(hiss(0.07, 3800, 9500, 0.03, 5000), 0.018, 0.02),
  block: () => modal(1050, 0.1, [[1, 0.8, 0.02], [1.51, 0.4, 0.013]], 0.2),
  block2: () => modal(760, 0.12, [[1, 0.8, 0.024], [1.51, 0.4, 0.015]], 0.2),
  tom: () => mix([[slide(0.26, [[0, 210], [0.3, 140], [1, 105]], 'soft', { a: 0.002 }), 0, 0.9], [hiss(0.03, 200, 2500, 0.01), 0, 0.3]]),
  tom2: () => mix([[slide(0.22, [[0, 310], [0.3, 215], [1, 170]], 'soft', { a: 0.002 }), 0, 0.9], [hiss(0.03, 300, 3000, 0.01), 0, 0.3]]),
  dum: () => mix([[modal(98, 0.34, [[1, 0.8, 0.11], [2.3, 0.3, 0.06], [3.6, 0.2, 0.03]], 0.2), 0, 1], [hiss(0.03, 200, 1500, 0.01), 0, 0.2]]),
  tek: () => mix([[modal(520, 0.1, [[1, 0.4, 0.02], [2.4, 0.4, 0.014], [4.1, 0.3, 0.009]], 0.5), 0, 0.9], [hiss(0.05, 1800, 7000, 0.014), 0, 0.4]]),
  drop: () => slide(0.09, [[0, 420], [1, 1500]], 'sine', { a: 0.004, pow: 1.1 }), // 물방울
  drop2: () => slide(0.11, [[0, 300], [1, 980]], 'sine', { a: 0.004, pow: 1.1 }),
  bubble: () => mix([[slide(0.07, [[0, 340], [1, 900]], 'sine'), 0, 0.8], [slide(0.07, [[0, 460], [1, 1250]], 'sine'), 0.07, 0.6], [slide(0.08, [[0, 600], [1, 1650]], 'sine'), 0.15, 0.5]]),
};
