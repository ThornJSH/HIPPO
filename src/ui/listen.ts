// 소리 들어 보기. 시험판(HIPPO_TEST)의 첫 화면에서만 들어온다. 단계까지 가지 않고 음악과 효과음을 하나씩 들어 볼 수 있다.
import { CALM } from '../audio.ts';
import type { Mood } from '../audio.ts';
import { FX } from '../sound/fx.ts';
import { THEMES } from '../sound/music.ts';
import type { ThemeId } from '../sound/music.ts';
import { INK, txt } from '../render/art.ts';
import type { App } from './app.ts';

const WHERE: Record<ThemeId, string> = { title: '첫 화면', river: '1장', kelp: '잔치', ruin: '2장', cave: '3장', storm: '4장', reef: '5장', gems: '숨은 방 1', stars: '숨은 방 2' };
const STATE: [string, Partial<Mood>][] = [['긋기 전', {}], ['막는 중', { run: true }], ['위급할 때', { run: true, danger: 1 }], ['영차', { run: true, crew: true, danger: 0.4 }], ['느린 화면', { run: true, slow: true }], ['하품', { run: true, sleepy: true }]];
export class ListenView {
  app: App; id: ThemeId = 'river'; state = 0; page = 0; private last = ''; private n = 0;
  constructor(app: App) { this.app = app; }
  score() { const S = this.app.host.sound; S.theme(this.id); S.feel({ ...CALM, ...STATE[this.state][1] }); }
  draw() {
    const a = this.app, c = a.c, h = a.vh, grid = (n: number, cols: number, y: number, rh: number, f: (i: number, x: number, y: number, w: number) => void) => { const w = (372 - (cols - 1) * 8) / cols; for (let i = 0; i < n; i++) f(i, 14 + (i % cols) * (w + 8), y + Math.floor(i / cols) * rh, w); };
    c.fillStyle = 'rgba(10,30,50,.55)'; c.fillRect(-a.ox, 0, 400 + a.ox * 2, h);
    a.icon('back', 28, 30, 'back', () => { a.screen = 'title'; }); a.soundIcons(372, 30); txt(c, '소리 들어 보기', 178, 31, 24, '#fff', { stroke: INK, sw: 6 });
    const chip = (id: string, x: number, y: number, w: number, hh: number, s: string, on: boolean, fn: () => void, size = 15) => { a.pill(x, y, w, hh, on ? '#ff9d2b' : 'rgba(255,255,255,.92)', 12); txt(c, s, x + w / 2, y + hh / 2 + 1, size, on ? '#fff' : INK, { max: w - 8 }); a.addBtn(id, x, y, w, hh, fn); };
    txt(c, '배경음악', 14, 70, 17, '#ffd84a', { align: 'left', stroke: INK, sw: 4 });
    const ids = Object.keys(THEMES) as ThemeId[];
    grid(9, 3, 84, 40, (i, x, y, w) => chip('th' + i, x, y, w, 34, `${WHERE[ids[i]]}  ${THEMES[ids[i]].name}`, this.id === ids[i], () => { this.id = ids[i]; this.state = Math.min(this.state, i && i < 7 ? 5 : 1); }));
    txt(c, '상황에 따라 바뀌는 모습', 14, 258, 17, '#ffd84a', { align: 'left', stroke: INK, sw: 4 });
    grid(6, 3, 272, 40, (i, x, y, w) => chip('st' + i, x, y, w, 34, STATE[i][0], this.state === i, () => { this.state = i; }));
    const ks = Object.keys(FX), rows = Math.max(4, Math.floor((h - 384 - 44) / 38)), per = rows * 3, pages = Math.ceil(ks.length / per); this.page = Math.min(this.page, pages - 1);
    txt(c, '효과음', 14, 366, 17, '#ffd84a', { align: 'left', stroke: INK, sw: 4 });
    grid(Math.min(per, ks.length - this.page * per), 3, 380, 38, (i, x, y, w) => { const k = ks[this.page * per + i]; chip('fx' + k, x, y, w, 32, FX[k].name, false, () => { this.n = this.last === k ? this.n + 1 : 0; this.last = k; a.host.sound.play(k, k === 'draw' ? 1 - (this.n % 12) / 12 : k === 'thread' || k === 'catch' ? 1 + this.n % 12 : k === 'star' ? this.n % 3 : k === 'hit' ? 180 : k === 'thud' ? 900 : 1); }, 14); });
    if (pages > 1) chip('more', 130, h - 40, 140, 30, `효과음 더 보기 ${this.page + 1}/${pages}`, false, () => { this.page = (this.page + 1) % pages; }, 14);
  }
}
