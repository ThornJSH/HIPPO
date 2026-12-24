// 진행 기록. 별은 비트로 적는다: 1 지키기, 2 잉크, 4 진주
import type { Level } from './game/types.ts';
const KEY = 'save-baby-hippo.v2';
export interface Save {
  /** 보통의 별. 난이도가 생기기 전의 기록도 여기에 그대로 있다 */ stars: Record<string, number>;
  /** 쉬움과 어려움의 별 */ more: { easy: Record<string, number>; hard: Record<string, number> }; level: Level;
  sound: boolean; /** 배경음악 */ music: boolean; last: number; seen: Record<string, number>; open: boolean;
  /** 숨은 방 최고 기록(방 번호 → 점수). 한 번이라도 끝까지 놀면 생긴다 */ rooms: Record<string, number>;
  /** 숨은 방에서 받은 장식을 달고 다닐지 */ wear: boolean;
}
export const fresh = (): Save => ({ stars: {}, more: { easy: {}, hard: {} }, level: 'normal', sound: true, music: true, last: 1, seen: {}, open: false, rooms: {}, wear: true });
export function load(): Save {
  // 예전 기록에 없는 칸만 기본값으로 채운다(별과 진행은 그대로)
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...fresh(), ...s, more: { ...fresh().more, ...s.more } }; } catch { return fresh(); }
}
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장이 막힌 곳에서도 게임은 된다 */ } }
export const count = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
export const starsOf = (s: Save, v: Level = s.level) => (v === 'normal' ? s.stars : s.more[v]);
/** 세 난이도를 합친 기록: 단계마다 별이 가장 많은 것. 단계 열기와 숨은 방은 이것으로 센다 */
export function best(s: Save) { const o: Record<string, number> = { ...s.stars }; for (const m of [s.more.easy, s.more.hard]) for (const k in m) if (count(m[k]) > count(o[k] || 0)) o[k] = m[k]; return o; }
