// 하마 옷장: 받은 장식을 골라 달고 벗는다.
import { GIFTS } from '../game/party.ts';
import type { Gift } from '../game/party.ts';
import { drawHippo, INK, rr, txt } from '../render/art.ts';
import type { App } from './app.ts';

export class ClosetView {
  app: App; constructor(app: App) { this.app = app; }
  draw() {
    const a = this.app, c = a.c, h = a.vh, ks = Object.keys(GIFTS) as Gift[], R = Math.min(92, h * 0.12), hy = 76 + R;
    a.icon('leave', 28, 32, 'back', () => { a.screen = 'title'; }); txt(c, '하마 옷장', 200, 34, 30, '#fff', { stroke: INK, sw: 8 });
    drawHippo(c, a.img.hippo, 200, hy + Math.sin(a.t * 1.6) * 4, R, a.t, { tilt: Math.sin(a.t * 1.1) * 0.05, wear: a.scene.wear });
    const y0 = hy + R + 22, rh = Math.min(128, (h - y0 - 14) / 3), w = 118;
    ks.forEach((k, i) => {
      const x = 13 + (i % 3) * 128, y = y0 + Math.floor(i / 3) * rh, H = rh - 10, own = a.owns(k), on = own && !!a.scene.wear?.[k], r = Math.min(34, H * 0.31);
      rr(c, x, y, w, H, 16); c.fillStyle = on ? '#fff0c4' : own ? 'rgba(255,255,255,.88)' : 'rgba(18,48,60,.62)'; c.fill(); c.lineWidth = on ? 3.6 : 2.2; c.strokeStyle = on ? '#e08a1c' : INK; c.stroke();
      if (own) drawHippo(c, a.img.hippo, x + w / 2, y + H * 0.42, r, a.t, { wear: { [k]: true } }); else txt(c, '?', x + w / 2, y + H * 0.42, 38, 'rgba(255,255,255,.65)');
      txt(c, own ? GIFTS[k].name : GIFTS[k].from === '???' ? '비밀 선물' : `${GIFTS[k].from} 선물`, x + w / 2, y + H - 15, 15.5, own ? INK : '#dfe8ec', { max: w - 12 });
      if (on) { c.save(); c.beginPath(); c.arc(x + w - 15, y + 15, 10, 0, 7); c.fillStyle = '#2c8a3a'; c.fill(); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(x + w - 20, y + 15); c.lineTo(x + w - 16, y + 19); c.lineTo(x + w - 10, y + 11); c.stroke(); c.restore(); }
      a.addBtn('gift' + k, x, y, w, H, () => { if (own) { a.put(k, !on); a.save_(); } });
    });
  }
}
