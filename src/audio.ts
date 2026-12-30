// 소리 틀기. 파형은 src/sound/가 미리 굽고, 여기서는 틀고, 섞고, 상황에 맞춰 바꾼다. 소리 파일은 쓰지 않는다.
//  음악: 층(반주, 가락, 장단, 위급, 영차)을 한꺼번에 같은 때 틀어 두고 크기만 바꾼다. 그래서 언제 바꿔도 박자가 맞는다.
import { bakeFx, FX, step5 } from './sound/fx.ts';
import { bake, LAYERS, THEMES } from './sound/music.ts';
import type { Baked, Layer, ThemeId } from './sound/music.ts';
import { SR } from './sound/synth.ts';
import type { Wave } from './sound/synth.ts';

/** 놀이 상황. run 막는 중, danger 위급(0~1), crew 피라니아가 힘을 합치는 중, slow 느린 화면(0~1), sleepy 하품하는 중, hush 결과 화면, lost 짐 */
export interface Mood { run: boolean; danger: number; crew: boolean; slow: boolean; sleepy: boolean; hush: boolean; lost: boolean }
export const CALM: Mood = { run: false, danger: 0, crew: false, slow: false, sleepy: false, hush: false, lost: false };
/** 층마다의 크기, 빠르기, 먹먹함(걸러 낼 높이 Hz) */
export function blend(m: Mood): { v: Record<Layer, number>; all: number; rate: number; cut: number } {
  const d = m.run ? m.danger : 0;
  return {
    v: { base: 1, lead: m.crew ? 0.45 : m.run ? 0.9 : 1, beat: m.run ? 1 : 0, tense: d * (m.crew ? 0.5 : 1), crew: m.crew ? 1 : 0 },
    all: m.lost ? 0 : m.hush ? 0.4 : 1,
    rate: m.lost ? 0.55 : m.slow ? 0.72 : m.sleepy ? 0.86 : 1 + 0.06 * Math.max(0, d - 0.8) * 5, // 아주 위급하면 조금 빨라진다
    cut: m.sleepy ? 650 : m.slow ? 1500 : 11000,
  };
}
export const MUSIC = 0.62, EFFECT = 0.62, VOICES = 14;

interface Deck { id: ThemeId; bus: GainNode; src: AudioBufferSourceNode[]; vol: Partial<Record<Layer, GainNode>> }
export class Sound {
  private _on = true; private _music = true;
  private ac: AudioContext | null = null;
  private fx!: GainNode; private bus!: GainNode; private low!: BiquadFilterNode;
  private last: Record<string, number> = {};
  private bank: Record<string, AudioBuffer[]> = {}; private raw: Record<string, Wave[]> = {}; private todo = Object.keys(FX);
  private live: { end: number; low: boolean }[] = [];
  private baked: Partial<Record<ThemeId, Baked>> = {}; private oven: { id: ThemeId; g: Generator<void, Baked> } | null = null;
  private want: ThemeId | null = null; private deck: Deck | null = null; private mood: Mood = { ...CALM }; private key = ''; private away = false;
  private run = 0; private runAt = 0; private woke = -1e9;

  get on() { return this._on; } set on(v: boolean) { if (this._on !== v) { this._on = v; this.settle(); } }
  get music() { return this._music; } set music(v: boolean) { if (this._music !== v) { this._music = v; this.settle(); } }

  /** 첫 손길에서 불러야 한다(브라우저 규칙) */
  unlock() {
    if (!this._on || this.away) return;
    try {
      if (!this.ac) {
        const A = window.AudioContext || (window as any).webkitAudioContext, ac: AudioContext = new A(); this.ac = ac;
        const cap = ac.createDynamicsCompressor(); cap.threshold.value = -9; cap.knee.value = 8; cap.ratio.value = 12; cap.attack.value = 0.003; cap.release.value = 0.16; cap.connect(ac.destination); // 한꺼번에 울려도 찢어지지 않게
        this.fx = ac.createGain(); this.fx.gain.value = EFFECT; this.fx.connect(cap);
        this.low = ac.createBiquadFilter(); this.low.type = 'lowpass'; this.low.frequency.value = 11000; this.low.Q.value = 0.4;
        this.bus = ac.createGain(); this.bus.gain.value = MUSIC; this.bus.connect(this.low); this.low.connect(cap);
      }
      if (this.ac.state !== 'running') { this.woke = performance.now(); this.ac.resume().catch(() => {}); }
    } catch { this.ac = null; }
  }
  /** 소리를 켜고 끌 때, 화면을 떠나고 돌아올 때 */
  private settle() {
    const ac = this.ac; if (!this._on || !this._music) this.stop();
    if (!ac) return;
    if (!this._on || this.away) ac.suspend().catch(() => {}); else ac.resume().catch(() => {});
  }
  /** 다른 앱이나 탭으로 가면 멈추고, 돌아오면 이어 튼다 */
  hide(away: boolean) { this.away = away; this.settle(); }

  // ───── 굽기: 그리기 사이사이에 조금씩 한다
  work(ms = 3) {
    if (!this._on) return; const t0 = performance.now();
    while (performance.now() - t0 < ms) {
      if (this.todo.length) { this.raw[this.todo[0]] ??= bakeFx(this.todo[0]); this.todo.shift(); continue; }
      const id = this.want; if (!id || !this._music) return;
      if (this.baked[id]) { if (this.ac && this.ac.state === 'running' && this.deck?.id !== id) this.start(id); return; }
      if (this.oven?.id !== id) this.oven = { id, g: bake(THEMES[id]) };
      const r = this.oven.g.next(); if (r.done) { const keep = this.deck?.id; for (const k in this.baked) if (k !== keep && k !== 'title') delete this.baked[k as ThemeId]; this.baked[id] = r.value; this.oven = null; } // 기억 자리를 아끼려고 두세 곡만 들고 있는다
    }
  }
  private buffer(w: Wave) { const b = this.ac!.createBuffer(1, w.length, SR); b.getChannelData(0).set(w); return b; }

  // ───── 음악
  theme(id: ThemeId | null) { if (id === this.want) return; this.want = id; if (!id) this.stop(); }
  private start(id: ThemeId) {
    const ac = this.ac!, w = this.baked[id]!, bus = ac.createGain(), at = ac.currentTime + 0.08, m = blend(this.mood), deck: Deck = { id, bus, src: [], vol: {} };
    this.stop(0.5); bus.gain.setValueAtTime(0.0001, at); bus.gain.linearRampToValueAtTime(1, at + 0.5); bus.connect(this.bus);
    for (const l of LAYERS) if (w[l]) {
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = this.buffer(w[l]!); s.loop = true; s.playbackRate.value = m.rate; g.gain.value = m.v[l];
      s.connect(g); g.connect(bus); s.start(at); deck.src.push(s); deck.vol[l] = g;
    }
    this.deck = deck; this.key = '';
  }
  private stop(fade = 0.12) {
    const d = this.deck; if (!d || !this.ac) return; this.deck = null; const t = this.ac.currentTime;
    d.bus.gain.cancelScheduledValues(t); d.bus.gain.setValueAtTime(1, t); d.bus.gain.linearRampToValueAtTime(0.0001, t + fade);
    for (const s of d.src) { s.stop(t + fade + 0.05); s.onended = () => { try { s.disconnect(); d.bus.disconnect(); } catch { /* 이미 끊김 */ } }; }
  }
  /** 상황이 바뀔 때만 손댄다 */
  feel(m: Mood) {
    const q = { ...m, danger: Math.round(m.danger * 5) / 5 }, key = JSON.stringify(q); this.mood = q; if (key === this.key || !this.deck || !this.ac) return; this.key = key;
    const b = blend(q), t = this.ac.currentTime, to = (p: AudioParam, v: number, c: number) => p.setTargetAtTime(v, t, c);
    for (const l of LAYERS) { const g = this.deck.vol[l]; if (g) to(g.gain, b.v[l], l === 'crew' ? 0.06 : 0.18); }
    to(this.bus.gain, MUSIC * b.all, q.lost ? 0.22 : 0.12); to(this.low.frequency, b.cut, 0.12); for (const s of this.deck.src) to(s.playbackRate, b.rate, q.lost ? 0.25 : 0.09);
  }

  // ───── 효과음
  play(k: string, v = 1) {
    const f = FX[k], ac = this.ac; if (!f || !this._on || !ac || this.away) return;
    const now = performance.now(); if (ac.state !== 'running' && now - this.woke > 400) return; // 막 풀리는 중이면 첫 단추 소리는 걸어 둔다
    if (f.gap && now - (this.last[k] ?? -1e9) < f.gap) return; this.last[k] = now;
    const t = ac.currentTime; this.live = this.live.filter((q) => q.end > t);
    if (this.live.length >= (f.low ? VOICES - 6 : VOICES)) return; // 너무 많이 겹치면 작은 소리부터 뺀다
    const b = (this.bank[k] ||= (this.raw[k] ??= bakeFx(k)).map((w) => this.buffer(w)))[Math.floor(Math.random() * FX[k].make.length)];
    const s = ac.createBufferSource(), g = ac.createGain(), p = pitch(k, v, this.count(k, now)); s.buffer = b;
    s.playbackRate.value = 2 ** ((p + (f.tuned && this._music && this.deck ? THEMES[this.deck.id].key : 0) + (f.wild ? (Math.random() * 2 - 1) * f.wild : 0)) / 12);
    g.gain.value = f.g * loud(k, v); s.connect(g); g.connect(this.fx); s.start(); s.onended = () => { s.disconnect(); g.disconnect(); };
    this.live.push({ end: t + b.duration / s.playbackRate.value, low: !!f.low });
  }
  /** 잠들거나 깨어나는 소리는 잇달을수록 음이 옮겨 간다 */
  private count(k: string, now: number) { if (k !== 'doze' && k !== 'wake') return 0; this.run = now - this.runAt < 500 ? this.run + 1 : 0; this.runAt = now; return this.run; }
}
/** 부르는 쪽이 준 값에 따라 올리거나 내릴 반음 수 */
export function pitch(k: string, v: number, run = 0): number {
  switch (k) {
    case 'draw': return step5(Math.round((1 - v) * 12) - 2);
    case 'thread': return step5(Math.min(12, v - 1));
    case 'bub': case 'glow': case 'fire': return step5(v % 11);
    case 'catch': return step5(Math.min(12, v - 1));
    case 'star': return step5([0, 2, 5][v] ?? 0);
    case 'doze': return step5(5 - Math.min(9, run));
    case 'wake': return step5(Math.min(6, run));
    default: return 0;
  }
}
/** 세게 부딪칠수록 크게 */
export const loud = (k: string, v: number) => (k === 'hit' ? Math.min(1, 0.3 + v * 0.004) : k === 'thud' ? Math.min(1, 0.4 + v * 0.0006) : 1);
