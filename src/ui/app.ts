// 화면 흐름(첫 화면, 단계 고르기, 놀이)과 손가락 입력. DOM을 직접 만지지 않아 도구에서도 돌려 볼 수 있다.
import { CHAPTERS, LEVELS, makeStage, STAGE_COUNT } from '../game/stages.ts';
import { DT, Sim, YAWN } from '../game/sim.ts';
import type { Fish } from '../game/sim.ts';
import { blockedAt, extend, length, MIN_LEN, smooth } from '../game/stroke.ts';
import type { FishKind, Level, Pt, Stage } from '../game/types.ts';
import { circle, drawFish, drawHippo, FONT, INK, rr, star, txt } from '../render/art.ts';
import type { Ctx, Images } from '../render/art.ts';
import { Scene } from '../render/scene.ts';
import { best, count, feats, starsOf, store } from '../save.ts';
import type { Save } from '../save.ts';
import { CALM } from '../audio.ts';
import type { Mood, Sound } from '../audio.ts';
import { CHAPTER_THEME } from '../sound/music.ts';
import type { ThemeId } from '../sound/music.ts';
import { ListenView } from './listen.ts';
import { roomOpen } from '../game/bonus.ts';
import type { RoomId } from '../game/bonus.ts';
import { drawClam, twinkle } from '../render/bonus.ts';
import { BonusView } from './bonus.ts';
import { GIFTS, PARTIES } from '../game/party.ts';
import type { Gift, PartyId } from '../game/party.ts';
import { drawBox } from '../render/party.ts';
import type { Wear } from '../render/party.ts';
import { PartyView } from './party.ts';
import { ClosetView } from './closet.ts';
import { advise, follow } from '../game/coach.ts';

type Screen = 'title' | 'map' | 'play' | 'bonus' | 'party' | 'closet' | 'listen';
interface Btn { x: number; y: number; w: number; h: number; id: string; fn: () => void }
export interface Host { sound: Pick<Sound, 'play' | 'on' | 'music' | 'unlock' | 'theme' | 'feel'>; buzz: (ms: number | number[]) => void; make: (w: number, h: number) => HTMLCanvasElement; test?: boolean }

const WHY = {
  fish: ['앗, 물렸어요!', '빈틈으로 피라니아가 들어왔어요'], fall: ['풍덩!', '하마가 아래로 떨어졌어요'], urchin: ['따끔!', '하마가 성게에 닿았어요'],
  jelly: ['찌릿!', '하마가 해파리에 닿았어요'], rock: ['쿵!', '떨어지는 돌에 맞았어요'],
};

const LEVEL_COLOR: Record<Level, string> = { easy: '#4bb54a', normal: '#ff9d2b', hard: '#e0453a' };

export class App {
  c: Ctx; host: Host; save: Save; scene: Scene; img: Images;
  screen: Screen = 'title';
  t = 0;
  // 화면 크기: 가로 400칸 기준. 위아래로 남는 만큼 vh가 늘어난다.
  sw = 400; sh = 700; dpr = 1; s = 1; ox = 0; vh = 700; oy = 0;
  st!: Stage; sim!: Sim;
  no = 1;
  fails: Record<number, number> = {};
  chapter = 0;
  private acc = 0;
  private raw: Pt[] = [];
  private line: Pt[] = [];
  private lineLen = 0;
  private bad = false;
  private down: { x: number; y: number; at: number; btn: Btn | null; moved: boolean } | null = null;
  private btns: Btn[] = [];
  private pearl = 0; private gotPearl = false;
  private intro = 0; private winT = 0; private loseT = 0; private hint = false; private slow = 1;
  private bits = 0; private wasFull = false; private deny = 0; private lastTick = 0; private starSnd = 0;
  /** 숨은 방 */ bonus: BonusView | null = null;
  /** 10단계마다의 잔치 */ party: PartyView | null = null; /** 옷장 */ closet = new ClosetView(this);
  /** 힌트를 보고 시작했으면 막는 동안 덧그을 곳도 알려 준다 */ private guided = false; private guide: Pt[] | null = null; private guideAt = 0;
  /** 끊어지는 덩굴 안내를 띄운 횟수, 지금 띄운 말과 때 */ private news: Record<string, number> = {}; private flash: { s: string; at: number } | null = null;
  /** 소리 들어 보기(시험판에만) */ listen: ListenView | null = null;
  /** 틈새꾼 안내를 띄운 횟수와 때 */ private told = 0; private warn = 0;
  private fear = 0; private scared = false; private snoreAt = 0;
  /** 잠긴 조개나 별을 눌렀을 때 잠깐 뜨는 말 */ private toast: { s: string; x: number; y: number; at: number } | null = null;
  private swim: { f: Fish; y: number; v: number }[] = [];

  constructor(c: Ctx, img: Images, save: Save, host: Host) {
    this.c = c; this.img = img; this.save = save; this.host = host; this.scene = new Scene(img, host.make);
    host.sound.on = save.sound; host.sound.music = save.music;
    const ks: FishKind[] = ['red', 'mini', 'dash', 'smart', 'puff', 'gnaw', 'mini'];
    this.swim = ks.map((kind, i) => ({ y: 0.1 + i * 0.13, v: (i % 2 ? -1 : 1) * (34 + i * 7), f: { kind, b: { x: (i * 131) % 440, y: 0, vx: i % 2 ? -60 : 60, vy: 0 } as any, born: 0, ph: i * 1.7, recoil: 0, sleep: 0, gen: 0, spread: 0, mode: 0, timer: 0, dx: 1, dy: 0, face: 1, crew: false, rush: 0 } }));
    this.chapter = Math.floor((Math.min(save.last, STAGE_COUNT) - 1) / 10);
    this.no = Math.min(save.last, STAGE_COUNT);
    this.load(this.no); this.intro = 9; this.dress();
  }

  resize(w: number, h: number, dpr: number) {
    this.sw = w; this.sh = h; this.dpr = dpr;
    this.s = Math.min(w / 400, h / 700);
    this.vh = h / this.s; this.ox = (w / this.s - 400) / 2;
    this.oy = (this.vh - 700) * 0.6; // 남는 높이는 위에 조금 더 준다
  }

  get unlocked() { if (this.save.open) return STAGE_COUNT; let m = 0; const b = best(this.save); for (const k in b) if (b[k] & 1) m = Math.max(m, +k); return Math.min(STAGE_COUNT, m + 1); }
  get total() { let n = 0; const s = this.stars; for (const k in s) n += count(s[k]); return n; }
  /** 지금 난이도의 별 */
  get stars() { return starsOf(this.save); }
  setLevel(v: Level) { if (v === this.save.level) return; this.save.level = v; this.fails = {}; store(this.save); }

  private load(no: number) {
    this.no = no; this.st = makeStage(no - 1, {}, this.save.level); this.sim = new Sim(this.st); this.scene.reset(); this.scene.remember(this.sim);
    this.raw = []; this.line = []; this.lineLen = 0; this.bad = false; this.acc = 0; this.pearl = 0; this.gotPearl = false;
    this.fear = 0; this.scared = false; this.snoreAt = 1.2; this.winT = this.loseT = 0; this.hint = false; this.guided = false; this.guide = null; this.guideAt = 0; this.flash = null; this.wasFull = false; this.bits = 0; this.slow = 1; this.starSnd = 0; this.lastTick = 0;
  }
  play(no: number) { this.load(no); this.intro = 0; this.screen = 'play'; this.hint = no === 1 && !best(this.save)[1]; /* 처음이면 따라 긋게 */ this.save.last = no; store(this.save); }
  // ───── 숨은 방: 조건을 채우면 다음 단계로 가는 길에 한 번 저절로 열리고, 그 뒤로는 3장의 조개와 첫 화면의 별로 들어간다
  isOpen(id: RoomId) { return roomOpen(id, feats(this.save)) || this.save.rooms[id] !== undefined; }
  enter(id: RoomId, after: () => void) { this.bonus = new BonusView(this, id, after); this.screen = 'bonus'; this.down = null; }
  private visit(id: RoomId, after: () => void) { this.save.seen['room' + id] = 1; store(this.save); this.enter(id, after); }
  /** 아직 선물을 받지 않은 잔치가 있으면 그리로, 새로 열린 숨은 방이 있으면 들렀다 간다. 한 번에 하나씩만, 잔치가 먼저다 */
  private detour(go: () => void) {
    const p = this.waiting; if (p) { this.feast(p, go); return; }
    const id = ([1, 2] as RoomId[]).find((i) => roomOpen(i, feats(this.save)) && !this.save.seen['room' + i]);
    if (id) this.visit(id, go); else go();
  }
  // ───── 잔치와 옷장
  private reached(id: PartyId) { return !!(best(this.save)[id * 10] & 1) || !!this.save.party[id]; }
  /** 선물을 받으러 갈 수 있는 첫 잔치 */
  get waiting() { return ([1, 2, 3, 4, 5] as PartyId[]).find((i) => this.reached(i) && !this.save.party[i]); }
  feast(id: PartyId, after: () => void) { this.party = new PartyView(this, id, after); this.screen = 'party'; this.down = null; }
  owns(g: Gift) { const s = this.save; return g === 'pin' ? s.rooms[1] !== undefined : g === 'crown' ? s.rooms[2] !== undefined : !!s.party[([1, 2, 3, 4, 5] as PartyId[]).find((i) => PARTIES[i].gift === g)!]; }
  /** 달거나 벗는다. 같은 자리의 다른 장식은 벗는다 */
  put(g: Gift, on: boolean) { const off = this.save.off; if (!on) off[g] = 1; else { delete off[g]; for (const k of Object.keys(GIFTS) as Gift[]) if (k !== g && GIFTS[k].slot === GIFTS[g].slot && this.owns(k)) off[k] = 1; } this.dress(); }
  save_() { store(this.save); }
  /** 받은 장식 가운데 벗어 두지 않은 것을 입힌다 */
  dress() { const w: Wear = {}, used = new Set<string>(); for (const k of (Object.keys(GIFTS) as Gift[]).reverse()) if (this.owns(k) && !this.save.off[k] && !used.has(GIFTS[k].slot)) { w[k] = true; used.add(GIFTS[k].slot); } this.scene.wear = Object.keys(w).length ? w : null; }
  get dragging() { return !!this.down && this.down.moved; }
  retry(hint = false) { const it = this.intro; this.load(this.no); this.intro = Math.max(it, 1.6); this.hint = hint; }

  // ───────── 입력
  private toStage(x: number, y: number): Pt { return { x: x / this.s - this.ox, y: y / this.s - this.oy }; }
  pointer(type: 'down' | 'move' | 'up' | 'cancel', px: number, py: number) {
    const u = { x: px / this.s - this.ox, y: py / this.s };
    if (type === 'down') {
      this.host.sound.unlock();
      const b = this.btns.slice().reverse().find((q) => u.x >= q.x && u.x <= q.x + q.w && u.y >= q.y && u.y <= q.y + q.h) || null;
      this.down = { x: px, y: py, at: this.t, btn: b, moved: false };
      if (!b && this.screen === 'play') this.pen(this.toStage(px, py), true);
      if (!b && this.screen === 'bonus') this.bonus!.pen(this.toStage(px, py), true);
      if (!b && this.screen === 'party') this.party!.pen(this.toStage(px, py), true);
      return;
    }
    if (!this.down) return;
    if (Math.hypot(px - this.down.x, py - this.down.y) > 9) this.down.moved = true;
    if (type === 'move') { if (!this.down.btn && this.screen === 'party') this.party!.pen(this.toStage(px, py), false); if (!this.down.btn && this.screen === 'bonus') this.bonus!.pen(this.toStage(px, py), false); if (!this.down.btn && this.screen === 'play') this.pen(this.toStage(px, py), false); return; }
    const d = this.down; this.down = null;
    this.host.sound.unlock(); // 휴대폰은 손을 뗄 때 소리가 풀린다
    if (this.screen === 'bonus' && !d.btn) { this.bonus!.release(type === 'up' && !d.moved && this.t - d.at < 0.35); return; }
    if (this.screen === 'party' && !d.btn) { this.party!.release(); return; }
    if (type === 'cancel') { this.commit(); return; }
    if (d.btn) { const q = d.btn; if (u.x >= q.x - 12 && u.x <= q.x + q.w + 12 && u.y >= q.y - 12 && u.y <= q.y + q.h + 12) { if (!q.id.startsWith('fx')) this.host.sound.play('tap'); q.fn(); } return; }
    if (this.screen === 'map') { const dx = (px - d.x) / this.s; if (Math.abs(dx) > 50) this.page(dx < 0 ? 1 : -1); return; }
    if (this.screen !== 'play') return;
    if (this.sim.phase === 'run' && !d.moved && this.t - d.at < 0.35) { this.raw = []; this.line = []; this.lineLen = 0; this.yawn(); return; }
    this.commit();
  }
  private yawn() {
    if (!this.st.yawn) return;
    if (this.sim.yawn()) { this.host.buzz(30); this.wasFull = false; } else this.deny = 0.4;
  }
  private get grafting() { return this.sim.phase === 'run' && this.raw.length > 0 && !!this.down && this.down.moved; }

  private pen(p: Pt, first: boolean) {
    const sim = this.sim;
    if (sim.phase !== 'ready' && sim.phase !== 'run') return;
    const left = sim.inkLeft;
    if (sim.phase === 'run' && left < 14) return;
    this.intro = Math.max(this.intro, 1.6);
    if (!this.raw.length) {
      this.bad = blockedAt(p.x, p.y, this.st, sim.w.solids, sim.hippo);
      if (!this.bad) this.raw = [p];
      else if (first && sim.phase === 'ready') this.host.sound.play('bad');
      return;
    }
    if (this.lineLen >= left - 0.5) { this.bad = false; return; }
    this.bad = extend(this.raw, p, this.st, sim.w.solids, sim.hippo);
    if (this.bad) this.host.sound.play('bad');
    this.line = smooth(this.raw, left, sim.w.solids);
    const was = this.lineLen; this.lineLen = Math.min(left, length(this.line));
    if (this.lineLen > was + 2) this.host.sound.play('draw', 1 - this.lineLen / this.st.ink);
  }
  private onPearl(p: Pt[]) { return p.some((q) => Math.hypot(q.x - this.st.pearl.x, q.y - this.st.pearl.y) < 17); }
  private commit() {
    const sim = this.sim, l = this.line, len = this.lineLen;
    this.raw = []; this.line = []; this.lineLen = 0; this.bad = false;
    if (sim.phase === 'ready') {
      if (l.length < 2 || len < MIN_LEN) return;
      sim.start(l, len); this.guided = this.hint; this.hint = false; this.host.sound.play('set'); this.host.buzz(12);
    } else if (sim.phase === 'run' && l.length >= 2 && len >= 14) { sim.graft(l, len); this.guide = null; this.guideAt = sim.t + 0.35; this.host.buzz(12); } else return;
    if (!this.gotPearl && this.onPearl(l)) { this.gotPearl = true; this.pearl = 0.01; this.host.sound.play('pearl'); this.scene.say(this.st.pearl.x, this.st.pearl.y - 20, '진주!', '#ffe3f4'); }
  }
  key(k: string) {
    if (this.screen === 'listen') { if (k === 'Escape') this.screen = 'title'; return; }
    if (this.screen === 'closet') { if (k === 'Escape') this.screen = 'title'; return; }
    if (this.screen === 'party') { if (k === 'Escape' || (k === 'Enter' && this.party!.endT > 1.5)) this.party!.after(); return; }
    if (this.screen === 'bonus') { if (k === ' ') this.bonus!.yawn(); if (k === 'Escape') this.bonus!.after(); if (k === 'Enter' && this.bonus!.endT > 1.4) this.bonus!.after(); return; }
    if (this.screen === 'play') {
      if (k === 'r' || k === 'R') this.retry();
      else if (k === 'Escape') this.screen = 'map';
      else if (k === ' ') this.yawn();
      else if (k === 'Enter' && this.winT > 1) this.next();
    } else if (this.screen === 'map') { if (k === 'ArrowRight') this.page(1); if (k === 'ArrowLeft') this.page(-1); if (k === 'Escape') this.screen = 'title'; } else if (k === 'Enter' || k === ' ') this.detour(() => this.play(this.no));
  }
  private page(d: number) { this.chapter = Math.max(0, Math.min(4, this.chapter + d)); }
  private next() { this.detour(() => { if (this.no < STAGE_COUNT) this.play(this.no + 1); else { this.chapter = 4; this.screen = 'map'; } }); }

  // ───────── 시간
  tick(dtReal: number) {
    const dt = Math.min(0.05, dtReal); this.t += dt; this.deny -= dt; this.score(dt);
    if (this.screen === 'bonus') { this.bonus!.tick(dt); return; }
    if (this.screen === 'party') { this.party!.tick(dt); return; }
    if (this.screen !== 'play') return;
    const sim = this.sim; this.intro += dt;
    const want = this.grafting ? 0.14 : this.loseT > 0 && this.loseT < 0.5 ? 0.25 : 1;
    this.slow += (want - this.slow) * Math.min(1, dt * 22);
    if (sim.phase !== 'ready') {
      this.acc += dt * this.slow; let n = 0;
      while (this.acc >= DT && n++ < 4) {
        this.acc -= DT; this.scene.remember(sim);
        if (sim.phase === 'run') sim.step(); else sim.coast();
        this.noise();
        this.scene.events(sim); sim.events.length = 0;
      }
      if (n > 4) this.acc = 0;
      if (this.guided && sim.phase === 'run' && sim.t >= this.guideAt && !this.grafting) { this.guideAt = sim.t + 0.25; const a = sim.inkLeft > 40 ? advise(sim) : null; this.guide = a && follow(a.path, this.st, sim.w.solids, sim.inkLeft, 14, sim.hippo); }
      if (sim.phase !== 'run') this.guide = null;
    }
    if (this.pearl > 0) this.pearl += dt * 2.5;
    if (sim.phase === 'run') {
      if (sim.gauge >= 1 && !this.wasFull) { this.wasFull = true; this.host.sound.play('full'); }
      const s = Math.ceil(sim.left); if (s <= 3 && s !== this.lastTick && s > 0) { this.lastTick = s; this.host.sound.play('tick'); }
    } else if (sim.phase === 'won') {
      if (!this.winT) this.finish();
      this.winT += dt; const q = Math.floor((this.winT - 1) / 0.28);
      if (q >= 0 && q < 3 && q >= this.starSnd) { this.starSnd = q + 1; if (this.bits & (1 << q)) this.host.sound.play('star', q); }
    } else if (sim.phase === 'lost') {
      if (!this.loseT) { this.fails[this.no] = (this.fails[this.no] || 0) + 1; this.raw = []; this.line = []; this.lineLen = 0; }
      this.loseT += dt;
    }
    this.scene.tick(dt * Math.max(0.3, this.slow));
  }
  /** 지금 화면과 상황에 맞는 배경음악 */
  private score(dt: number) {
    const S = this.host.sound, sim = this.sim, m: Mood = { ...CALM }; let id: ThemeId = 'title';
    if (this.screen === 'listen') { this.listen!.score(); return; }
    if (this.screen === 'party' || this.screen === 'closet') { S.theme('kelp'); S.feel(m); return; }
    if (this.screen === 'bonus') { const b = this.bonus!; id = b.id === 1 ? 'gems' : 'stars'; m.hush = b.room.done; m.sleepy = b.room.yawning > 0.1; m.lost = b.at < 1.1; } // 문이 열릴 때는 문소리만
    else if (this.screen === 'play') {
      id = CHAPTER_THEME[this.st.chapter]; const run = sim.phase === 'run', hot = !run ? 0 : sim.left <= 3 || sim.danger < 16 ? 1 : sim.danger < 34 ? 0.55 : 0;
      this.fear += (hot - this.fear) * Math.min(1, dt * (hot > this.fear ? 4 : 1.6)); // 깜빡거리지 않게 천천히 따라간다
      m.run = run; m.danger = this.fear; m.crew = run && !!sim.squad; m.slow = this.grafting; m.sleepy = run && sim.yawning > 0.1; m.hush = sim.phase === 'won'; m.lost = sim.phase === 'lost';
      if (run && sim.danger < 9 && !this.scared) { this.scared = true; S.play('eek'); } else if (sim.danger > 40) this.scared = false;
      if (run && sim.t > this.snoreAt && sim.fish.filter((f) => f.sleep > YAWN.stir).length >= 3) { this.snoreAt = sim.t + 1.1; S.play('snore'); }
    }
    S.theme(id); S.feel(m);
  }
  private noise() {
    const S = this.host.sound;
    for (const e of this.sim.events) {
      if (e.t === 'win') { S.play('win'); this.host.buzz([20, 40, 20]); }
      else if (e.t === 'lose') { S.play('pop'); this.host.buzz(120); }
      else S.play(e.t, e.v);
      if (e.t === 'fray') this.tell('fray', '덩굴이 해졌어요! 그 위로 덧그어요'); else if (e.t === 'snap') { this.tell('snap', '끊어졌어요! 벌어진 틈을 이어 그어요'); this.host.buzz(40); } else if (e.t === 'gnaw') this.tell('gnaw', '갉작이가 매달렸어요! 하품하거나 덧그어 떼요');
    }
  }
  /** 처음 몇 번만 알려 준다 */
  private tell(k: string, s: string) { if (this.flash && this.sim.t - this.flash.at < 1.8 || (this.news[k] || 0) >= 3) return; this.news[k] = (this.news[k] || 0) + 1; this.flash = { s, at: this.sim.t }; }
  private finish() {
    this.bits = 1 | (this.sim.used <= this.st.par + 0.5 ? 2 : 0) | (this.gotPearl ? 4 : 0);
    const k = String(this.no); this.stars[k] = (this.stars[k] || 0) | this.bits;
    this.save.last = Math.min(STAGE_COUNT, this.no + 1); this.fails[this.no] = 0; store(this.save);
  }

  // ───────── 그리기
  draw() {
    const c = this.c, k = this.dpr * this.s;
    this.btns = [];
    c.setTransform(k, 0, 0, k, 0, 0);
    const W = this.sw / this.s, ch = this.screen === 'play' ? this.st.chapter : this.screen === 'map' ? this.chapter : this.screen === 'bonus' ? 4 + this.bonus!.id : this.screen === 'party' ? this.party!.id - 1 : 0;
    this.scene.background(c, W, this.vh, ch, this.t);
    c.translate(this.ox, 0);
    if (this.screen === 'title') this.title(); else if (this.screen === 'map') this.map(); else if (this.screen === 'bonus') this.bonus!.draw(W); else if (this.screen === 'party') this.party!.draw(); else if (this.screen === 'closet') this.closet.draw(); else if (this.screen === 'listen') this.listen!.draw(); else this.stage(W);
    const q = this.toast; if (q && this.screen !== 'play') { const u = this.t - q.at; if (u > 1.6) this.toast = null; else txt(c, q.s, q.x, q.y - Math.min(8, u * 40), 17, '#fff', { stroke: INK, sw: 6, alpha: Math.min(1, (1.6 - u) * 3) }); }
  }

  addBtn(id: string, x: number, y: number, w: number, h: number, fn: () => void) { this.btns.push({ id, x, y, w, h, fn }); }
  pill(x: number, y: number, w: number, h: number, col: string, r = 99) { const c = this.c; rr(c, x, y, w, h, r); c.fillStyle = col; c.fill(); }
  /** 도톰한 단추 */
  button(id: string, x: number, y: number, w: number, h: number, label: string, col: [string, string], fn: () => void, size = 22) {
    const c = this.c, on = this.down?.btn?.id === id, d = on ? 3 : 0;
    rr(c, x, y + 5, w, h, 18); c.fillStyle = col[1]; c.fill(); c.lineWidth = 2.6; c.strokeStyle = INK; c.stroke();
    rr(c, x, y + d, w, h, 18); c.fillStyle = col[0]; c.fill(); c.stroke();
    rr(c, x + 7, y + 4 + d, w - 14, 5, 3); c.fillStyle = 'rgba(255,255,255,.4)'; c.fill();
    txt(c, label, x + w / 2, y + h / 2 + 2 + d, size, '#fff', { stroke: col[1], sw: 4, max: w - 20 });
    this.btns.push({ id, x, y, w, h: h + 5, fn });
  }
  icon(id: string, x: number, y: number, kind: string, fn: () => void, r = 19) {
    const c = this.c; circle(c, x, y, r); c.fillStyle = 'rgba(255,255,255,.92)'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
    c.save(); c.translate(x, y); c.lineWidth = 3.2; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    if (kind === 'back') { c.moveTo(3, -7); c.lineTo(-5, 0); c.lineTo(3, 7); c.stroke(); }
    else if (kind === 'next') { c.moveTo(-3, -7); c.lineTo(5, 0); c.lineTo(-3, 7); c.stroke(); }
    else if (kind === 'redo') { c.arc(0, 0, 7.5, -0.6, 4.3); c.stroke(); c.beginPath(); c.moveTo(2.4, -7.6); c.lineTo(7.2, -4.4); c.lineTo(7.8, -10); c.closePath(); c.fillStyle = INK; c.fill(); }
    else if (kind === 'sound' || kind === 'mute') { c.moveTo(-8, -3); c.lineTo(-4, -3); c.lineTo(1, -7.5); c.lineTo(1, 7.5); c.lineTo(-4, 3); c.lineTo(-8, 3); c.closePath(); c.fillStyle = INK; c.fill(); c.beginPath(); if (kind === 'sound') { c.arc(1.5, 0, 5, -0.8, 0.8); c.moveTo(8.2, -5.6); c.arc(1.5, 0, 9, -0.7, 0.7); } else { c.moveTo(5, -4); c.lineTo(11, 4); c.moveTo(11, -4); c.lineTo(5, 4); } c.lineWidth = 2.3; c.stroke(); }
    else if (kind === 'bulb') { c.arc(0, -2.5, 6.5, 2.4, 0.74); c.lineTo(2.8, 5); c.lineTo(-2.8, 5); c.closePath(); c.fillStyle = '#ffd84a'; c.fill(); c.lineWidth = 2.3; c.stroke(); c.beginPath(); c.moveTo(-2.4, 8.4); c.lineTo(2.4, 8.4); c.stroke(); }
    else if (kind === 'note' || kind === 'nonote') { c.fillStyle = INK; for (const [a, b] of [[-4.5, 6], [5, 4]]) { c.beginPath(); c.ellipse(a, b, 3.4, 2.6, -0.4, 0, 7); c.fill(); } c.lineWidth = 2.2; c.beginPath(); c.moveTo(-1.6, 5.4); c.lineTo(-1.6, -6.5); c.lineTo(7.9, -8.5); c.lineTo(7.9, 3.4); c.stroke(); c.lineWidth = 3.4; c.beginPath(); c.moveTo(-1.6, -5.2); c.lineTo(7.9, -7.2); c.stroke(); if (kind === 'nonote') { c.lineWidth = 5.4; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(-9, -8); c.lineTo(9, 9); c.stroke(); c.lineWidth = 2.6; c.strokeStyle = '#d8392c'; c.stroke(); } }
    c.restore(); this.btns.push({ id, x: x - r - 4, y: y - r - 4, w: r * 2 + 8, h: r * 2 + 8, fn });
  }
  toggleSound = () => { this.save.sound = !this.save.sound; this.host.sound.on = this.save.sound; if (this.save.sound) this.host.sound.unlock(); store(this.save); };
  toggleMusic = () => { this.save.music = !this.save.music; this.host.sound.music = this.save.music; store(this.save); };
  /** 스피커(모든 소리)와 음표(배경음악만) 단추. x는 스피커 자리 */
  soundIcons(x: number, y: number) { this.icon('snd', x, y, this.save.sound ? 'sound' : 'mute', this.toggleSound, 17); this.icon('music', x - 42, y, this.save.sound && this.save.music ? 'note' : 'nonote', () => { if (!this.save.sound) { this.toggleSound(); if (this.save.music) return; } this.toggleMusic(); }, 17); }

  private title() {
    const c = this.c, h = this.vh, t = this.t, top = h * 0.13;
    for (const q of this.swim) { const X = ((q.f.b.x + q.v * t) % 480 + 480) % 480 - 40; q.f.b.vx = q.v; drawFish(c, q.f, X, h * (0.1 + q.y * 0.8), { red: 15, mini: 10, dash: 16, smart: 15, puff: 15, big: 30, gnaw: 15 }[q.f.kind], t, { x: X + q.v, y: 0 }); }
    txt(c, '아기 하마', 200, top, 58, '#fff', { stroke: INK, sw: 13 }); txt(c, '구하기', 200, top + 62, 58, '#ffd84a', { stroke: INK, sw: 13 });
    const R = Math.min(96, h * 0.122), hy = h * 0.445;
    drawHippo(c, this.img.hippo, 200, hy + Math.sin(t * 1.6) * 6, R, t, { tilt: Math.sin(t * 1.1) * 0.06, yawn: t % 7 > 5.9 ? 0.9 - (t % 7 - 5.95) : 0, wear: this.scene.wear });
    if (Object.keys(this.save.rooms).length || Object.keys(this.save.party).length) { this.btns.push({ id: 'dress', x: 124, y: hy - R + 10, w: 152, h: R * 2 - 24, fn: () => { this.screen = 'closet'; } }); this.pill(302, hy - 17, 84, 34, 'rgba(18,48,60,.78)'); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke(); txt(c, '옷장', 352, hy + 1, 18, '#fff'); drawBox(c, 322, hy + 1, 9, 0, false); this.addBtn('closet', 298, hy - 22, 92, 44, () => { this.screen = 'closet'; }); } // 하마나 옷장 단추를 누르면 장식을 고른다
    const y = h * 0.7, n = this.save.last, fresh = !Object.keys(best(this.save)).length;
    this.levels(70, y - 68, 260); txt(c, LEVELS[this.save.level].note, 200, y - 18, 16, '#fff', { stroke: INK, sw: 5 });
    this.button('go', 70, y, 260, 60, fresh ? '시작하기' : `${n}단계 이어하기`, ['#ff6f8f', '#b3294f'], () => this.detour(() => this.play(n)), 27);
    this.button('map', 70, y + 78, 260, 50, '단계 고르기', ['#2fb5d8', '#12708f'], () => { this.screen = 'map'; }, 22);
    this.gateStar(152, y + 160, 12); txt(c, `${this.total} / ${STAGE_COUNT * 3}`, 176, y + 161, 20, '#fff', { align: 'left', stroke: INK, sw: 5 });
    { const p = this.save.past[this.save.level], n = Object.keys(p).reduce((a, k) => a + count(p[k]), 0); if (n) txt(c, `옛 단계 별 +${n}`, 268, y + 162, 15, '#ffe9a8', { align: 'left', stroke: INK, sw: 4 }); }
    if (this.host.test) ([1, 2] as RoomId[]).forEach((id) => { const X = id === 1 ? 14 : 204, Y = Math.min(h - 38, y + 186); this.pill(X, Y, 182, 30, 'rgba(18,48,60,.72)'); txt(c, `숨은 방 ${id} 들어가기 (시험용)`, X + 91, Y + 16, 14, '#fff', { max: 168 }); this.btns.push({ id: 'test' + id, x: X, y: Y - 5, w: 182, h: 40, fn: () => this.enter(id, () => { this.screen = 'title'; }) }); });
    if (this.host.test) { const tall = h > 760; ([1, 2, 3, 4, 5] as PartyId[]).forEach((id) => { const X = tall ? 14 + (id - 1) * 56 : 8, Y = tall ? 48 : h * 0.33 + (id - 1) * 34; this.pill(X, Y, 52, 26, 'rgba(18,48,60,.72)'); txt(c, `잔치 ${id}`, X + 26, Y + 14, 14, '#fff'); this.addBtn('feast' + id, X, Y - 2, 52, 32, () => this.feast(id, () => { this.screen = 'title'; })); }); }
    if (this.host.test) { this.pill(14, 15, 150, 30, 'rgba(18,48,60,.72)'); txt(c, '소리 들어 보기 (시험용)', 89, 31, 14, '#fff', { max: 138 }); this.btns.push({ id: 'listen', x: 14, y: 10, w: 150, h: 40, fn: () => { this.listen = new ListenView(this); this.screen = 'listen'; } }); }
    this.soundIcons(372, 30);
  }

  /** 난이도 고르기: 세 칸 단추 */
  levels(x: number, y: number, w: number) {
    const c = this.c, ks = Object.keys(LEVELS) as Level[], u = w / 3; rr(c, x, y, w, 36, 18); c.fillStyle = 'rgba(18,48,60,.82)'; c.fill(); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke();
    ks.forEach((k, i) => { const on = k === this.save.level; if (on) { rr(c, x + u * i + 3, y + 3, u - 6, 30, 15); c.fillStyle = LEVEL_COLOR[k]; c.fill(); } txt(c, LEVELS[k].name, x + u * (i + 0.5), y + 19, 18, on ? '#fff' : 'rgba(255,255,255,.75)', on ? { stroke: INK, sw: 4 } : {}); this.addBtn('lv' + k, x + u * i, y - 4, u, 44, () => this.setLevel(k)); });
  }
  /** 별 개수 옆의 별: 별 셋을 충분히 모으면 깨어나 숨은 방으로 데려간다 */
  private gateStar(x: number, y: number, r: number) {
    const c = this.c, t = this.t, awake = this.isOpen(2), nod = this.toast && this.toast.y > y - 60 && this.toast.y < y ? Math.sin(t * 30) * 0.2 : 0;
    if (awake) { c.save(); c.translate(x, y); c.rotate(t * 0.5); c.fillStyle = 'rgba(255,240,160,.5)'; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; c.moveTo(0, 0); c.lineTo(Math.cos(a - 0.16) * r * 2.3, Math.sin(a - 0.16) * r * 2.3); c.lineTo(Math.cos(a + 0.16) * r * 2.3, Math.sin(a + 0.16) * r * 2.3); } c.fill(); c.restore(); }
    const z = awake ? 1.22 + Math.sin(t * 4) * 0.1 : 1; c.save(); c.translate(x, y); c.rotate(awake ? Math.sin(t * 3) * 0.12 : nod); star(c, 0, 0, r * z, true);
    c.strokeStyle = INK; c.lineWidth = 1.5; c.lineCap = 'round'; for (const d of [-1, 1]) { c.beginPath(); if (awake) { c.arc(d * r * 0.27, -r * 0.02, r * 0.09, 0, 7); c.fillStyle = INK; c.fill(); } else { c.arc(d * r * 0.28, -r * 0.06, r * 0.14, 0.2, Math.PI - 0.2); c.stroke(); } } c.restore();
    if (awake) { const q = t % 1.3; if (q < 0.5) twinkle(c, x + r, y - r, 9 * Math.sin(q / 0.5 * Math.PI)); }
    this.btns.push({ id: 'star', x: x - 24, y: y - 24, w: 48, h: 48, fn: () => { const from = this.screen; if (awake) this.visit(2, () => { this.screen = from; }); else this.toast = { s: '별이 꾸벅꾸벅 졸고 있어요', x: Math.min(290, Math.max(110, x)), y: y - 26, at: t }; } });
  }
  /** 3장 지도의 조개 */
  private clam(x: number, y: number) {
    const c = this.c, t = this.t, on = this.isOpen(1), fresh = on && !this.save.seen.room1, near = this.toast && this.toast.s.startsWith('조개');
    if (on) { const q = t % 1.5; drawClam(c, x, y, 25 + (fresh ? Math.sin(t * 5) * 2 : 0), 0.7 + Math.sin(t * 2) * 0.2, t); if (q < 0.5) twinkle(c, x + 14, y - 20, 10 * Math.sin(q / 0.5 * Math.PI)); twinkle(c, x - 12, y - 12, 5 + 3 * Math.sin(t * 4)); }
    else { c.save(); c.translate(near ? Math.sin(t * 40) * 1.5 : 0, 0); drawClam(c, x, y, 23, 0, t, true); c.restore(); const q = (t * 0.35) % 1; c.lineWidth = 1.6; c.strokeStyle = `rgba(255,255,255,${0.8 * (1 - q)})`; circle(c, x + 6 + Math.sin(q * 9) * 3, y - 16 - q * 26, 2 + q * 3); c.stroke(); }
    this.btns.push({ id: 'clam', x: x - 28, y: y - 30, w: 56, h: 56, fn: () => { if (on) this.visit(1, () => { this.chapter = 2; this.screen = 'map'; }); else this.toast = { s: '조개가 꼭 닫혀 있어요', x: 300, y: y - 34, at: t }; } });
  }

  /** 장 끝의 선물 상자: 대왕 단계를 지키면 열리고, 그 뒤로는 언제든 다시 놀 수 있다 */
  private parcel(id: PartyId, x: number, y: number) {
    const c = this.c, t = this.t, on = this.reached(id), got = !!this.save.party[id], hop = on && !got ? Math.abs(Math.sin(t * 5)) * 7 : 0; if (on && !got) { circle(c, x, y - 2, 27 + Math.sin(t * 5) * 3); c.fillStyle = 'rgba(255,240,160,.5)'; c.fill(); }
    drawBox(c, x, y - hop, 16, got ? 0.8 : 0, !on); if (on && Math.sin(t * 3) > 0.6) twinkle(c, x + 13, y - 19 - hop, 7);
    this.addBtn('parcel', x - 26, y - 28, 52, 54, () => { if (on) this.feast(id, () => { this.chapter = id - 1; this.screen = 'map'; }); else this.toast = { s: `${id * 10}단계를 지키면 선물이 있어요`, x: 200, y: y + 48, at: t }; });
  }

  private map() {
    const c = this.c, h = this.vh, ch = this.chapter, un = this.unlocked;
    this.icon('back', 28, 32, 'back', () => { this.screen = 'title'; });
    this.gateStar(304, 32, 10); txt(c, `${this.total}/${STAGE_COUNT * 3}`, 324, 33, 18, '#fff', { align: 'left', stroke: INK, sw: 5 });
    txt(c, `${ch + 1}장`, 200, 58, 20, '#ffd84a', { stroke: INK, sw: 6 }); txt(c, CHAPTERS[ch].name, 200, 88, 32, '#fff', { stroke: INK, sw: 8, max: 250 });
    { const k = this.save.level, ks = Object.keys(LEVELS) as Level[]; this.pill(54, 15, 92, 34, LEVEL_COLOR[k], 17); c.lineWidth = 2.4; c.strokeStyle = INK; c.stroke(); txt(c, LEVELS[k].name, 90, 33, 18, '#fff', { stroke: INK, sw: 4 }); c.beginPath(); c.moveTo(125, 29); c.lineTo(130, 35); c.lineTo(135, 29); c.lineWidth = 3; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.stroke(); this.addBtn('level', 52, 10, 98, 44, () => { this.setLevel(ks[(ks.indexOf(k) + 1) % 3]); this.toast = { s: LEVELS[this.save.level].note, x: 200, y: 122, at: this.t }; }); }
    if (ch > 0) this.icon('pv', 36, 88, 'back', () => this.page(-1)); if (ch < 4) this.icon('nx', 364, 88, 'next', () => this.page(1));
    const y0 = 150, gap = (h - y0 - 84) / 9, pos = (i: number) => ({ x: 200 + Math.sin(i * 1.05 + 0.5) * 118, y: y0 + (9 - i) * gap });
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; for (const [w, col] of [[15, 'rgba(18,48,60,.5)'], [8, 'rgba(255,255,255,.75)']] as [number, string][]) { c.lineWidth = w; c.strokeStyle = col; if (w === 8) c.setLineDash([1, 15]); c.beginPath(); for (let i = 0; i <= 36; i++) { const p = pos(i / 4); c.lineTo(p.x, p.y); } c.stroke(); } c.restore();
    if (ch === 2) this.clam(350, y0 + gap * 0.25);
    this.parcel((ch + 1) as PartyId, pos(9).x - 62, pos(9).y);
    for (let i = 0; i < 10; i++) {
      const no = ch * 10 + i + 1, p = pos(i), open = no <= un, bits = this.stars[no] || 0, boss = i === 9, r = boss ? 27 : 23, now = no === Math.min(un, this.save.last);
      if (now) { circle(c, p.x, p.y, r + 6 + Math.sin(this.t * 4) * 2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); }
      circle(c, p.x, p.y + 4, r); c.fillStyle = INK; c.fill(); circle(c, p.x, p.y, r); c.fillStyle = !open ? '#8197a3' : bits & 1 ? '#5cc04a' : boss ? '#e0453a' : '#ff9d2b'; c.fill(); c.lineWidth = 2.8; c.strokeStyle = INK; c.stroke();
      if (open) txt(c, String(no), p.x, p.y + 1, boss ? 25 : 22, '#fff', { stroke: INK, sw: 5 });
      else { c.lineWidth = 3; c.strokeStyle = '#dfe8ec'; c.beginPath(); c.arc(p.x, p.y - 3, 5, Math.PI, 0); c.stroke(); rr(c, p.x - 8, p.y - 3, 16, 12, 3); c.fillStyle = '#dfe8ec'; c.fill(); }
      const side = p.x > 200 ? -1 : 1;
      if (bits & 1) for (let k = 0; k < 3; k++) star(c, p.x + (k - 1) * 14, p.y + r + 3, 6.5, !!(bits & (1 << k)), 'rgba(18,48,60,.55)');
      if (open) txt(c, makeStage(no - 1).name, p.x + side * (r + 9), p.y, 16, '#fff', { align: side > 0 ? 'left' : 'right', stroke: INK, sw: 5, max: side > 0 ? 395 - p.x - r - 9 : p.x - r - 14 });
      if (open) this.btns.push({ id: 'n' + no, x: p.x - r - 3, y: p.y - r - 3, w: r * 2 + 6, h: r * 2 + 10, fn: () => this.play(no) });
    }
    if (this.host.test) { const s = this.save.open ? '모든 단계 열림' : '모든 단계 열기 (시험용)'; this.pill(110, h - 38, 180, 28, 'rgba(18,48,60,.7)'); txt(c, s, 200, h - 23, 15, '#fff'); this.btns.push({ id: 'open', x: 105, y: h - 42, w: 190, h: 40, fn: () => { this.save.open = !this.save.open; store(this.save); } }); }
  }

  private stage(W: number) {
    const c = this.c, sim = this.sim, t = this.t, sk = this.scene.shake;
    c.save(); c.translate(Math.sin(t * 71) * sk, this.oy + Math.cos(t * 83) * sk);
    // 화면이 세로로 길거나 가로로 넓을 때 바닥이 떠 보이지 않게 아래를 채운다
    if (this.st.blocks.some((b) => b.kind === 'floor' && b.w > 380)) { c.fillStyle = '#60727f'; c.fillRect(-this.ox - 10, 690, W + 20, this.vh); }
    const k = sim.phase === 'ready' ? 1 : Math.min(1, this.acc / DT);
    if (!this.st.blocks.some((b) => b.kind === 'floor' && b.w > 380)) this.abyss(W);
    if (sim.phase === 'ready' && this.down && !this.down.btn) { // 그을 수 없는 곳
      c.save(); c.lineWidth = 2; c.setLineDash([5, 6]); c.strokeStyle = this.bad ? 'rgba(255,90,70,.95)' : 'rgba(255,255,255,.4)';
      for (const n of this.st.nests) { circle(c, n.x, n.y, 50); c.stroke(); } circle(c, this.st.hippo.x, this.st.hippo.y, 36); c.stroke(); c.restore();
    }
    this.scene.draw(c, sim, k, t, { pearl: this.pearl, loseT: this.loseT, winT: this.winT, hint: this.hint && sim.phase === 'ready' ? 1 : 0, guide: this.guide, preview: this.line.length > 1 ? { p: this.line, bad: this.bad } : null });
    c.restore();
    if (this.ox > 2) for (const [x, w] of [[-this.ox, this.ox], [400, this.ox]]) { c.fillStyle = 'rgba(8,26,40,.42)'; c.fillRect(x, 0, w, this.vh); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(x < 0 ? -2 : 400, 0, 2, this.vh); } // PC에서는 놀이판 양옆을 가라앉힌다
    if (this.grafting) { c.fillStyle = 'rgba(40,20,90,.22)'; c.fillRect(-this.ox, 0, W, this.vh); txt(c, '느린 화면! 덧그리는 중', 200, this.oy + 100, 21, '#fff', { stroke: INK, sw: 6 }); }
    this.hud();
    if (this.winT > 0.95) this.panelWin(); else if (this.loseT > 0.75) this.panelLose();
  }
  /** 바닥이 없는 곳의 소용돌이 */
  private abyss(W: number) {
    const c = this.c, y = 690, g = c.createLinearGradient(0, y - 60, 0, y + 60); g.addColorStop(0, 'rgba(10,20,50,0)'); g.addColorStop(1, 'rgba(10,16,44,.92)'); c.fillStyle = g; c.fillRect(-this.ox, y - 60, W, this.vh - y + 60);
    c.strokeStyle = 'rgba(190,225,255,.4)'; c.lineWidth = 3; c.lineCap = 'round';
    for (let r = 0; r < 3; r++) { c.beginPath(); for (let x = -this.ox; x <= W - this.ox; x += 12) { const Y = y - 22 + r * 17 + Math.sin(x * 0.045 + this.t * (2.4 - r * 0.5) + r * 2) * 5; x === -this.ox ? c.moveTo(x, Y) : c.lineTo(x, Y); } c.stroke(); }
  }

  pencil(x: number, y: number) { const c = this.c; c.save(); c.translate(x, y); c.rotate(0.7); c.lineWidth = 1.8; c.strokeStyle = INK; rr(c, -3.6, -11, 7.2, 15, 2); c.fillStyle = '#ffd84a'; c.fill(); c.stroke(); c.beginPath(); c.moveTo(-3.6, 4); c.lineTo(0, 11); c.lineTo(3.6, 4); c.closePath(); c.fillStyle = '#fff'; c.fill(); c.stroke(); c.restore(); }
  /** 하품 게이지이자 단추 */
  yawnButton(ty: number, g: number, dx: number, fn: () => void) {
    const c = this.c, t = this.t, full = g >= 1, X = 130, w2 = 140, q = full ? 1 + Math.sin(t * 9) * 0.035 : 1;
    c.save(); c.translate(200 + dx, ty); c.scale(q, q); c.translate(-200, -ty);
    rr(c, X, ty - 20, w2, 40, 20); c.fillStyle = 'rgba(18,48,60,.85)'; c.fill(); c.save(); c.clip(); c.fillStyle = full ? '#ffb52e' : '#d98a4a'; c.fillRect(X, ty - 20, w2 * g, 40); c.restore(); rr(c, X, ty - 20, w2, 40, 20); c.lineWidth = 3; c.strokeStyle = full ? '#fff' : 'rgba(255,255,255,.55)'; c.stroke();
    txt(c, full ? '톡! 하품하기' : '하품 모으는 중', 200, ty + 1, full ? 21 : 17, '#fff', { stroke: INK, sw: 4 }); c.restore();
    if (full) this.btns.push({ id: 'yawn', x: X, y: ty - 24, w: w2, h: 48, fn });
  }
  private hud() {
    const c = this.c, sim = this.sim, st = this.st, t = this.t, y = 29;
    this.icon('menu', 26, y, 'back', () => { this.chapter = st.chapter; this.screen = 'map'; });
    this.icon('redo', 374, y, 'redo', () => this.retry());
    this.soundIcons(332, y);
    // 단계
    rr(c, 50, y - 19, 116, 38, 19); c.fillStyle = 'rgba(18,48,60,.82)'; c.fill();
    c.font = `23px ${FONT}`; const big = `${this.no}단계`, w = c.measureText(big).width, x0 = 108 - (w + 32) / 2;
    txt(c, big, x0, y + 1, 23, '#ffd84a', { align: 'left' }); txt(c, `/ ${STAGE_COUNT}`, x0 + w + 4, y + 3, 14, 'rgba(255,255,255,.8)', { align: 'left' });
    // 남은 시간
    const run = sim.phase !== 'ready', left = run ? sim.left : st.time, hot = run && left <= 3 && sim.phase === 'run';
    rr(c, 171, y - 19, 95, 38, 19); c.fillStyle = hot ? '#d8392c' : 'rgba(18,48,60,.82)'; c.fill();
    c.save(); c.translate(190, y); c.strokeStyle = 'rgba(255,255,255,.3)'; c.lineWidth = 4.5; circle(c, 0, 0, 10); c.stroke(); c.strokeStyle = '#7fe0ff'; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.001, left / st.time)); c.stroke(); c.restore();
    txt(c, run ? left.toFixed(1) : `${st.time}`, 233, y + 1, 22, '#fff', { align: 'center' });
    // 잉크
    const bx = 40, bw = 334, by = 56, f = Math.max(0, (sim.inkLeft - this.lineLen) / st.ink), px = bx + bw * (1 - st.par / st.ink), over = sim.used + this.lineLen > st.par + 0.5;
    rr(c, bx, by, bw, 13, 7); c.fillStyle = 'rgba(18,48,60,.72)'; c.fill();
    if (f > 0.01) { rr(c, bx + 2, by + 2, Math.max(9, (bw - 4) * f), 9, 5); c.fillStyle = f < 0.15 ? '#ff7a5c' : '#c3ec4e'; c.fill(); }
    this.pencil(24, by + 6);
    if (sim.phase === 'ready' && st.par < st.ink) { c.fillStyle = '#fff'; c.fillRect(px - 1, by - 1, 2, 15); } star(c, sim.phase === 'ready' ? Math.max(bx + 4, px) : bx + bw - 8, by + 6, 7.5, !over, 'rgba(255,255,255,.55)');
    // 안내, 힌트, 하품
    const bot = this.oy + 700 > this.vh - 4 ? this.vh : Math.min(this.vh, this.oy + 700 + 30), ty = bot - 29;
    if (sim.phase === 'ready') {
      const canHint = (this.fails[this.no] || 0) >= 2 && st.hint.length > 0, s = this.hint ? (st.help ? '흰 점선대로 긋고, 노란 점선엔 덧긋고, 모이면 하품!' : '흰 점선대로 긋고, 노란 점선이 뜨면 덧그어요') : st.tip || '선을 그으면 피라니아가 나와요', x1 = canHint ? 60 : 14;
      rr(c, x1, ty - 18, 386 - x1, 36, 18); c.fillStyle = 'rgba(18,48,60,.78)'; c.fill(); txt(c, s, (x1 + 386) / 2, ty + 1, 18, '#fff', { max: 356 - x1 });
      if (canHint) this.icon('hint', 34, ty, 'bulb', () => { this.hint = !this.hint; });
    } else if (sim.phase === 'run') {
      const ink = Math.floor(sim.inkLeft);
      if (st.yawn) {
        this.yawnButton(ty, sim.gauge, this.deny > 0 ? Math.sin(t * 60) * 3 : 0, () => this.yawn());
      }
      if (ink >= 30 && !this.grafting) txt(c, '그어서 덧그리기', st.yawn ? 66 : 200, ty + 1, st.yawn ? 15 : 18, '#fff', { stroke: INK, sw: 5, max: 118 });
    }
    const flash = this.flash && sim.t - this.flash.at < 1.8 && sim.phase === 'run' && !this.grafting ? this.flash.s : '';
    if (sim.phase === 'run' && !flash && !sim.squad && !this.grafting && this.told < 3) { // 틈새꾼을 처음 만나는 동안만 알려 준다
      const f = sim.fish.find((q) => q.scout && q.scout.step === 1 && q.sleep <= 0); if (f && !this.warn) { this.warn = this.t; this.told++; } if (!f && this.t - this.warn > 1.6) this.warn = 0;
      if (this.warn) { rr(c, 28, 72, 344, 28, 14); c.fillStyle = 'rgba(74,44,150,.92)'; c.fill(); txt(c, '가면 쓴 녀석이 노려봐요! 그쪽 빈틈을 막아요', 200, 87, 16.5, '#fff', { max: 326 }); }
    }
    if (sim.phase === 'run' && !flash && sim.squad && this.no <= 20 && !this.grafting) { // 처음 만나는 동안만 알려 준다
      const m = sim.gauge >= 1 ? '모여서 들어올리려 해요! 지금 톡, 하품!' : '모여서 들어올리려 해요! 그 위로 덧그어요';
      rr(c, 28, 72, 344, 28, 14); c.fillStyle = 'rgba(200,80,20,.92)'; c.fill(); txt(c, m, 200, 87, 16.5, '#fff', { max: 326 });
    }
    if (flash) { rr(c, 28, 72, 344, 28, 14); c.fillStyle = 'rgba(170,40,30,.94)'; c.fill(); txt(c, flash, 200, 87, 16.5, '#fff', { max: 326 }); }
    // 시작 글자
    if (this.intro < 1.9 && sim.phase === 'ready' && !this.raw.length) {
      const a = Math.min(1, this.intro * 5, (1.9 - this.intro) * 3), z = 1 + Math.max(0, 0.25 - this.intro) * 1.6, Y = this.oy + 300;
      c.save(); c.globalAlpha = Math.max(0, a); c.translate(200, Y); c.scale(z, z); c.fillStyle = 'rgba(18,48,60,.62)'; c.fillRect(-200 - this.ox, -58, 400 + this.ox * 2, 116);
      txt(c, `${st.chapter + 1}장 ${CHAPTERS[st.chapter].name} · ${LEVELS[st.level].name}`, 0, -38, 16, '#bdeefb'); txt(c, `${this.no}단계`, 0, -6, 44, '#ffd84a', { stroke: INK, sw: 9 }); txt(c, st.name, 0, 36, 25, '#fff', { stroke: INK, sw: 6 }); c.restore();
    }
  }

  card(y: number, h: number, a: number) {
    const c = this.c; c.fillStyle = `rgba(8,26,40,${0.45 * a})`; c.fillRect(-this.ox, 0, 400 + this.ox * 2, this.vh);
    c.globalAlpha = a; rr(c, 34, y + 7, 332, h, 28); c.fillStyle = INK; c.fill(); rr(c, 34, y, 332, h, 28); c.fillStyle = '#fffaf0'; c.fill(); c.lineWidth = 3.4; c.strokeStyle = INK; c.stroke();
  }
  private panelWin() {
    const c = this.c, u = this.winT - 0.95, a = Math.min(1, u * 5), h = 344, y = (this.vh - h) / 2 + (1 - a) * 30;
    c.save(); this.card(y, h, a);
    txt(c, this.no === STAGE_COUNT ? '모두 지켜 냈어요!' : `${this.no}단계 지켰어요!`, 200, y + 40, 31, '#2c8a3a', { max: 300 });
    for (let k = 0; k < 3; k++) { const q = Math.max(0, Math.min(1, (u - 0.05 - k * 0.28) * 5)), on = !!(this.bits & (1 << k)); star(c, 200 + (k - 1) * 84, y + 100 - (k === 1 ? 8 : 0), 27, false); if (on && q > 0) star(c, 200 + (k - 1) * 84, y + 100 - (k === 1 ? 8 : 0), 27 * (1.5 - 0.5 * q), true); }
    const L: [string, string, boolean][] = [['끝까지 지키기', `${this.st.time}초`, true], ['잉크 아끼기', `${Math.round(this.sim.used)} 사용`, !!(this.bits & 2)], ['진주 지나가기', this.bits & 4 ? '찾았어요' : '아직', !!(this.bits & 4)]];
    L.forEach(([n, v, on], i) => { const Y = y + 154 + i * 27 + (i === 2 ? 18 : 0); star(c, 76, Y - 1, 8, on); txt(c, n, 94, Y, 18, INK, { align: 'left' }); txt(c, v, 336, Y, 18, on ? '#2c8a3a' : '#8a96a0', { align: 'right' }); if (i === 1) txt(c, `${this.st.par} 이하로 쓰면 별을 받아요`, 336, Y + 20, 14.5, '#5b6d78', { align: 'right' }); });
    this.button('next', 60, y + 256, 176, 56, this.waiting ? '선물 받기!' : this.no === STAGE_COUNT ? '단계 고르기' : '다음 단계', ['#5cc04a', '#2a7a24'], () => this.next(), 25);
    this.button('again', 250, y + 256, 90, 56, '다시', ['#2fb5d8', '#12708f'], () => this.retry(), 21);
    c.restore();
  }
  private panelLose() {
    const c = this.c, u = this.loseT - 0.75, a = Math.min(1, u * 6), can = (this.fails[this.no] || 0) >= 2 && this.st.hint.length > 0, h = can ? 268 : 206, y = (this.vh - h) / 2 + (1 - a) * 30, [A, B] = WHY[this.sim.why];
    c.save(); this.card(y, h, a);
    txt(c, A, 200, y + 42, 33, '#d8392c'); txt(c, B, 200, y + 78, 18, INK, { max: 296 }); 
    const near = this.sim.left; txt(c, near < 2.5 ? `${near.toFixed(1)}초만 더 버티면 됐어요` : `${this.sim.t.toFixed(1)}초 버텼어요`, 200, y + 104, 17, '#5b6d78');
    this.button('retry', 60, y + 126, 280, 54, '다시 하기', ['#ff9d2b', '#a85a05'], () => this.retry(), 25);
    if (can) this.button('hint', 60, y + 194, 280, 46, '힌트 보고 하기', ['#9b5be0', '#5a2c94'], () => this.retry(true), 20);
    c.restore();
  }
}
