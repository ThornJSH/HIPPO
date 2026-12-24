// 진행 기록. 별은 비트로 적는다: 1 지키기, 2 잉크, 4 진주
const KEY = 'save-baby-hippo.v2';
export interface Save {
  stars: Record<string, number>; sound: boolean; /** 배경음악 */ music: boolean; last: number; seen: Record<string, number>; open: boolean;
  /** 숨은 방 최고 기록(방 번호 → 점수). 한 번이라도 끝까지 놀면 생긴다 */ rooms: Record<string, number>;
  /** 숨은 방에서 받은 장식을 달고 다닐지 */ wear: boolean;
}
export const fresh = (): Save => ({ stars: {}, sound: true, music: true, last: 1, seen: {}, open: false, rooms: {}, wear: true });
export function load(): Save {
  // 예전 기록에 없는 칸만 기본값으로 채운다(별과 진행은 그대로)
  try { const s = JSON.parse(localStorage.getItem(KEY) || '{}'); return { ...fresh(), ...s }; } catch { return fresh(); }
}
export function store(s: Save) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장이 막힌 곳에서도 게임은 된다 */ } }
export const count = (bits: number) => (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
