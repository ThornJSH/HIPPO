// 진행 기록. 별은 비트로 적는다: 1 지키기, 2 잉크, 4 진주
const KEY = 'save-baby-hippo.v2';
export interface Save { stars: Record<string, number>; sound: boolean; last: number; seen: Record<string, number>; open: boolean }
export const fresh = (): Save => ({ stars: {}, sound: true, last: 1, seen: {}, open: false });
export function load(): Save {
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...fresh(), ...s }; } catch { return fresh(); }
}
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장이 막힌 곳에서도 게임은 된다 */ } }
export const count = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
