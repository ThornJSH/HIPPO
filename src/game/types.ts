export interface Pt { x: number; y: number }

export type FishKind = 'red' | 'mini' | 'dash' | 'smart' | 'puff' | 'big';
export type BlockKind = 'stone' | 'floor' | 'sponge' | 'slime' | 'crumble';

export interface Block {
  x: number; y: number; w: number; h: number;
  /** 기울기(도) */ a?: number;
  kind?: BlockKind;
  move?: { dx: number; dy: number; period: number; phase?: number };
  /** 도/초 */ spin?: number;
}
export interface Nest { x: number; y: number; kind: FishKind; n: number; /** 첫 마리가 나오는 때(초) */ at?: number; /** 간격(초) */ gap?: number }
export interface Hazard { kind: 'urchin' | 'jelly'; x: number; y: number; r: number; move?: Block['move'] }
export interface Current { x: number; y: number; w: number; h: number; ax: number; ay: number }
export interface Rock { x: number; r: number; at: number }
export interface Log { x: number; y: number; len: number; a?: number }

/** 협동 들어올리기: 몇 마리가, 몇 초마다, 얼마나 세게 */
export interface Crew { size: number; every: number; power: number }

/** 사람이 짠 단계 배치 */
export interface Layout {
  name: string;
  tip?: string;
  hippo: Pt;
  blocks: Block[];
  nests: Nest[];
  hazards?: Hazard[];
  currents?: Current[];
  rocks?: Rock[];
  logs?: Log[];
  time?: number;
  dark?: boolean;
  /** 협동 들어올리기를 끄려면 false(11단계부터 저절로 켜진다) */
  lift?: false;
  /** 지형만으로도 어려운 단계는 틈새꾼을 이만큼 뺀다 */ calm?: number;
}

/** 도구(tools/tune.ts)가 모의 플레이로 정한 값 */
export interface Tuned {
  /** 물고기 수 배율 */ count: number;
  /** 물고기 속도 배율 */ speed: number;
  ink: number;
  /** 이만큼 이하로 쓰면 잉크 별 */ par: number;
  pearl: Pt;
  /** 별 셋을 모두 받는 선(힌트로도 씀) */ hint: number[];
  /** 아무렇게나 그은 선의 성공률(%) */ rate: number;
  /** 모의 플레이어가 깨기까지 걸린 평균 시도 수 */ tries: number;
  /** 힌트 선만으로는 못 버텨 하품까지 써야 하면 1 */ help?: 1;
}

/** 난이도: 쉬움, 보통, 어려움 */
export type Level = 'easy' | 'normal' | 'hard';
/** 난이도마다 다른 것: 피라니아가 얼마나 자유롭게 움직이나 */
export interface Free {
  /** 옆으로 휘어 들어오는 정도(0이면 곧장) */ roam: number;
  /** 틈새꾼 수 */ scouts: number;
  /** 틈새꾼이 노려보는 시간, 달려드는 빠르기 배율, 다시 도는 사이 쉬는 시간 */ stare: number; dive: number; rest: number;
}

export type Stage = Layout & Tuned & Free & { level: Level; no: number; chapter: number; time: number; yawn: boolean; crew: Crew | null };
