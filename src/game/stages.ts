// 50단계 배치. 가로 400, 세로 700 좌표이고 바닥 윗면은 y=640이다.
// 여기에는 사람이 짠 모양만 적는다. 물고기 수·속도·잉크·진주·힌트는
// tools/tune.ts가 모의 플레이로 정해 tuned.json에 적는다(배치를 바꾸면 다시 돌릴 것).
import type { Block, Free, Layout, Level, Nest, Stage, Tuned } from './types.ts';
import normal from './tuned.json' with { type: 'json' };
import easy from './tuned-easy.json' with { type: 'json' };
import hard from './tuned-hard.json' with { type: 'json' };

const fl = (x1: number, x2: number, y = 640): Block => ({ x: (x1 + x2) / 2, y: (y + 745) / 2, w: x2 - x1, h: 745 - y, kind: 'floor' });
const b = (x: number, y: number, w: number, h: number, o: Partial<Block> = {}): Block => ({ x, y, w, h, ...o });
const n = (kind: Nest['kind'], x: number, y: number, c: number, o: Partial<Nest> = {}): Nest => ({ kind, x, y, n: c, ...o });
const FULL = fl(-10, 410);
const CORAL = { kind: 'coral' as const };
const SWAY = { move: { dx: 45, dy: 0, period: 6 } };

export const CHAPTERS = [
  { name: '맑은 강 어귀', hue: 'river' },
  { name: '해초에 덮인 유적', hue: 'ruin' },
  { name: '깊은 동굴', hue: 'cave' },
  { name: '폭풍 바다', hue: 'storm' },
  { name: '가시 산호 궁전', hue: 'reef' },
];

export const LAYOUTS: Layout[] = [
  // ───── 1장 맑은 강 어귀: 선 긋기, 덧그리기, 하품을 배운다
  { id: 1, name: '첫 선 긋기', tip: '하마 둘레에 선을 그어 피라니아를 막아 주세요', time: 8, hippo: { x: 200, y: 611 }, blocks: [FULL], nests: [n('red', 200, 135, 7)] },
  { id: 2, name: '틈이 생기면', tip: '막는 중에도 남은 잉크로 덧그릴 수 있어요', time: 8, hippo: { x: 105, y: 611 }, blocks: [FULL, b(262, 598, 46, 84)], nests: [n('red', 330, 170, 9)] },
  { id: 3, name: '하품은 옮는다', tip: '하품이 차면 화면을 톡! 가까울수록 잘 잠들어요', time: 9, hippo: { x: 200, y: 611 }, blocks: [FULL, b(200, 330, 120, 22)], nests: [n('red', 70, 170, 6), n('red', 330, 170, 6, { at: 0.8 })] },
  { id: 6, name: '돌계단', hippo: { x: 336, y: 451 }, time: 10, blocks: [FULL, b(230, 612, 80, 56), b(300, 582, 80, 116), b(362, 560, 84, 160)], nests: [n('red', 70, 190, 8), n('red', 300, 135, 5, { at: 1.5 })] },
  { id: 7, name: '미끄럼틀', tip: '굴러가는 하마를 붙잡아 주세요', hippo: { x: 90, y: 434 }, time: 10, blocks: [b(140, 484, 270, 22, { a: 7 }), fl(-10, 180), fl(300, 410)], nests: [n('red', 320, 150, 8)] },
  { id: 11, name: '영차, 힘을 합쳐', tip: '모여서 선을 들어올려요! 하품하거나 덧그어 막아요', time: 10, hippo: { x: 200, y: 611 }, blocks: [FULL, b(105, 430, 120, 22), b(295, 430, 120, 22)], nests: [n('red', 200, 145, 9)] },
  { id: 12, name: '옆으로 흐르는 물', tip: '물살이 하마와 선을 밀어요', time: 9, hippo: { x: 110, y: 611 }, blocks: [FULL, b(180, 420, 130, 22)], currents: [{ x: 200, y: 585, w: 400, h: 110, ax: 330, ay: 0 }], hazards: [{ kind: 'urchin', x: 372, y: 618, r: 22 }], nests: [n('red', 90, 150, 9)] },
  { id: 18, name: '아래에서 온다', hippo: { x: 200, y: 301 }, time: 10, blocks: [FULL, b(200, 342, 190, 24), b(200, 470, 60, 60)], nests: [n('red', 70, 570, 7), n('red', 330, 570, 7, { at: 0.8 })] },
  { id: 15, name: '성게 골짜기', tip: '성게에 닿아도 안 돼요', hippo: { x: 200, y: 521 }, time: 10, blocks: [FULL, b(200, 595, 84, 90)], hazards: [{ kind: 'urchin', x: 112, y: 616, r: 24 }, { kind: 'urchin', x: 288, y: 616, r: 24 }], nests: [n('red', 200, 140, 10)] },
  { id: 10, name: '대왕 피라니아', tip: '대왕은 숨을 고른 뒤 세게 들이받아요', time: 11, hippo: { x: 200, y: 541 }, blocks: [FULL, b(200, 608, 128, 76), b(50, 430, 80, 22), b(350, 430, 80, 22)], nests: [n('big', 200, 145, 1, { at: 0.6 }), n('red', 200, 145, 6, { at: 1.2 })] },

  // ───── 2장 해초에 덮인 유적: 낙석, 움직이는 발판, 거품, 돌진, 무너지는 바닥
  { id: 21, name: '돌이 떨어진다', tip: '느낌표가 뜬 곳에 돌이 떨어져요', hippo: { x: 200, y: 541 }, time: 10, blocks: [FULL, b(200, 608, 116, 76), b(60, 560, 60, 24)], rocks: [{ x: 200, r: 15, at: 1.6 }, { x: 160, r: 13, at: 3.4 }, { x: 236, r: 15, at: 5.2 }, { x: 200, r: 17, at: 7 }], nests: [n('red', 330, 180, 8)] },
  { id: 22, name: '움직이는 발판', hippo: { x: 200, y: 520 }, time: 10, blocks: [b(200, 560, 170, 22, { move: { dx: 40, dy: 0, period: 9 } }), fl(-10, 50), fl(350, 410)], nests: [n('red', 200, 140, 7)] },
  { id: 14, name: '솟는 거품', calm: 1, tip: '꼬마는 작은 틈으로도 들어와요', hippo: { x: 200, y: 611 }, time: 10, blocks: [FULL, b(80, 520, 90, 22), b(320, 520, 90, 22)], currents: [{ x: 200, y: 520, w: 130, h: 260, ax: 0, ay: -480 }], nests: [n('red', 90, 150, 6), n('mini', 310, 150, 7)] },
  { id: 23, name: '돌진 피라니아', tip: '파란 녀석은 몸을 떨다가 확 돌진해요', hippo: { x: 200, y: 521 }, time: 10, blocks: [FULL, b(200, 597, 104, 94), b(100, 380, 26, 130), b(300, 380, 26, 130)], nests: [n('dash', 200, 145, 5, { gap: 0.4 })] },
  { id: 24, name: '승강기', lift: false, calm: 1, hippo: { x: 200, y: 471 }, time: 11, blocks: [b(200, 512, 120, 24, { move: { dx: 0, dy: 60, period: 7 } }), b(60, 420, 60, 24), b(340, 420, 60, 24), fl(-10, 100), fl(300, 410)], nests: [n('red', 80, 150, 6), n('red', 320, 150, 6, { at: 1 })] },
  { id: 20, name: '대왕과 꼬마들', hippo: { x: 200, y: 551 }, time: 12, blocks: [FULL, b(200, 610, 130, 60), b(60, 470, 80, 22, { kind: 'sponge' }), b(340, 470, 80, 22, { kind: 'sponge' })], nests: [n('big', 200, 145, 1, { at: 0.5 }), n('mini', 70, 160, 7), n('mini', 330, 160, 7, { at: 1 })] },
  { id: 28, name: '비탈과 낙석', calm: 1, hippo: { x: 312, y: 403 }, time: 11, blocks: [b(250, 474, 300, 22, { a: -11 }), fl(220, 410), fl(-10, 60)], rocks: [{ x: 320, r: 14, at: 2 }, { x: 250, r: 16, at: 4 }, { x: 190, r: 14, at: 6 }], nests: [n('red', 80, 160, 10)] },
  { id: 26, name: '무너지는 다리', tip: '금 간 바닥은 곧 무너져요', hippo: { x: 200, y: 531 }, time: 10, blocks: [fl(-10, 110, 560), fl(290, 410, 560), b(200, 571, 180, 22, { kind: 'crumble' })], nests: [n('red', 200, 140, 9)] },
  { id: 29, name: '돌진 협곡', hippo: { x: 200, y: 431 }, time: 11, blocks: [b(200, 471, 96, 22), b(56, 480, 60, 260), b(344, 480, 60, 260), fl(-10, 90), fl(310, 410)], nests: [n('dash', 200, 140, 5, { gap: 0.35 }), n('red', 200, 140, 6, { at: 2 })] },
  { id: 30, name: '유적의 대왕', hippo: { x: 200, y: 551 }, time: 12, blocks: [FULL, b(200, 610, 150, 60), b(90, 400, 120, 16, { spin: 80 }), b(310, 400, 120, 16, { spin: -80 })], nests: [n('big', 200, 145, 1, { at: 0.4 }), n('dash', 70, 150, 3, { at: 1.5, gap: 0.6 }), n('red', 330, 150, 5, { at: 1 })] },

  // ───── 3장 깊은 동굴: 틈을 찾는 영리한 녀석, 해파리, 복어, 미끌 이끼, 어둠
  { id: 31, name: '영리한 녀석들', tip: '보라색은 선의 빈틈을 찾아 돌아와요', dark: true, hippo: { x: 200, y: 471 }, time: 10, blocks: [FULL, b(200, 512, 124, 24)], nests: [n('smart', 200, 145, 8)] },
  { id: 32, name: '해파리 산책로', tip: '해파리는 선을 밀고 지나가요', dark: true, hippo: { x: 200, y: 551 }, time: 11, blocks: [FULL, b(200, 612, 110, 64)], hazards: [{ kind: 'jelly', x: 240, y: 430, r: 20, move: { dx: 110, dy: 0, period: 6 } }], nests: [n('red', 90, 150, 7), n('smart', 310, 150, 4)] },
  { id: 33, name: '복어 풍선', tip: '복어는 부풀면서 선을 밀어내요', dark: true, hippo: { x: 200, y: 611 }, time: 11, blocks: [FULL, b(80, 470, 100, 24), b(320, 470, 100, 24)], nests: [n('puff', 200, 145, 4, { gap: 0.5 }), n('mini', 200, 145, 6, { at: 2 })] },
  { id: 34, name: '미끌 이끼', calm: 1, dark: true, hippo: { x: 110, y: 404 }, time: 11, blocks: [b(170, 450, 300, 22, { a: 3, kind: 'slime' }), b(345, 575, 110, 24), fl(-10, 150)], nests: [n('red', 330, 150, 6), n('smart', 80, 160, 4, { at: 1 })] },
  { id: 35, name: '깜깜한 굴', dark: true, hippo: { x: 95, y: 499 }, time: 11, blocks: [FULL, b(90, 300, 180, 24), b(310, 420, 180, 24), b(95, 540, 110, 24)], nests: [n('smart', 80, 160, 7), n('dash', 320, 160, 3, { at: 1.5, gap: 0.5 })] },
  { id: 36, name: '해파리와 승강기', dark: true, hippo: { x: 200, y: 451 }, time: 11, blocks: [b(200, 492, 120, 24, { move: { dx: 0, dy: 70, period: 7 } }), fl(-10, 90), fl(310, 410)], hazards: [{ kind: 'jelly', x: 60, y: 440, r: 20, move: { dx: 0, dy: 110, period: 5 } }, { kind: 'jelly', x: 340, y: 440, r: 20, move: { dx: 0, dy: 110, period: 5, phase: 0.5 } }], nests: [n('red', 200, 140, 10)] },
  { id: 37, name: '복어와 낙석', dark: true, hippo: { x: 120, y: 541 }, time: 12, blocks: [FULL, b(120, 608, 100, 74), b(290, 580, 60, 120), b(300, 380, 120, 24)], rocks: [{ x: 120, r: 16, at: 2.2 }, { x: 80, r: 14, at: 4.5 }, { x: 160, r: 16, at: 7 }, { x: 120, r: 18, at: 9 }], nests: [n('puff', 90, 150, 3, { gap: 0.6 }), n('red', 320, 170, 6, { at: 1 })] },
  { id: 38, name: '양쪽 굴', dark: true, hippo: { x: 200, y: 391 }, time: 12, blocks: [FULL, b(200, 432, 140, 24), b(80, 510, 170, 22), b(320, 510, 170, 22)], nests: [n('smart', 62, 580, 6), n('smart', 338, 580, 6, { at: 0.8 })] },
  { id: 39, name: '흔들리는 바구니', dark: true, hippo: { x: 200, y: 429 }, time: 12, blocks: [b(122, 410, 20, 112, SWAY), b(278, 410, 20, 112, SWAY), b(200, 467, 176, 18, SWAY), fl(-10, 80), fl(320, 410)], hazards: [{ kind: 'urchin', x: 200, y: 600, r: 26 }], nests: [n('smart', 80, 150, 7), n('puff', 320, 150, 2, { at: 1, gap: 1 })] },
  { id: 40, name: '동굴의 대왕', dark: true, hippo: { x: 200, y: 551 }, time: 13, blocks: [FULL, b(200, 612, 120, 64), b(75, 440, 90, 24), b(325, 440, 90, 24)], hazards: [{ kind: 'jelly', x: 200, y: 360, r: 20, move: { dx: 130, dy: 0, period: 7 } }], nests: [n('big', 200, 145, 1, { at: 0.3 }), n('smart', 70, 150, 5, { at: 1 }), n('puff', 330, 150, 2, { at: 2, gap: 0.8 })] },

  // ───── 4장 폭풍 바다: 지금까지 나온 것이 한꺼번에
  { id: 41, name: '번개 돌진', hippo: { x: 200, y: 501 }, time: 11, blocks: [FULL, b(200, 541, 110, 22), b(200, 596, 30, 88), b(60, 380, 24, 120), b(340, 380, 24, 120)], nests: [n('dash', 80, 150, 4, { gap: 0.5 }), n('dash', 320, 150, 4, { at: 1, gap: 0.5 })] },
  { id: 42, name: '거센 물살', hippo: { x: 285, y: 611 }, time: 11, blocks: [FULL, b(215, 420, 150, 22), b(150, 620, 30, 40)], currents: [{ x: 200, y: 585, w: 400, h: 110, ax: -330, ay: 0 }, { x: 200, y: 330, w: 400, h: 120, ax: 300, ay: 0 }], hazards: [{ kind: 'urchin', x: 32, y: 618, r: 22 }], nests: [n('red', 80, 150, 8), n('mini', 320, 150, 8)] },
  { id: 43, name: '돌비', hippo: { x: 200, y: 531 }, time: 12, blocks: [FULL, b(200, 602, 104, 84)], rocks: [{ x: 200, r: 16, at: 1.4 }, { x: 150, r: 15, at: 2.6 }, { x: 250, r: 15, at: 3.8 }, { x: 200, r: 18, at: 5 }, { x: 170, r: 16, at: 6.4 }, { x: 230, r: 16, at: 7.8 }, { x: 200, r: 19, at: 9.4 }], nests: [n('red', 70, 160, 6), n('mini', 330, 160, 7)] },
  { id: 44, name: '회전문', calm: 1, hippo: { x: 200, y: 421 }, time: 12, blocks: [b(200, 462, 110, 24), b(75, 400, 110, 16, { spin: 95 }), b(325, 400, 110, 16, { spin: -95 }), fl(-10, 130), fl(270, 410)], nests: [n('smart', 200, 140, 7), n('red', 70, 580, 6, { at: 1.5 })] },
  { id: 45, name: '무너지는 탑', hippo: { x: 200, y: 411 }, time: 12, blocks: [b(200, 451, 130, 22, { kind: 'crumble' }), b(200, 530, 170, 22, { kind: 'crumble' }), fl(-10, 110, 600), fl(290, 410, 600)], nests: [n('red', 80, 150, 7), n('dash', 320, 150, 3, { at: 1, gap: 0.6 })] },
  { id: 46, name: '해파리 행진', hippo: { x: 200, y: 531 }, time: 12, blocks: [FULL, b(200, 602, 92, 84)], hazards: [{ kind: 'jelly', x: 70, y: 520, r: 19, move: { dx: 0, dy: 80, period: 6 } }, { kind: 'jelly', x: 330, y: 520, r: 19, move: { dx: 0, dy: 80, period: 6, phase: 0.5 } }, { kind: 'jelly', x: 200, y: 390, r: 19, move: { dx: 150, dy: 0, period: 8 } }], nests: [n('smart', 80, 150, 6), n('mini', 320, 150, 8)] },
  { id: 47, name: '사방에서', hippo: { x: 200, y: 361 }, time: 12, blocks: [b(200, 402, 130, 24), b(200, 440, 30, 54), fl(-10, 410)], nests: [n('red', 65, 150, 4), n('mini', 335, 150, 5, { at: 0.5 }), n('smart', 65, 575, 4, { at: 1 }), n('dash', 335, 575, 2, { at: 2, gap: 0.8 })] },
  { id: 48, name: '흔들리는 배', hippo: { x: 200, y: 471 }, time: 12, blocks: [b(200, 512, 150, 24, { move: { dx: 60, dy: 40, period: 5.5 } }), fl(-10, 60), fl(340, 410)], currents: [{ x: 200, y: 400, w: 400, h: 120, ax: 220, ay: 0 }], rocks: [{ x: 200, r: 15, at: 3 }, { x: 240, r: 15, at: 6 }, { x: 160, r: 15, at: 9 }], nests: [n('red', 80, 150, 7), n('puff', 320, 150, 2, { at: 1, gap: 1 })] },
  { id: 49, name: '폭풍의 눈', dark: true, hippo: { x: 200, y: 551 }, time: 13, blocks: [FULL, b(200, 610, 84, 60), b(200, 380, 210, 16, { spin: 75 })], currents: [{ x: 70, y: 500, w: 130, h: 280, ax: 0, ay: -420 }, { x: 330, y: 500, w: 130, h: 280, ax: 0, ay: -420 }], hazards: [{ kind: 'urchin', x: 90, y: 616, r: 24 }, { kind: 'urchin', x: 310, y: 616, r: 24 }], rocks: [{ x: 200, r: 15, at: 5 }, { x: 175, r: 15, at: 8.5 }], nests: [n('smart', 80, 150, 7), n('dash', 320, 150, 4, { at: 1, gap: 0.6 }), n('mini', 200, 140, 8, { at: 2 })] },
  { id: 50, name: '두 대왕', hippo: { x: 200, y: 541 }, time: 14, blocks: [FULL, b(200, 607, 124, 74), b(200, 330, 120, 22, { kind: 'sponge' })], rocks: [{ x: 200, r: 16, at: 6 }, { x: 170, r: 16, at: 9 }], nests: [n('big', 90, 150, 1, { at: 0.3 }), n('big', 310, 150, 1, { at: 2.5 }), n('smart', 200, 140, 4, { at: 1 }), n('mini', 200, 140, 6, { at: 3 })] },

  // ───── 5장 가시 산호 궁전: 끊어지는 덩굴, 갉작이, 가시 산호, 두 번 밀려오는 떼(어느 난이도에서나 덩굴이 끊어진다)
  { id: 51, name: '끊어지는 덩굴', tip: '같은 곳을 자꾸 물리면 끊어져요. 그 위로 덧그어요', deep: 34, hippo: { x: 200, y: 611 }, time: 12, blocks: [FULL, b(78, 470, 100, 22, CORAL), b(322, 470, 100, 22, CORAL)], nests: [n('red', 200, 145, 9), n('dash', 200, 145, 2, { at: 3, gap: 1.5 })] },
  { id: 52, name: '갉작이', tip: '갉작이가 매달려 갉아요! 하품하거나 덧그어 떼요', deep: 36, hippo: { x: 200, y: 521 }, time: 12, blocks: [FULL, b(200, 597, 110, 94)], nests: [n('gnaw', 200, 145, 3, { gap: 1.1 }), n('red', 200, 145, 6, { at: 1 })] },
  { id: 53, name: '가시 산호 화분', tip: '가시 산호에 닿은 덩굴은 닳아요', deep: 38, hippo: { x: 200, y: 541 }, time: 12, blocks: [FULL, b(200, 608, 90, 76), b(100, 595, 50, 102, CORAL), b(300, 595, 50, 102, CORAL)], nests: [n('smart', 80, 150, 5), n('mini', 320, 150, 8)] },
  { id: 54, name: '통나무 시소', tip: '하마가 선 통나무가 기우뚱해요', deep: 40, hippo: { x: 200, y: 512 }, time: 13, blocks: [FULL, b(200, 605, 64, 90), b(64, 560, 60, 24, CORAL), b(336, 560, 60, 24, CORAL)], logs: [{ x: 200, y: 551, len: 150 }], nests: [n('gnaw', 200, 145, 2, { gap: 2 }), n('mini', 330, 170, 7, { at: 1 })] },
  { id: 55, name: '두 번째 물결', tip: '한 번 막아도 또 와요! 잉크를 남겨 두세요', deep: 40, hippo: { x: 200, y: 551 }, time: 15, blocks: [FULL, b(200, 612, 120, 64), b(60, 420, 90, 22), b(340, 420, 90, 22)], nests: [n('red', 90, 150, 8), n('smart', 310, 150, 6, { at: 7.5 }), n('dash', 310, 150, 2, { at: 8.5, gap: 1 })] },
  { id: 56, name: '가시 그네', deep: 42, calm: 1, hippo: { x: 200, y: 470 }, time: 13, blocks: [b(200, 512, 150, 24, SWAY), b(84, 505, 26, 90, { ...CORAL, ...SWAY }), b(316, 505, 26, 90, { ...CORAL, ...SWAY }), fl(-10, 90), fl(310, 410)], nests: [n('red', 80, 150, 7), n('gnaw', 320, 150, 2, { at: 1.5, gap: 1.5 })] },
  { id: 57, name: '아래위 이빨', deep: 42, hippo: { x: 200, y: 371 }, time: 13, blocks: [FULL, b(200, 412, 130, 24), b(200, 500, 30, 90, CORAL)], nests: [n('red', 200, 135, 7), n('gnaw', 65, 575, 2, { at: 1, gap: 1.4 }), n('mini', 335, 575, 6, { at: 1.5 })] },
  { id: 58, name: '빙글 가시문', deep: 44, calm: 1, hippo: { x: 200, y: 541 }, time: 13, blocks: [FULL, b(200, 608, 110, 76), b(76, 430, 110, 16, { ...CORAL, spin: 60 }), b(324, 430, 110, 16, { ...CORAL, spin: -60 })], nests: [n('smart', 200, 140, 7), n('gnaw', 200, 140, 2, { at: 2, gap: 1.6 })] },
  { id: 59, name: '산호 폭풍', dark: true, deep: 44, calm: 1, hippo: { x: 200, y: 531 }, time: 14, blocks: [FULL, b(200, 602, 100, 84), b(66, 600, 46, 90, CORAL), b(334, 600, 46, 90, CORAL)], currents: [{ x: 200, y: 380, w: 400, h: 120, ax: 240, ay: 0 }], rocks: [{ x: 200, r: 15, at: 4 }, { x: 170, r: 15, at: 8 }, { x: 230, r: 15, at: 12 }], nests: [n('red', 80, 150, 6), n('gnaw', 320, 150, 3, { at: 1.5, gap: 1.4 }), n('mini', 320, 150, 5, { at: 6 })] },
  { id: 60, name: '이빨 대왕', deep: 44, calm: 1, tip: '대왕의 이빨은 덩굴을 한입에 크게 물어요', hippo: { x: 200, y: 551 }, time: 15, blocks: [FULL, b(200, 612, 130, 64), b(60, 440, 80, 22, CORAL), b(340, 440, 80, 22, CORAL)], nests: [n('big', 200, 145, 1, { at: 0.4 }), n('gnaw', 70, 150, 3, { at: 1.5, gap: 1.6 }), n('red', 330, 150, 7, { at: 5 }), n('mini', 330, 150, 5, { at: 8.5 })] },
];

const PLAIN: Tuned = { count: 1, speed: 1, ink: 480, par: 300, pearl: { x: 200, y: 540 }, hint: [], rate: 0, firm: 0 };

/** 협동과 틈새꾼의 세기를 정하는 깊이. 예전부터 있던 단계는 처음 번호를 따른다 */
const deep = (l: Layout) => l.deep ?? l.id;

/** 힘을 합칠 수 있는 물고기(돌진, 복어, 대왕은 혼자 논다) */
const TEAM: Nest['kind'][] = ['red', 'mini', 'smart'];
function crewOf(l: Layout) {
  const no = deep(l);
  if (no < 11 || l.lift === false || l.nests.reduce((a, q) => a + (TEAM.includes(q.kind) ? q.n : 0), 0) < 5) return null;
  const k = (no - 11) / 39; // 뒤로 갈수록 자주, 여럿이
  return { size: Math.round(4 + 3 * k), every: +(5 - 2.4 * k).toFixed(2), power: +(0.5 + 0.35 * Math.min(1, k * 1.6)).toFixed(2) };
}

// ───── 난이도: 물고기 떼의 크기보다 "얼마나 자유롭게 움직이나"가 다르다
export const LEVELS: Record<Level, { name: string; note: string; /** 틈새꾼 수: [이 단계부터, 몇 마리] */ scouts: [number, number][]; /** 덩굴이 끊어지는 단계의 시작과 질긴 정도 */ snap: [number, number]; /** 막는 시간 배율 */ long: number } & Omit<Free, 'scouts' | 'tough'>> = {
  easy: { name: '쉬움', note: '피라니아가 거의 곧장 와요', scouts: [[11, 1]], snap: [41, 1.7], long: 1, roam: 0.3, stare: 0.75, dive: 1.35, rest: 1.5 },
  normal: { name: '보통', note: '피라니아 한두 마리가 돌아 들어와요', scouts: [[4, 1], [11, 2]], snap: [41, 1.25], long: 1, roam: 0.65, stare: 0.55, dive: 1.6, rest: 0.9 },
  hard: { name: '어려움', note: '여럿이 노리고, 덩굴이 끊어져요', scouts: [[1, 1], [4, 2], [11, 3], [31, 4]], snap: [1, 1], long: 1.3, roam: 1, stare: 0.4, dive: 1.85, rest: 0.45 },
};
const TABLE: Record<Level, Record<string, Partial<Tuned>>> = { easy, normal, hard } as any;
const SCOUT_TIP = '가면 쓴 녀석은 돌아와서 빈틈을 노려요';
/** 그 난이도에서 틈새꾼을 처음 만나는, 다른 안내가 없는 단계 */
const tipAt = (v: Level) => LAYOUTS.findIndex((l) => l.id >= Math.max(2, LEVELS[v].scouts[0][0]) && !l.tip);

export function makeStage(i: number, t: Partial<Tuned> = {}, level: Level = 'normal'): Stage {
  const l = LAYOUTS[i], s = TABLE[level][String(i + 1)] || {}, { roam, stare, dive, rest, scouts, snap, long } = LEVELS[level], D = deep(l);
  return { ...PLAIN, ...s, ...t, ...l, tip: l.tip || (i === tipAt(level) ? SCOUT_TIP : undefined), level, roam, stare, dive, rest, scouts: Math.max(0, scouts.reduce((a, [no, n]) => (D >= no ? n : a), 0) - (l.calm || 0)), tough: i + 1 >= snap[0] ? snap[1] : 0, no: i + 1, chapter: Math.floor(i / 10), time: Math.round((l.time ?? 10) * long), yawn: i >= 2, crew: crewOf(l) };
}
export const STAGE_COUNT = LAYOUTS.length;
