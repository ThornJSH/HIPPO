// 진행 기록. 별은 비트로 적는다: 1 지키기, 2 잉크, 4 진주
import type { Level } from './game/types.ts';
import { LAYOUTS } from './game/stages.ts';
/** v3: 50단계를 새로 짠 뒤의 기록. v2(처음 50단계의 번호)는 건드리지 않고 남겨 두고, 처음 켤 때 한 번 옮겨 온다 */
const KEY = 'save-baby-hippo.v3', V2 = 'save-baby-hippo.v2';
type Stars = Record<string, number>;
export interface Save {
  /** 보통의 별 */ stars: Stars;
  /** 쉬움과 어려움의 별 */ more: { easy: Stars; hard: Stars }; level: Level;
  /** 지금은 없는 옛 단계의 별(처음 번호 → 별). 숨은 방을 여는 데에 함께 센다 */ past: Record<Level, Stars>;
  sound: boolean; /** 배경음악 */ music: boolean; last: number; seen: Record<string, number>; open: boolean;
  /** 숨은 방 최고 기록(방 번호 → 점수). 한 번이라도 끝까지 놀면 생긴다 */ rooms: Record<string, number>;
  /** 10단계마다의 잔치(1~5 → 논 횟수). 한 번 놀면 선물을 받은 것이다 */ party: Record<string, number>;
  /** 벗어 둔 장식 */ off: Record<string, number>;
}
export const fresh = (): Save => ({ stars: {}, more: { easy: {}, hard: {} }, past: { easy: {}, normal: {}, hard: {} }, level: 'normal', sound: true, music: true, last: 1, seen: {}, open: false, rooms: {}, party: {}, off: {} });

/** 처음 50단계의 기록을 지금 번호로 옮긴다. 없어진 단계의 별은 past에 그대로 둔다 */
export function migrate(old: any): Save {
  const s: Save = { ...fresh(), ...old, more: { easy: {}, hard: {} }, past: fresh().past, party: {}, off: {} }, no = new Map(LAYOUTS.map((l, i) => [l.id, i + 1]));
  const move = (from: Stars = {}, past: Stars) => { const o: Stars = {}; for (const k in from) { const to = no.get(+k); if (to) o[to] = from[k]; else past[k] = from[k]; } return o; };
  s.stars = move(old.stars, s.past.normal); s.more.easy = move(old.more?.easy, s.past.easy); s.more.hard = move(old.more?.hard, s.past.hard);
  let at = old.last || 1; while (!no.has(at) && at < 50) at++; s.last = no.get(at) || 1;
  if (old.wear === false) s.off = { pin: 1, crown: 1 }; delete (s as any).wear;
  return s;
}
export function load(): Save {
  try {
    const now = localStorage.getItem(KEY), was = now ? null : localStorage.getItem(V2); if (was) { const m = migrate(JSON.parse(was)); store(m); return m; }
    const s = JSON.parse(now || '{}'), f = fresh(); return { ...f, ...s, more: { ...f.more, ...s.more }, past: { ...f.past, ...s.past } }; // 없는 칸만 기본값으로
  } catch { return fresh(); }
}
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장이 막힌 곳에서도 게임은 된다 */ } }
export const count = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
export const starsOf = (s: Save, v: Level = s.level) => (v === 'normal' ? s.stars : s.more[v]);
const top = (l: Stars[]) => { const o: Stars = {}; for (const m of l) for (const k in m) if (count(m[k]) > count(o[k] || 0)) o[k] = m[k]; return o; };
/** 세 난이도를 합친 기록: 단계마다 별이 가장 많은 것. 단계 열기는 이것으로 센다 */
export const best = (s: Save) => top([s.stars, s.more.easy, s.more.hard]);
/** 숨은 방을 여는 데 세는 기록: 지금 단계에, 없어진 옛 단계에서 받은 별을 더한다 */
export function feats(s: Save) { const o = best(s), p = top([s.past.normal, s.past.easy, s.past.hard]); for (const k in p) o['옛' + k] = p[k]; return o; }
