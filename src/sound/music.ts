// 배경음악 아홉 곡. 모두 이 게임을 위해 새로 지은 가락이다. 악보를 글로 적고, 파형으로 미리 구워 되풀이한다.
//  층: base(반주) lead(가락) beat(막는 동안의 장단) tense(위급할 때) crew(피라니아가 힘을 합칠 때)
//  층마다 따로 구워서, 놀이 상황에 따라 크기만 바꾼다. beat·tense·crew는 네 마디짜리 짧은 되풀이다.
import { DRUM, hz, INST, midi, SR } from './synth.ts';
import type { Wave } from './synth.ts';

export type Layer = 'base' | 'lead' | 'beat' | 'tense' | 'crew';
export const LAYERS: Layer[] = ['base', 'lead', 'beat', 'tense', 'crew'];
export type ThemeId = 'title' | 'river' | 'kelp' | 'ruin' | 'cave' | 'storm' | 'reef' | 'gems' | 'stars';
/** 가락 한 줄. 마디는 |로 가른다. "g4:2"는 두 칸, "."은 쉼. unit은 한 칸이 몇 스텝인지 */
interface Tune { inst: string; g: number; unit: number; s: string; up?: number; /** 울림: [스텝, 크기, 횟수] */ echo?: [number, number, number] }
/** 화음을 따라가는 반주. 숫자는 화음의 몇째 음, x는 한꺼번에, 마디마다 pat을 돌려 쓴다 */
interface Comp { inst: string; g: number; oct: number; unit: number; pat: string[]; echo?: [number, number, number] }
/** 장단: x 세게, o 보통, - 여리게. 네 마디를 돌려 쓴다 */
interface Hits { drum: string; g: number; pat: string[] }
export interface Theme { name: string; bpm: number; /** 한 마디 박 수와 한 박 스텝 수 */ beats: number; sub: number; swing?: number; /** 효과음을 맞출 으뜸음(도에서 반음 몇 개) */ key: number; chords: string; tunes: Tune[]; comps: Comp[]; hits: Partial<Record<Layer, Hits[]>> }

// 힘을 합치는 장단은 모두 같은 틀: 쿵 쿵 쿵-짝
const CREW = (lo: string, hi: string): Hits[] => [
  { drum: lo, g: 0.8, pat: ['x...x...x.x.....'] }, { drum: hi, g: 0.5, pat: ['......o.....x.x.', '......o.....xoxo'] }, { drum: 'clap', g: 0.4, pat: ['............x...'] }, { drum: 'block2', g: 0.22, pat: ['..o...o...o...o.'] },
];
export const THEMES: Record<ThemeId, Theme> = {
  title: { name: '하마 왈츠', bpm: 144, beats: 3, sub: 4, key: 5, // 튜바가 뒤뚱뒤뚱
    chords: 'F F C7 C7 Gm C7 F C7 F F7 Bb Bbm F D7 C7 F',
    tunes: [
      { inst: 'whistle', g: 0.36, unit: 2, s: 'c5:2 a4 c5 f5:2 | a5:3 f5 c5:2 | bb4:2 g4 bb4 e5:2 | g5:4 .:2 | d5:2 bb4 d5 g5:2 | e5:3 d5 c5:2 | a4 c5 a4 f4 a4:2 | g4:4 c5:2 | c5:2 a4 c5 f5:2 | a5:3 g5 eb5:2 | d5:2 f5 d5 bb4:2 | db5:4 f5:2 | c5:2 f5 a5 c6:2 | a5:3 f#5 d5:2 | g5 e5 c5 e5 g5 e5 | f5:3 .:3' },
      { inst: 'marimba', g: 0.2, unit: 2, s: '.:6 | .:6 | .:6 | .:2 e5 g5 bb5 g5 | .:6 | .:6 | .:6 | .:2 e5 d5 e5 g5 | a5 . f5 . c5 . | c6 . a5 . f5 . | bb5 . f5 . d5 . | bb5 . f5 . db5 . | a5 . c6 . a5 . | f#5 . a5 . d5 . | .:6 | .:3 c6 . f6' },
    ],
    comps: [{ inst: 'tuba', g: 0.6, oct: 2, unit: 2, pat: ['0:2 . . . .', '2:2 . . . .', '0:2 . . . .', '2:2 . . 1 0'] }, { inst: 'pizz', g: 0.3, oct: 4, unit: 2, pat: ['. . x . x .'] }],
    hits: { base: [{ drum: 'shake', g: 0.16, pat: ['....x...x...'] }, { drum: 'drop', g: 0.13, pat: ['............', '..........o.', '............', '......o...x.'] }], beat: [] } },
  river: { name: '강 어귀 산책', bpm: 116, beats: 4, sub: 4, key: 7,
    chords: 'G Em C D G Em Am7 D C D Bm Em C Am7 D G',
    tunes: [
      { inst: 'marimba', g: 0.44, unit: 2, s: 'd5 . b4 d5 g5:2 . d5 | e5 . d5 b4 g4:2 . . | e5 . e5 g5 . e5 c5 . | d5:2 a4 . f#5:2 . . | d5 . b4 d5 g5:2 . b5 | a5 g5 . e5 g5:2 . . | c5 e5 . a5 g5 . e5 c5 | d5:3 . a4 d5 f#5 . | g5:2 e5 . c5 e5 g5 . | f#5:2 d5 . a4 d5 f#5 . | d5 . f#5 b5 . f#5 d5 . | e5:2 g5 . b5:2 . . | c6 . g5 e5 . g5 e5 . | a5 . e5 c5 . e5 a5 . | f#5 a5 . f#5 d5 . e5 f#5 | g5:3 . . d5 b4 .' },
      { inst: 'whistle', g: 0.2, unit: 2, s: '.:8 | .:5 g5 a5 b5 | .:8 | .:8 | .:8 | .:5 g5 a5 b5 | .:8 | .:8 | e5:4 g5:4 | d5:4 f#5:4 | f#5:4 d5:4 | b5:4 g5:4 | g5:4 e5:4 | e5:4 a5:4 | f#5:2 a5:2 d5:4 | g5:4 .:4' },
    ],
    comps: [{ inst: 'pluck', g: 0.34, oct: 4, unit: 2, pat: ['. x . x . x x .', '. x . x . x . x'] }, { inst: 'tuba', g: 0.46, oct: 2, unit: 2, pat: ['0:2 . . 2:2 . .', '0:2 . 0 2:2 . .', '0:2 . . 2:2 . .', '0:2 . 0 2 . 1 .'] }],
    hits: { base: [{ drum: 'shake', g: 0.12, pat: ['..x...x...x...x.'] }, { drum: 'drop', g: 0.12, pat: ['................', '............o.x.', '................', '..........o..x..'] }],
      beat: [{ drum: 'kick', g: 0.5, pat: ['x.......x.......', 'x.......x..o....'] }, { drum: 'clap', g: 0.2, pat: ['....x.......x...'] }, { drum: 'shake', g: 0.16, pat: ['x.o.x.o.x.o.x.oo'] }, { drum: 'block', g: 0.13, pat: ['...o..o....o..o.'] }],
      tense: [{ drum: 'block2', g: 0.34, pat: ['x-o-x-o-x-o-x-o-'] }, { drum: 'tom2', g: 0.34, pat: ['x..x..x.x..x..x.'] }, { drum: 'hat', g: 0.2, pat: ['xoxoxoxoxoxoxoxo'] }], crew: CREW('tom', 'tom2') } },
  kelp: { name: '해초 그네', bpm: 100, beats: 4, sub: 4, swing: 0.3, key: 2,
    chords: 'Dm7 G Dm7 G F C Dm7 Am Dm7 G F C Bb A7 Dm7 Dm7',
    tunes: [
      { inst: 'kalimba', g: 0.5, unit: 2, s: 'a4 . d5 . f5 e5 . d5 | b4:2 . d5 g5:2 . . | a4 . d5 . f5 e5 . f5 | g5:2 f5 d5 b4:2 . . | c5 . f5 a5 . f5 c5 . | e5:2 c5 . g4 c5 e5 . | f5 . e5 d5 . c5 a4 . | c5:3 . e5:2 . . | d5 . . a4 d5 . f5 . | d5 . . b4 d5 . g5 . | a5 . f5 . c5 f5 a5 . | g5 . e5 . c5 . g4 . | bb4 d5 . f5 . d5 bb4 . | a4 c#5 . e5 . g5 e5 . | f5:2 d5 . a4 . c5 . | d5:3 . . . a4 .' },
      { inst: 'flute', g: 0.2, unit: 2, s: '.:8 | .:8 | .:8 | .:8 | a4:6 c5:2 | c5:6 e5:2 | d5:4 f5:4 | e5:6 .:2 | .:8 | .:8 | f5:6 a5:2 | g5:6 e5:2 | f5:4 d5:4 | e5:4 g5:4 | f5:4 e5:2 c5:2 | d5:6 .:2' },
    ],
    comps: [{ inst: 'pizz', g: 0.26, oct: 4, unit: 1, pat: ['. . . x . . x . . . . x . . x .', '. . . x . . x . . . x . . x . .'] }, { inst: 'bass', g: 0.5, oct: 2, unit: 1, pat: ['0:3 . . . 2:2 0:2 . . 1:2 2 .', '0:3 . . . 2:2 0:2 . 2 . 1:2 .'] }, { inst: 'pad', g: 0.13, oct: 4, unit: 16, pat: ['x'] }],
    hits: { base: [{ drum: 'block', g: 0.13, pat: ['..o..o....o..o..'] }, { drum: 'bubble', g: 0.13, pat: ['................', '........x.......', '................', '....x...........'] }],
      beat: [{ drum: 'kick', g: 0.46, pat: ['x.....o.x.......', 'x.....o.x..o....'] }, { drum: 'tek', g: 0.24, pat: ['....x.......x..o'] }, { drum: 'shake', g: 0.16, pat: ['x-ox-ox-x-ox-ox-'] }],
      tense: [{ drum: 'tom2', g: 0.36, pat: ['x.xx.xx.x.xx.xx.'] }, { drum: 'block2', g: 0.3, pat: ['o.o.o.o.o.o.o.oo'] }, { drum: 'hat', g: 0.17, pat: ['xoxoxoxoxoxoxoxo'] }], crew: CREW('dum', 'tek') } },
  ruin: { name: '잠든 유적', bpm: 108, beats: 4, sub: 4, key: 4,
    chords: 'E E F F Am G F E Am Dm F E F G E E',
    tunes: [
      { inst: 'oud', g: 0.5, unit: 2, s: 'e5 . e5 f5 e5 d5 . b4 | g#4:2 b4 . e5:2 . . | f5 . f5 a5 . f5 c5 . | a4:2 c5 . f5:2 e5 . | c5 . e5 a5 . g5 e5 . | d5:2 b4 . g5 . d5 . | c5 d5 c5 a4 . c5 f5 . | e5:3 . g#5 . b4 . | a5:2 e5 . c5 . e5 . | f5:2 d5 . a4 . d5 . | a5 . f5 a5 . f5 c5 . | g#5:2 e5 . b4:2 . . | c5 . c5 f5 . a5 f5 . | b4 . d5 g5 . b5 g5 . | g#5 a5 g#5 e5 . d5 b4 . | e5:3 . . . . .' },
      { inst: 'flute', g: 0.22, unit: 2, s: '.:8 | .:8 | .:8 | .:8 | e5:6 c5:2 | d5:6 b4:2 | c5:4 a4:4 | b4:6 .:2 | c5:4 e5:4 | d5:4 f5:4 | f5:4 c5:4 | e5:6 .:2 | f5:4 a5:4 | g5:4 b5:4 | b5:2 a5:2 g#5:4 | e5:6 .:2' },
    ],
    comps: [{ inst: 'oud', g: 0.26, oct: 3, unit: 2, pat: ['0 2 3 2 0 2 3 4', '0 2 3 2 4 3 2 1'] }, { inst: 'bass', g: 0.46, oct: 2, unit: 2, pat: ['0:3 . . 0 0:2'] }, { inst: 'pad', g: 0.12, oct: 4, unit: 16, pat: ['x'] }],
    hits: { base: [{ drum: 'dum', g: 0.42, pat: ['x.....x.........'] }, { drum: 'tek', g: 0.17, pat: ['....o.....o.....', '....o.....o..-o.'] }],
      beat: [{ drum: 'dum', g: 0.42, pat: ['........x.....o.'] }, { drum: 'tek', g: 0.28, pat: ['...x....x..x.x..'] }, { drum: 'shake', g: 0.14, pat: ['x.oox.oox.oox.oo'] }],
      tense: [{ drum: 'tek', g: 0.32, pat: ['xoxoxoxoxoxoxoxo'] }, { drum: 'tom', g: 0.42, pat: ['x..x..x...x.x...'] }, { drum: 'block2', g: 0.24, pat: ['x...x...x...x...'] }], crew: CREW('dum', 'tom') } },
  cave: { name: '살금살금 동굴', bpm: 96, beats: 4, sub: 4, swing: 0.24, key: -3,
    chords: 'Am Am Dm Am F Dm E7 Am C G Am Em F Dm E7 Am',
    tunes: [{ inst: 'bell', g: 0.42, unit: 2, echo: [3, 0.38, 2], s: 'a4 . c5 . e5 . . . | . e5 c5 . a4:2 . . | d5 . f5 . a5 . . . | . e5 c5 . e5:2 . . | a5 . f5 . c5 . . f5 | . d5 f5 . d5:2 . . | e5 . g#5 . b5 . . g#5 | . e5 c5 . a4:2 . . | g5 . e5 . c5 e5 . . | d5 . b4 . g4 b4 . . | c5 . e5 . a5 e5 . . | g5:2 . . b4:2 . . | c5 f5 . a5 . f5 . . | a4 d5 . f5 . d5 . . | b4 . d5 . g#5 . e5 . | a5:2 . . . . . .' }],
    comps: [{ inst: 'pizz', g: 0.42, oct: 3, unit: 2, pat: ['0 . 2 . 3 . 2 .', '0 . 2 . 3 . 4 3'] }, { inst: 'bass', g: 0.44, oct: 2, unit: 2, pat: ['0 . . . 2 . . .', '0 . . . 2 . 1 .'] }, { inst: 'pad', g: 0.15, oct: 3, unit: 16, pat: ['x'] }],
    hits: { base: [{ drum: 'drop2', g: 0.2, pat: ['..............o.', '................', '......x.........', '................'] }, { drum: 'block2', g: 0.1, pat: ['..o...o...o...o.'] }],
      beat: [{ drum: 'kick', g: 0.44, pat: ['x.........o.....', 'x.........o...o.'] }, { drum: 'block', g: 0.16, pat: ['....x..o....x...'] }, { drum: 'hat', g: 0.16, pat: ['x.o.x.o.x.o.x.o.'] }],
      tense: [{ drum: 'kick', g: 0.5, pat: ['xx......xx......'] }, { drum: 'block2', g: 0.3, pat: ['x.o.x.o.x.o.x.o.'] }, { drum: 'hat', g: 0.2, pat: ['xoxoxoxoxoxoxoxo'] }], crew: CREW('tom', 'block2') } },
  storm: { name: '폭풍을 뚫고', bpm: 140, beats: 4, sub: 4, key: 0,
    chords: 'Cm Cm Ab Bb Cm Eb Fm G Ab Bb Gm Cm Ab Fm G Cm',
    tunes: [
      { inst: 'brass', g: 0.34, unit: 2, s: 'c5:3 . g4 c5 eb5 . | d5 eb5 . c5 g4:2 . . | c5:3 . ab4 c5 eb5 . | f5 eb5 . d5 bb4:2 . . | g5:3 . eb5 g5 c6 . | bb5 . g5 . eb5:2 . . | ab5 . f5 . c5 f5 ab5 . | g5:3 . d5 . b4 . | eb5:2 c5 . ab4 c5 eb5 . | f5:2 d5 . bb4 d5 f5 . | g5:2 d5 . bb4 d5 g5 . | eb5:2 g5 . c6:2 . . | c6 . ab5 . eb5 . ab5 . | ab5 . f5 . c5 . f5 . | g5 . b4 . d5 . f5 . | eb5:2 d5 . c5:2 . .' },
      { inst: 'whistle', g: 0.13, unit: 2, s: '.:8 | .:8 | .:8 | .:8 | c6:4 g5:4 | g5:4 bb5:4 | c6:4 ab5:4 | b5:6 .:2 | c6:4 eb6:4 | d6:4 bb5:4 | d6:4 bb5:4 | c6:6 .:2 | eb6:4 c6:4 | c6:4 ab5:4 | b5:4 d6:4 | c6:6 .:2' },
    ],
    comps: [{ inst: 'spic', g: 0.24, oct: 4, unit: 1, pat: ['0 . 0 2 . 2 0 . 0 . 0 2 . 2 1 .', '0 . 0 2 . 2 0 . 0 . 1 2 . 3 2 1'] }, { inst: 'bass', g: 0.5, oct: 2, unit: 2, pat: ['0 0 . 0 0 . 2 .', '0 0 . 0 2 . 1 .'] }],
    hits: { base: [{ drum: 'tom', g: 0.3, pat: ['x.......x.......'] }, { drum: 'shake', g: 0.12, pat: ['x.x.x.x.x.x.x.x.'] }],
      beat: [{ drum: 'kick', g: 0.52, pat: ['x...x...x...x...'] }, { drum: 'snare', g: 0.26, pat: ['....x.......x...', '....x.......x..o', '....x.......x...', '....x..o..o.x.oo'] }, { drum: 'hat', g: 0.17, pat: ['..x...x...x...x.'] }],
      tense: [{ drum: 'tom2', g: 0.4, pat: ['x..x..x.x..x..x.', 'x..x..x.x.x.x.xx'] }, { drum: 'hat', g: 0.2, pat: ['xoxoxoxoxoxoxoxo'] }, { drum: 'block2', g: 0.24, pat: ['x.x.x.x.x.x.x.x.'] }], crew: CREW('tom', 'snare') } },
  reef: { name: '가시 산호 행진', bpm: 132, beats: 4, sub: 4, key: 5,
    chords: 'Dm Dm Gm A Dm Bb Gm A F C Gm Dm Bb Gm A Dm',
    tunes: [
      { inst: 'marimba', g: 0.44, unit: 2, s: 'd5 . f5 a5 . f5 d5 . | e5 f5 . d5 a4:2 . . | g5 . bb5 a5 g5 . d5 . | e5 . c#5 e5 a5:2 . . | d5 . f5 a5 . d6 a5 . | bb5 . a5 f5 d5:2 . . | g5 a5 bb5 . g5 . d5 g5 | a5:3 . e5 c#5 a4 . | c6:2 a5 . f5 . a5 . | g5:2 e5 . c5 . e5 g5 | bb5 . a5 g5 . d5 g5 . | f5 e5 d5 . a4:2 . . | d5 . f5 bb5 . a5 f5 . | g5 . d5 g5 bb5 . a5 g5 | a5 . g5 e5 c#5 . e5 . | d5:3 . a4 . d5 .' },
      { inst: 'brass', g: 0.15, unit: 2, s: '.:8 | .:8 | .:8 | .:8 | .:8 | .:8 | .:8 | .:8 | a4:4 c5:4 | g4:4 e5:4 | d5:4 bb4:4 | a4:6 .:2 | f4:4 d5:4 | d5:4 bb4:4 | c#5:4 e5:4 | d5:6 .:2' },
    ],
    comps: [{ inst: 'pizz', g: 0.28, oct: 4, unit: 2, pat: ['. x . x . x . x', '. x . x . x x .'] }, { inst: 'bass', g: 0.48, oct: 2, unit: 2, pat: ['0:2 . 0 2:2 . .', '0:2 . 0 2 . 1 .'] }],
    hits: { base: [{ drum: 'block', g: 0.13, pat: ['..o..o....o..o..'] }, { drum: 'tom', g: 0.24, pat: ['x.......x.......'] }],
      beat: [{ drum: 'kick', g: 0.5, pat: ['x...x...x...x...', 'x...x...x..ox...'] }, { drum: 'clap', g: 0.2, pat: ['....x.......x...'] }, { drum: 'shake', g: 0.16, pat: ['x.o.x.o.x.o.x.oo'] }],
      tense: [{ drum: 'tom2', g: 0.38, pat: ['x..x..x.x..x..x.'] }, { drum: 'block2', g: 0.28, pat: ['x.x.x.x.x.x.x.xx'] }, { drum: 'hat', g: 0.2, pat: ['xoxoxoxoxoxoxoxo'] }], crew: CREW('tom', 'clap') } },
  gems: { name: '반짝이 동굴', bpm: 124, beats: 4, sub: 4, key: 7,
    chords: 'Cmaj7 D Bm Em Cmaj7 D G G Am Bm Cmaj7 D Em C D G',
    tunes: [{ inst: 'box', g: 0.4, unit: 2, echo: [3, 0.28, 1], s: 'e5 g5 b5 . g5 . e5 . | f#5 a5 . f#5 d5:2 . . | d5 f#5 b5 . a5 . f#5 . | g5:3 . e5 . b4 . | c5 e5 g5 . b5 . g5 . | a5 . f#5 . d5 f#5 a5 . | b5:3 . g5 . d5 . | g5:2 . d5 b4:2 . . | c5 . e5 . a5 . e5 . | d5 . f#5 . b5 . f#5 . | e5 . g5 . b5 . g5 . | a5:2 f#5 . d5:2 . . | b5 . g5 . e5 g5 b5 . | c6 . g5 . e5 g5 c6 . | a5 . f#5 a5 . f#5 d5 . | g5:3 . . . d5 .' }],
    comps: [{ inst: 'kalimba', g: 0.22, oct: 4, unit: 1, pat: ['0 . 1 . 2 . 3 . 2 . 1 . 2 . 3 .', '0 . 2 . 1 . 3 . 2 . 4 . 3 . 2 .'] }, { inst: 'bass', g: 0.4, oct: 2, unit: 2, pat: ['0:2 . 0 2:2 . .', '0:2 . 0 2 . 1 .'] }],
    hits: { base: [{ drum: 'drop', g: 0.16, pat: ['......x.......o.', '..........x.....'] }, { drum: 'shake', g: 0.13, pat: ['x.o.x.o.x.o.x.o.'] }, { drum: 'kick', g: 0.34, pat: ['x.......x.......'] }, { drum: 'block', g: 0.12, pat: ['....x..o....x...'] }] } },
  stars: { name: '별비 자장가', bpm: 92, beats: 3, sub: 4, key: 2,
    chords: 'D A Bm G D Em A A G A F#m Bm G Em A D',
    tunes: [
      { inst: 'box', g: 0.4, unit: 2, echo: [4, 0.3, 2], s: 'f#5:3 a5 d5:2 | e5:3 c#5 a4:2 | d5:2 f#5:2 b5:2 | b5:3 . g5:2 | a5:3 f#5 d5:2 | e5:2 g5:2 b4:2 | c#5:3 e5 a5:2 | a5:4 . . | b5:3 g5 d5:2 | c#5:2 e5:2 a5:2 | a5:3 f#5 c#5:2 | d5:4 f#5:2 | g5:2 b5:2 g5:2 | g5:3 e5 b4:2 | e5:2 c#5:2 e5:2 | d5:4 . .' },
      { inst: 'flute', g: 0.13, unit: 2, s: 'd5:6 | c#5:6 | b4:6 | d5:6 | f#5:6 | g5:6 | e5:6 | c#5:4 .:2 | d5:6 | e5:6 | c#5:6 | b4:6 | d5:6 | e5:6 | c#5:6 | d5:4 .:2' },
    ],
    comps: [{ inst: 'kalimba', g: 0.24, oct: 3, unit: 2, pat: ['0 2 3 4 3 2', '0 2 3 5 3 2'] }, { inst: 'pad', g: 0.18, oct: 3, unit: 12, pat: ['x'] }],
    hits: { base: [{ drum: 'drop2', g: 0.08, pat: ['............', '..........o.', '............', '......o.....'] }] } },
};
export const CHAPTER_THEME: ThemeId[] = ['river', 'ruin', 'cave', 'storm', 'reef'];

// ───── 악보 읽기
const CH: Record<string, number[]> = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] };
export function chord(s: string): { root: number; tones: number[] } { const m = /^([A-G])(#|b)?(.*)$/.exec(s)!; return { root: midi(m[1].toLowerCase() + (m[2] || '') + '0') % 12, tones: CH[m[3]] }; }
export interface Note { layer: Layer; inst: string; drum?: boolean; /** 스텝 */ at: number; len: number; n: number; v: number }
const tok = (s: string, bar: number, unit: number, where: string) => { let at = 0; const r = s.trim().split(/\s+/).map((q) => { const [a, l] = q.split(':'), d = (l ? +l : 1) * unit, e = { a, at, d }; at += d; return e; }); if (at !== bar) throw new Error(`${where}: 한 마디가 ${at / unit}칸(${bar / unit}칸이어야 함)`); return r; };
/** 악보를 음 목록으로 편다 */
export function notes(t: Theme): Note[] {
  const bar = t.beats * t.sub, ch = t.chords.split(' ').map(chord), out: Note[] = [];
  for (const u of t.tunes) {
    const bars = u.s.split('|'); if (bars.length !== ch.length) throw new Error(`${t.name} ${u.inst}: ${bars.length}마디`);
    bars.forEach((s, i) => { for (const q of tok(s, bar, u.unit, `${t.name} ${u.inst} ${i + 1}마디`)) if (q.a !== '.') { const n = midi(q.a) + (u.up || 0), acc = q.at % t.sub === 0 ? 1 : 0.82; out.push({ layer: 'lead', inst: u.inst, at: i * bar + q.at, len: q.d, n, v: u.g * acc }); if (u.echo) for (let k = 1; k <= u.echo[2]; k++) out.push({ layer: 'lead', inst: u.inst, at: i * bar + q.at + u.echo[0] * k, len: q.d, n, v: u.g * acc * u.echo[1] ** k }); } });
  }
  for (const u of t.comps) ch.forEach((c, i) => {
    const low = 12 * (u.oct + 1) + c.root - (c.root > 7 && u.oct >= 3 ? 12 : 0), at = (k: number) => low + c.tones[k % 3] + 12 * Math.floor(k / 3); // 반주는 세 음만 돌려 쓴다
    for (const q of tok(u.pat[i % u.pat.length], bar, u.unit, `${t.name} ${u.inst} 반주`)) {
      if (q.a === '.') continue;
      if (q.a === 'x') c.tones.slice(0, 4).forEach((v, k) => out.push({ layer: 'base', inst: u.inst, at: i * bar + q.at + (u.inst === 'pluck' ? k * 0.08 : 0), len: q.d, n: low + v, v: u.g * 0.72 }));
      else out.push({ layer: 'base', inst: u.inst, at: i * bar + q.at, len: q.d, n: at(+q.a), v: u.g });
    }
  });
  for (const l of LAYERS) for (const h of t.hits[l] || []) for (let i = 0; i < bars(t, l); i++) [...h.pat[i % h.pat.length]].forEach((c, k) => { const v = { x: 1, o: 0.6, '-': 0.35 }[c]; if (v) out.push({ layer: l, inst: h.drum, drum: true, at: i * bar + k, len: 1, n: 0, v: h.g * v }); });
  return out;
}
/** 층의 길이(마디) */
export const bars = (t: Theme, l: Layer) => (l === 'base' || l === 'lead' ? t.chords.split(' ').length : 4);
export const stepLen = (t: Theme) => Math.round(SR * 60 / t.bpm / t.sub);
export type Baked = Partial<Record<Layer, Wave>>;
/** 전체 크기를 맞추는 값: 구운 뒤 층마다 곱한다 */
export const GAIN = 0.42;

/** 조금씩 굽는다. 한 음을 얹을 때마다 쉬어서 화면이 끊기지 않게 한다 */
export function* bake(t: Theme): Generator<void, Baked> {
  const st = stepLen(t), bar = t.beats * t.sub, out: Baked = {}, made = new Map<string, Wave>();
  for (const l of LAYERS) if (l === 'base' || l === 'lead' || t.hits[l]?.length) out[l] = new Float32Array(st * bar * bars(t, l));
  const list = notes(t).sort((a, b) => (a.inst < b.inst ? -1 : a.inst > b.inst ? 1 : a.n - b.n || a.len - b.len)); let inst = '';
  for (const q of list) {
    if (q.inst !== inst) { inst = q.inst; made.clear(); }
    const key = q.n + ':' + q.len; let w = made.get(key); if (!w) { w = q.drum ? DRUM[q.inst]() : INST[q.inst](hz(q.n), q.len * st / SR); made.set(key, w); yield; }
    const b = out[q.layer]!, N = b.length, sw = t.swing && Math.floor(q.at) % 2 === 1 ? t.swing : 0; let p = Math.round((q.at + sw) * st) % N; const g = q.v * GAIN;
    for (let i = 0; i < w.length; i++) { b[p] += w[i] * g; if (++p === N) p = 0; } // 끝을 넘는 울림은 앞머리로 이어진다
    yield;
  }
  return out;
}
