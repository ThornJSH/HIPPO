// 10단계마다의 잔치 화면: 이름표 → 놀이 → 선물. 규칙은 game/party.ts, 그림은 render/party.ts.
import { DT } from '../game/sim.ts';
import { GIFTS, LIMIT, PARTIES, Party } from '../game/party.ts';
import type { PartyId } from '../game/party.ts';
import type { Pt } from '../game/types.ts';
import { drawHippo, INK, rr, txt } from '../render/art.ts';
import { drawBox, drawParty, HUES } from '../render/party.ts';
import { store } from '../save.ts';
import type { App } from './app.ts';

const OPEN = 1.9; // 이름표가 떠 있는 시간

export class PartyView {
  app: App; id: PartyId; party: Party; after: () => void; at = 0; endT = 0; first = false; private acc = 0; private held = false;
  constructor(app: App, id: PartyId, after: () => void) { this.app = app; this.id = id; this.after = after; this.party = new Party(id, 1 + Math.floor(app.t * 997) % 9999); app.scene.reset(); }
  private get live() { return this.at > OPEN && !this.party.done; }
  pen(p: Pt, first: boolean) { if (!this.live) return; this.party.pen(p, first || !this.held); this.held = true; this.sync(); }
  release() { this.held = false; this.party.lift(); }
  private sync() {
    const S = this.app.host.sound, F = this.app.scene, p = this.party;
    for (const e of p.events) {
      if (e.t === 'end') { this.finish(); continue; }
      S.play(e.t, e.v); const col = HUES[e.hue || 0];
      if (e.t === 'bub') { F.burst(e.x, e.y, 7, col, 110, 'bubble'); }
      else if (e.t === 'knock') { F.burst(e.x, e.y, 6, '#ffd84a', 170, 'dot', 20); this.app.host.buzz(15); F.shake = 3; }
      else if (e.t === 'glow') F.burst(e.x, e.y, 6, '#f4ffb0', 90, 'dot');
      else if (e.t === 'wipe') F.burst(e.x, e.y, 12, '#dfe9f5', 130, 'bubble', 30);
      else if (e.t === 'fire') { this.app.host.buzz(15); for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28 + r * 0.2, v = r ? 95 : 190; F.bits.push({ x: e.x, y: e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: r ? 3 : 4, life: 1.1, max: 1.1, col: r ? '#fff' : col, kind: 'dot' }); } }
    }
    p.events.length = 0;
  }
  private finish() {
    const s = this.app.save, k = String(this.id); this.first = !s.party[k]; s.party[k] = (s.party[k] || 0) + 1; this.held = false;
    if (this.first) this.app.put(PARTIES[this.id].gift, true); store(s); this.app.dress(); this.app.host.sound.play('gift');
    for (let i = 0; i < 34; i++) this.app.scene.bits.push({ x: 200, y: 330, vx: Math.cos(i) * (80 + i * 8), vy: Math.sin(i * 1.7) * 200 - 90, r: 5, life: 1.7, max: 1.7, col: HUES[i % 6], kind: i % 3 ? 'dot' : 'leaf' });
  }
  tick(dt: number) {
    if (!this.at) this.app.host.sound.play('win'); this.at += dt; this.app.scene.tick(dt); if (this.at < OPEN) return;
    if (this.party.done) { this.endT += dt; return; }
    this.acc += dt; let n = 0; while (this.acc >= DT && n++ < 4 && !this.party.done) { this.acc -= DT; this.party.step(); this.sync(); } if (n > 4) this.acc = 0;
  }
  draw() {
    const a = this.app, c = a.c, p = this.party, t = a.t, h = p.hippo; c.save(); c.translate(Math.sin(t * 71) * a.scene.shake, a.oy);
    drawParty(c, p, t);
    drawHippo(c, a.img.hippo, h.x, h.y + Math.sin(t * 2.2) * 2, 40, t, { tilt: Math.sin(t * 1.6) * 0.07, joy: p.done || p.got > p.need * 0.6 ? 1 : 0, wear: a.scene.wear });
    a.scene.effects(c); c.restore(); this.hud();
    if (this.at < OPEN) this.title(); else if (this.endT > 1.2) this.card();
  }
  private hud() {
    const a = this.app, c = a.c, p = this.party; a.icon('leave', 26, 29, 'back', () => this.after()); a.soundIcons(374, 29);
    rr(c, 52, 14, 226, 30, 15); c.fillStyle = 'rgba(18,20,60,.8)'; c.fill(); const f = p.got / p.need; if (f > 0.02) { rr(c, 56, 18, Math.max(22, 196 * f), 22, 11); c.fillStyle = '#ffb03a'; c.fill(); } drawBox(c, 266, 29, 13, p.done ? 1 : 0, false);
    if (p.done || this.at < OPEN) return; const left = LIMIT - p.t, s = left < 5 ? `${Math.ceil(left)}초 뒤에 선물이 열려요` : PARTIES[this.id].tip, y = Math.min(a.vh, a.oy + 730) - 27;
    rr(c, 30, y - 17, 340, 34, 17); c.fillStyle = 'rgba(18,20,60,.82)'; c.fill(); txt(c, s, 200, y + 1, 18, '#fff', { max: 318 });
  }
  private title() {
    const a = this.app, c = a.c, u = this.at, z = 1 + Math.max(0, 0.25 - u) * 2, al = Math.min(1, u * 6, (OPEN - u) * 4); c.save(); c.globalAlpha = al; c.fillStyle = 'rgba(12,8,40,.55)'; c.fillRect(-a.ox, 0, 400 + a.ox * 2, a.vh); c.translate(200, a.oy + 300); c.scale(z, z);
    drawBox(c, 0, -96 + Math.sin(u * 9) * 5, 36, 0, false); txt(c, `${this.id * 10}단계를 지킨 기념!`, 0, -16, 22, '#bdeefb', { stroke: INK, sw: 6 }); txt(c, PARTIES[this.id].name, 0, 32, 46, '#ffd84a', { stroke: INK, sw: 10, max: 340 }); c.restore();
  }
  private card() {
    const a = this.app, c = a.c, g = PARTIES[this.id].gift, u = this.endT - 1.2, al = Math.min(1, u * 5), h = 366, y = (a.vh - h) / 2 + (1 - al) * 30; c.save(); a.card(y, h, al);
    txt(c, PARTIES[this.id].done, 200, y + 38, 27, '#d1487a', { max: 300 }); c.save(); c.beginPath(); c.arc(200, y + 142, 78, 0, 7); c.fillStyle = '#fff0c4'; c.fill(); c.restore();
    drawHippo(c, a.img.hippo, 200, y + 144, 62, a.t, { joy: 1, wear: { [g]: true } });
    txt(c, this.first ? `선물: ${GIFTS[g].name}` : GIFTS[g].name, 200, y + 238, 25, '#8a4305', { max: 300 }); txt(c, this.first ? '이제 하마가 달고 다녀요. 첫 화면 옷장에서 바꿔요' : '다시 와 줘서 고마워요!', 200, y + 264, 15.5, '#5b6d78', { max: 300 });
    a.button('go on', 60, y + h - 80, 170, 54, '계속하기', ['#5cc04a', '#2a7a24'], () => this.after(), 24); a.button('once more', 244, y + h - 80, 96, 54, '한 번 더', ['#9b5be0', '#5a2c94'], () => a.feast(this.id, this.after), 19); c.restore();
  }
}
