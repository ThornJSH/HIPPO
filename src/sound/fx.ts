// 효과음 모음. 하마는 옹알이, 피라니아는 우물우물하는 목소리로, 덩굴은 튕기는 줄 소리로 통일했다.
// 음이 있는 소리는 모두 도(C) 기준 다섯 음으로 만들고, 틀 때 배경음악의 으뜸음에 맞춰 올리거나 내린다.
import { DRUM, hiss, hz, INST, level, midi, mix, modal, slide, voice } from './synth.ts';
import type { Wave } from './synth.ts';

export interface Fx {
  /** 갈래(하나를 골라 튼다) */ make: (() => Wave)[];
  /** 크기 */ g: number;
  /** 이만큼(ms) 안에 다시 부르면 건너뛴다 */ gap?: number;
  /** 음이 있어서 배경음악에 맞출지 */ tuned?: boolean;
  /** 부를 때마다 달라지는 높낮이 폭(반음) */ wild?: number;
  /** 소리가 많이 겹칠 때 양보하는가 */ low?: boolean;
  /** 듣는 화면에 적는 이름 */ name: string;
}
const n = (s: string) => hz(midi(s));
/** 다섯 음 계단 */
export const step5 = (k: number) => [0, 2, 4, 7, 9][((k % 5) + 5) % 5] + 12 * Math.floor(k / 5);
const run = (inst: string, notes: string[], gap: number, g = 0.6, d = 0.12): Wave => mix(notes.map((s, i) => [INST[inst](n(s), d), i * gap, g]));

export const FX: Record<string, Fx> = {
  // ───── 손과 덩굴
  tap: { name: '단추', g: 0.3, make: [() => mix([[DRUM.drop(), 0, 0.8], [DRUM.block(), 0, 0.3]])] },
  draw: { name: '선 긋기', g: 0.14, gap: 70, tuned: true, low: true, make: [() => INST.pluck(n('c5'), 0.02)] }, // 그을수록 음이 올라간다
  bad: { name: '그을 수 없음', g: 0.26, gap: 260, make: [() => mix([[slide(0.11, [[0, 210], [1, 150]], 'tri'), 0, 0.8], [slide(0.14, [[0, 170], [1, 105]], 'tri'), 0.1, 0.8]])] },
  set: { name: '선 놓기', g: 0.42, tuned: true, make: [() => mix([[INST.pluck(n('g3'), 0.3), 0, 0.7], [INST.pluck(n('c4'), 0.3), 0.045, 0.7], [INST.pluck(n('g4'), 0.3), 0.09, 0.6], [slide(0.16, [[0, 180], [0.4, 520], [1, 330]], 'sine', { vib: 0.12, rate: 26 }), 0.02, 0.4]])] },
  graft: { name: '접붙기', g: 0.42, tuned: true, make: [() => mix([[slide(0.09, [[0, 300], [1, 1300]], 'sine'), 0, 0.7], [run('pluck', ['e4', 'a4', 'c5', 'e5'], 0.045), 0.05, 0.8], [DRUM.block(), 0.05, 0.4]])] },
  pearl: { name: '진주', g: 0.4, tuned: true, make: [() => run('box', ['g5', 'c6', 'e6', 'g6'], 0.07, 0.6, 0.4)] },
  // ───── 피라니아
  spawn: { name: '피라니아 나옴', g: 0.2, gap: 90, wild: 5, low: true, make: [() => mix([[DRUM.drop(), 0, 0.8], [voice({ s: [['u', 0.05, 430], ['i', 0.06, 560]], f0: 380, size: 1.5, breath: 0.02 }), 0.02, 0.35]]), () => DRUM.bubble(), () => mix([[DRUM.drop2(), 0, 0.8], [DRUM.drop(), 0.07, 0.5]])] },
  hit: { name: '덩굴에 부딪힘', g: 0.3, gap: 75, wild: 3, low: true, make: [
    () => mix([[INST.pizz(n('c4'), 0.1), 0, 0.8], [slide(0.1, [[0, 260], [0.3, 170], [1, 230]], 'sine', { vib: 0.1, rate: 30 }), 0, 0.5]]),
    () => mix([[INST.pizz(n('g3'), 0.1), 0, 0.8], [DRUM.block2(), 0, 0.35]]),
    () => mix([[INST.pizz(n('e4'), 0.1), 0, 0.6], [modal(2100, 0.05, [[1, 0.7, 0.008], [1.6, 0.4, 0.006]], 0.4), 0, 0.5], [modal(1800, 0.05, [[1, 0.7, 0.008], [1.6, 0.4, 0.006]], 0.4), 0.055, 0.5]]), // 이빨 딱딱
  ] },
  charge: { name: '돌진 준비', g: 0.34, gap: 160, wild: 1.5, make: [() => mix([[voice({ s: [['eu', 0.3, 190], ['a', 0.2, 420]], f0: 110, size: 1.05, rough: 0.8, breath: 0.12 }), 0, 0.8], [slide(0.5, [[0, 300], [0.6, 620], [1, 1500]], 'tri', { hold: 0.8, vib: 0.03, rate: 22 }), 0, 0.22]])] },
  puff: { name: '복어 부풀기', g: 0.32, gap: 180, wild: 2, make: [() => mix([[slide(0.34, [[0, 240], [0.8, 620], [1, 680]], 'tri', { hold: 0.7, trem: 0.7, rate: 24 }), 0, 0.7], [voice({ s: [['u', 0.12, 330]], f0: 250, size: 1.2 }), 0.33, 0.5], [hiss(0.3, 700, 2600, 0.2), 0, 0.2]])] },
  spot: { name: '빈틈을 노려봄', g: 0.34, gap: 240, wild: 1.5, make: [() => mix([[voice({ s: [['i', 0.05, 470], ['-', 0.03, 440], ['i', 0.05, 520], ['-', 0.03, 480], ['i', 0.08, 430]], f0: 420, size: 1.4, breath: 0.12 }), 0, 0.7], [modal(2600, 0.3, [[1, 0.5, 0.09], [1.5, 0.3, 0.05]]), 0.02, 0.35]])] }, // 히히히
  dive: { name: '확 달려듦', g: 0.32, gap: 160, wild: 2, make: [() => mix([[hiss(0.28, 500, 3800, 0.12), 0, 0.7], [slide(0.26, [[0, 1100], [1, 260]], 'tri', { a: 0.02 }), 0, 0.45]])] },
  resist: { name: '하품을 버팀', g: 0.3, gap: 130, wild: 3, make: [() => voice({ s: [['eu', 0.05, 330], ['ng', 0.1, 250]], f0: 380, size: 1.35, breath: 0.15 }), () => voice({ s: [['a', 0.05, 420], ['ng', 0.09, 330]], f0: 330, size: 1.4, breath: 0.1 })] }, // 흥!
  doze: { name: '피라니아 잠듦', g: 0.24, gap: 65, tuned: true, make: [() => mix([[INST.kalimba(n('c5'), 0.1), 0, 0.7], [slide(0.2, [[0, 700], [1, 300]], 'sine', { a: 0.04 }), 0.02, 0.3]])] }, // 잇달아 잠들면 음이 계단처럼 내려간다
  snore: { name: '코 고는 소리', g: 0.2, gap: 700, wild: 2, low: true, make: [() => mix([[hiss(0.3, 300, 1500, 0.3), 0, 0.4], [voice({ s: [['eu', 0.24, 105]], f0: 125, size: 1.1, rough: 0.9, breath: 0.3 }), 0, 0.5], [slide(0.34, [[0, 1250], [0.4, 1500], [1, 800]], 'sine', { a: 0.05 }), 0.3, 0.22]])] },
  wake: { name: '피라니아 깨어남', g: 0.3, gap: 75, tuned: true, make: [() => mix([[INST.marimba(n('c5'), 0.05), 0, 0.6], [INST.marimba(n('g5'), 0.05), 0.05, 0.6], [voice({ s: [['a', 0.06, 620], ['ng', 0.04, 560]], f0: 420, size: 1.45 }), 0.03, 0.3]])] }, // 앗!
  // ───── 협동 들어올리기
  gather: { name: '모여라', g: 0.42, tuned: true, make: [() => mix([[run('brass', ['g4', 'g4', 'c5'], 0.11, 0.6, 0.1), 0, 0.7], [DRUM.tom2(), 0, 0.5], [DRUM.tom2(), 0.11, 0.5], [DRUM.tom(), 0.22, 0.7]])] },
  heave: { name: '영차', g: 0.55, tuned: true, make: [() => { // 셋이 입을 모아 "영-차!"
    const say = (f: number, z: number) => voice({ s: [['i', 0.035, f * 1.05], ['eo', 0.1, f * 1.1], ['ng', 0.07, f * 1.05], ['-', 0.05, f * 1.3], ['a', 0.17, f * 1.05]], f0: f * 0.92, size: z, breath: 0.08 });
    return mix([[say(165, 1.1), 0, 0.42], [say(262, 1.25), 0.012, 0.42], [say(330, 1.38), 0.022, 0.32], [hiss(0.07, 2600, 7500, 0.03), 0.205, 0.5], [DRUM.tom(), 0, 0.6], [DRUM.kick(), 0.25, 0.7]]);
  }] },
  scatter: { name: '우르르 흩어짐', g: 0.36, tuned: true, make: [() => mix([[run('marimba', ['c6', 'a5', 'g5', 'e5', 'd5', 'c5', 'a4', 'g4'], 0.045, 0.5, 0.05), 0, 0.8], [voice({ s: [['eo', 0.1, 420], ['eo', 0.2, 220]], f0: 380, size: 1.4, vib: 0.08 }), 0.03, 0.4]])] },
  // ───── 끊어지는 덩굴
  gnaw: { name: '갉작갉작', g: 0.26, gap: 150, wild: 3, low: true, make: [() => mix([0, 0.06, 0.12].map((t) => [modal(1500 + t * 1800, 0.05, [[1, 0.7, 0.01], [1.7, 0.4, 0.007]], 0.5), t, 0.7]))] },
  fray: { name: '덩굴이 해짐', g: 0.32, gap: 260, wild: 2, make: [() => mix([[slide(0.22, [[0, 190], [0.5, 260], [1, 170]], 'tri', { trem: 0.8, rate: 34 }), 0, 0.6], [hiss(0.09, 1500, 5000, 0.02), 0.08, 0.5]])] },
  snap: { name: '덩굴이 툭 끊어짐', g: 0.55, gap: 120, make: [() => mix([[hiss(0.05, 900, 7000, 0.01), 0, 0.9], [INST.pluck(n('g3'), 0.12), 0, 0.8], [slide(0.28, [[0, 620], [0.4, 240], [1, 130]], 'tri', { vib: 0.08, rate: 22 }), 0.02, 0.6], [DRUM.block2(), 0, 0.6]])] },
  // ───── 하마
  full: { name: '하품이 참', g: 0.36, tuned: true, make: [() => mix([[INST.bell(n('g5'), 0.2), 0, 0.6], [INST.bell(n('c6'), 0.3), 0.1, 0.6], [voice({ s: [['a', 0.1, 340], ['m', 0.08, 300]], f0: 300, size: 1.2 }), 0.05, 0.25]])] },
  yawn: { name: '하아암', g: 0.6, make: [() => mix([[voice({ s: [['a', 0.22, 430], ['a', 0.42, 250], ['eo', 0.2, 205], ['m', 0.22, 180]], f0: 300, size: 1.18, breath: 0.16, vib: 0.018 }), 0.06, 0.8], [hiss(0.34, 500, 3000, 0.12), 0, 0.22]])] },
  thud: { name: '하마가 쿵', g: 0.42, gap: 130, wild: 2, make: [() => mix([[DRUM.kick(), 0, 0.8], [slide(0.16, [[0, 150], [1, 88]], 'soft'), 0, 0.5]])] },
  eek: { name: '하마가 놀람', g: 0.3, gap: 1800, wild: 2, make: [() => voice({ s: [['u', 0.06, 520], ['i', 0.13, 600]], f0: 380, size: 1.25, vib: 0.05 }), () => voice({ s: [['eu', 0.07, 430], ['a', 0.1, 520]], f0: 340, size: 1.25, vib: 0.05 })] },
  pop: { name: '하마가 물림', g: 0.6, make: [() => mix([[hiss(0.05, 500, 6000, 0.012), 0, 0.9], [slide(0.12, [[0, 900], [1, 140]], 'sine'), 0, 0.8], [voice({ s: [['u', 0.07, 560], ['e', 0.16, 420], ['ng', 0.12, 260]], f0: 420, size: 1.2, vib: 0.06 }), 0.05, 0.6], [run('tuba', ['e3', 'eb3', 'd3'], 0.2, 0.8, 0.2), 0.42, 0.6], [slide(0.55, [[0, n('c3')], [0.3, n('b2')], [1, n('g2')]], 'saw', { a: 0.03, hold: 0.5, vib: 0.035, rate: 6 }), 1.02, 0.4]])] },
  // ───── 지형
  rock: { name: '돌이 떨어짐', g: 0.34, make: [() => mix([[slide(0.5, [[0, 1100], [1, 240]], 'sine', { hold: 0.6, a: 0.03 }), 0, 0.6], [hiss(0.4, 300, 1400, 0.2), 0, 0.3]])] },
  crumble: { name: '바닥이 무너짐', g: 0.45, make: [() => mix([0, 0.05, 0.09, 0.15, 0.2, 0.28].map((t, i) => [mix([[modal(300 - i * 28, 0.12, [[1, 0.7, 0.03], [2.3, 0.4, 0.015]], 0.6), 0, 1], [hiss(0.1, 200, 2200, 0.04, i * 999), 0, 0.5]]), t, 0.8 - i * 0.07] as [Wave, number, number]))] },
  // ───── 끝
  tick: { name: '마지막 3초', g: 0.3, tuned: true, make: [() => mix([[DRUM.block(), 0, 0.8], [DRUM.block2(), 0.12, 0.5]])] },
  win: { name: '지켜 냈다', g: 0.5, tuned: true, make: [() => mix([[run('brass', ['g4', 'c5', 'e5'], 0.11, 0.5, 0.1), 0, 0.8], [INST.brass(n('g5'), 0.5), 0.33, 0.45], [INST.brass(n('e5'), 0.5), 0.33, 0.35], [INST.brass(n('c5'), 0.5), 0.33, 0.35], [run('box', ['c6', 'e6', 'g6', 'c7'], 0.06, 0.4, 0.3), 0.36, 0.6], [DRUM.snare(), 0, 0.3], [DRUM.snare(), 0.11, 0.3], [DRUM.snare(), 0.22, 0.3], [DRUM.kick(), 0.33, 0.7], [voice({ s: [['a', 0.09, 520], ['-', 0.05, 470], ['a', 0.09, 560], ['-', 0.05, 520], ['a', 0.16, 640]], f0: 430, size: 1.25, breath: 0.12 }), 0.42, 0.45]])] }, // 하마가 까르르
  star: { name: '별 받기', g: 0.42, tuned: true, make: [() => mix([[INST.bell(n('c6'), 0.4), 0, 0.6], [INST.box(n('g6'), 0.3), 0.04, 0.4], [slide(0.12, [[0, 700], [1, 2100]], 'sine'), 0, 0.25]])] },
  // ───── 10단계마다의 잔치
  bub: { name: '방울 터뜨리기', g: 0.34, gap: 40, tuned: true, make: [() => mix([[slide(0.08, [[0, 420], [1, 1250]], 'sine'), 0, 0.8], [INST.kalimba(n('c5'), 0.08), 0.03, 0.5]])] },
  knock: { name: '상자 두드리기', g: 0.42, gap: 60, make: [() => mix([[DRUM.block(), 0, 0.8], [DRUM.tom2(), 0, 0.5], [INST.box(n('g6'), 0.1), 0.05, 0.25]])] },
  glow: { name: '반딧불 켜기', g: 0.34, gap: 40, tuned: true, make: [() => mix([[INST.bell(n('c5'), 0.25), 0, 0.7], [INST.box(n('c6'), 0.2), 0.04, 0.3]])] },
  rub: { name: '구름 닦기', g: 0.12, gap: 130, wild: 3, low: true, make: [() => hiss(0.12, 700, 2600, 0.05)] },
  wipe: { name: '구름 걷힘', g: 0.36, tuned: true, make: [() => mix([[hiss(0.25, 800, 5000, 0.1), 0, 0.4], [run('box', ['c5', 'e5', 'g5'], 0.06, 0.5, 0.2), 0.03, 0.8]])] },
  launch: { name: '불꽃 쏘기', g: 0.24, gap: 60, make: [() => slide(0.42, [[0, 380], [1, 1500]], 'sine', { a: 0.02, vib: 0.02, rate: 24 })] },
  fire: { name: '불꽃 터짐', g: 0.42, gap: 50, tuned: true, make: [() => mix([[DRUM.kick(), 0, 0.7], [hiss(0.5, 900, 7000, 0.18), 0, 0.5], [run('bell', ['c6', 'e6', 'g6'], 0.05, 0.4, 0.3), 0.06, 0.5]])] },
  gift: { name: '선물 받기', g: 0.46, tuned: true, make: [() => mix([[run('brass', ['c5', 'e5', 'g5'], 0.1, 0.45, 0.1), 0, 0.7], [run('bell', ['c6', 'e6', 'g6', 'c7'], 0.08, 0.5, 0.4), 0.3, 0.8]])] },
  // ───── 숨은 방
  door: { name: '숨은 방 열림', g: 0.42, make: [() => mix([[run('box', ['c5', 'd5', 'e5', 'g5', 'a5', 'c6', 'd6', 'e6', 'g6', 'c7'], 0.07, 0.5, 0.5), 0, 0.8], [INST.pad(n('c4'), 0.9), 0, 0.3], [INST.pad(n('g4'), 0.9), 0, 0.25], [INST.pad(n('e5'), 0.7), 0.3, 0.2]])] },
  thread: { name: '반짝이 꿰기', g: 0.32, tuned: true, make: [() => mix([[INST.box(n('c5'), 0.1), 0, 0.7], [DRUM.drop(), 0, 0.3]])] },
  string: { name: '꿴 줄 모으기', g: 0.34, tuned: true, make: [() => run('box', ['c5', 'e5', 'g5', 'a5', 'c6'], 0.05, 0.5, 0.15)] },
  same: { name: '같은 빛깔', g: 0.4, tuned: true, make: [() => mix([[run('bell', ['g5', 'a5', 'c6', 'e6', 'g6'], 0.07, 0.5, 0.2), 0.08, 0.8]])] },
  got: { name: '하마가 받음', g: 0.16, gap: 60, wild: 2, low: true, make: [() => mix([[DRUM.drop(), 0, 0.7], [voice({ s: [['a', 0.05, 520], ['m', 0.03, 470]], f0: 430, size: 1.3 }), 0.01, 0.35]])] }, // 냠
  catch: { name: '별 받아먹기', g: 0.3, gap: 45, tuned: true, make: [() => mix([[INST.kalimba(n('c5'), 0.1), 0, 0.7], [DRUM.drop(), 0, 0.2]])] },
  chain: { name: '연달아 받기', g: 0.4, tuned: true, make: [() => run('bell', ['e5', 'g5', 'c6', 'e6'], 0.06, 0.5, 0.2)] },
  boing: { name: '통통 튕김', g: 0.24, gap: 90, wild: 3, low: true, make: [() => slide(0.2, [[0, 230], [0.15, 480], [0.5, 330], [1, 420]], 'soft', { vib: 0.12, rate: 17 })] },
  end: { name: '방이 끝남', g: 0.46, tuned: true, make: [() => mix([[run('box', ['c5', 'e5', 'g5', 'c6', 'e6', 'g6'], 0.1, 0.5, 0.5), 0, 0.8], [INST.pad(n('c4'), 0.8), 0.5, 0.3], [INST.pad(n('g4'), 0.8), 0.5, 0.25], [INST.pad(n('e5'), 0.8), 0.5, 0.2]])] },
};
/** 굽기: 가장 큰 곳을 1로 맞춘 파형들 */
export const bakeFx = (k: string): Wave[] => FX[k].make.map((m) => level(m(), 1));
