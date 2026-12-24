// 소리는 파일 없이 그때그때 만들어 낸다.
type Osc = OscillatorType;
/** 다섯 음 계단: 이어질수록 높아진다 */
const penta = (n: number) => 440 * 2 ** (([0, 2, 4, 7, 9][Math.max(0, n - 1) % 5] + 12 * Math.min(2, Math.floor(Math.max(0, n - 1) / 5))) / 12);
export class Sound {
  on = true;
  private ac: AudioContext | null = null;
  private out: GainNode | null = null;
  private last: Record<string, number> = {};
  /** 첫 손길에서 불러야 한다(브라우저 규칙) */
  unlock() {
    try {
      if (!this.ac) { const A = window.AudioContext || (window as any).webkitAudioContext; this.ac = new A(); this.out = this.ac.createGain(); this.out.gain.value = 0.5; this.out.connect(this.ac.destination); }
      if (this.ac.state === 'suspended') this.ac.resume().catch(() => {});
    } catch { this.ac = null; }
  }
  private tone(f0: number, f1: number, d: number, v: number, type: Osc = 'sine', at = 0) {
    if (!this.on || !this.ac || !this.out) return;
    const t = this.ac.currentTime + at, o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + d + 0.03);
  }
  private gate(k: string, ms: number) { const n = performance.now(); if (n - (this.last[k] || -1e9) < ms) return false; this.last[k] = n; return true; }
  play(k: string, v = 1) {
    if (!this.on || !this.ac) return;
    switch (k) {
      case 'tap': this.tone(520, 720, 0.07, 0.18); break;
      case 'draw': if (this.gate(k, 55)) this.tone(300 + v * 500, 340 + v * 520, 0.05, 0.05, 'triangle'); break;
      case 'bad': if (this.gate(k, 200)) this.tone(170, 120, 0.12, 0.16, 'square'); break;
      case 'set': this.tone(240, 520, 0.16, 0.2, 'triangle'); break;
      case 'graft': this.tone(420, 840, 0.14, 0.22, 'triangle'); this.tone(630, 1260, 0.14, 0.12, 'sine', 0.05); break;
      case 'spawn': if (this.gate(k, 70)) this.tone(330 + Math.random() * 120, 620, 0.09, 0.09); break;
      case 'hit': if (this.gate(k, 45)) this.tone(150 + Math.random() * 60, 70, 0.09, Math.min(0.28, 0.05 + v * 0.0012), 'triangle'); break;
      case 'thud': if (this.gate(k, 90)) this.tone(95, 40, 0.18, 0.3); break;
      case 'charge': if (this.gate(k, 120)) this.tone(200, 620, 0.42, 0.1, 'sawtooth'); break;
      case 'puff': if (this.gate(k, 150)) this.tone(160, 420, 0.3, 0.12, 'triangle'); break;
      case 'rock': this.tone(500, 90, 0.5, 0.14, 'triangle'); break;
      case 'crumble': for (let i = 0; i < 5; i++) this.tone(180 - i * 20, 50, 0.13, 0.16, 'square', i * 0.05); break;
      case 'gather': [392, 494, 587].forEach((f, i) => this.tone(f, f, 0.08, 0.13, 'square', i * 0.07)); break;
      case 'heave': this.tone(140, 260, 0.2, 0.26, 'triangle'); this.tone(210, 390, 0.2, 0.12, 'sawtooth', 0.02); break;
      case 'scatter': this.tone(500, 160, 0.3, 0.16, 'triangle'); break;
      case 'full': this.tone(660, 660, 0.09, 0.14); this.tone(880, 880, 0.14, 0.14, 'sine', 0.1); break;
      case 'yawn': this.tone(520, 300, 0.35, 0.22, 'triangle'); this.tone(300, 170, 0.6, 0.24, 'triangle', 0.32); break;
      case 'doze': if (this.gate(k, 60)) this.tone(700, 380, 0.22, 0.08); break;
      case 'pearl': this.tone(990, 990, 0.09, 0.16); this.tone(1480, 1480, 0.2, 0.16, 'sine', 0.08); break;
      case 'tick': this.tone(880, 860, 0.05, 0.1, 'square'); break;
      case 'pop': this.tone(900, 120, 0.16, 0.34); this.tone(300, 90, 0.5, 0.2, 'triangle', 0.1); break;
      // 숨은 방
      case 'door': [523, 587, 659, 784, 880, 1047, 1175].forEach((f, i) => this.tone(f, f * 1.01, 0.35, 0.13, 'sine', i * 0.075)); break;
      case 'note': this.tone(v, v, 0.42, 0.055, 'sine'); this.tone(v * 2, v * 2, 0.16, 0.014, 'triangle'); break;
      case 'thread': { const f = penta(v); this.tone(f, f, 0.16, 0.2, 'triangle'); this.tone(f * 2, f * 2, 0.22, 0.06, 'sine', 0.02); break; }
      case 'string': for (let i = 0; i < Math.min(6, v); i++) { const f = penta(v + i); this.tone(f, f, 0.14, 0.12, 'sine', 0.05 + i * 0.045); } break;
      case 'same': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f, 0.2, 0.13, 'triangle', 0.1 + i * 0.07)); break;
      case 'got': if (this.gate(k, 45)) this.tone(1320, 1760, 0.08, 0.07); break;
      case 'catch': if (this.gate(k, 35)) { const f = penta(Math.min(14, v)); this.tone(f, f, 0.15, 0.15, 'triangle'); } break;
      case 'chain': [659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.16, 0.14, 'triangle', i * 0.06)); break;
      case 'boing': if (this.gate(k, 70)) this.tone(260, 520, 0.1, 0.09); break;
      case 'end': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.3, 0.17, 'triangle', i * 0.11)); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.24, 0.2, 'triangle', i * 0.1)); break;
      case 'star': this.tone(880 + v * 180, 1320 + v * 180, 0.2, 0.2, 'triangle'); break;
    }
  }
}
