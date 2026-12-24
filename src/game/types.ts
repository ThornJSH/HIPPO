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
}

export type Stage = Layout & Tuned & { no: number; chapter: number; time: number; yawn: boolean };
