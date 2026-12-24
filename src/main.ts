import './style.css';
import { App } from './ui/app.ts';
import { Sound } from './audio.ts';
import { load } from './save.ts';

const pic = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

async function boot() {
  const cv = document.getElementById('game') as HTMLCanvasElement, c = cv.getContext('2d', { alpha: false })!;
  const A = (window as any).HIPPO_ASSETS || {}, base = import.meta.env.BASE_URL;
  const [hippo, background] = await Promise.all([pic(A.hippo || `${base}assets/hippo.png`), pic(A.background || `${base}assets/background.png`), document.fonts?.load('20px Jua', '하마').catch(() => null)]);
  document.getElementById('msg')!.textContent = '';
  const sound = new Sound(), app = new App(c, { hippo, background }, load(), {
    sound,
    buzz: (ms) => { try { navigator.vibrate?.(ms); } catch { /* 없는 기기 */ } },
    make: (w, h) => { const m = document.createElement('canvas'); m.width = Math.max(1, w); m.height = Math.max(1, h); return m; },
    test: !!(window as any).HIPPO_TEST,
  });
  let top = 2.5; // 선명도 상한. 느린 기기에서는 아래에서 스스로 낮춘다
  const fit = () => {
    const w = Math.max(160, innerWidth), h = Math.max(240, innerHeight), d = Math.min(top, devicePixelRatio || 1);
    cv.width = Math.round(w * d); cv.height = Math.round(h * d); app.resize(w, h, d);
  };
  addEventListener('resize', fit); fit();
  let id = -1; // 한 손가락만 따라간다
  cv.addEventListener('pointerdown', (e) => { if (id !== -1 || (e.pointerType === 'mouse' && e.button)) return; id = e.pointerId; try { cv.setPointerCapture(id); } catch { /* 괜찮다 */ } app.pointer('down', e.clientX, e.clientY); e.preventDefault(); });
  cv.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const l = e.getCoalescedEvents?.() || []; for (const q of l.length ? l : [e]) app.pointer('move', q.clientX, q.clientY); });
  const end = (k: 'up' | 'cancel') => (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; app.pointer(k, e.clientX, e.clientY); };
  cv.addEventListener('pointerup', end('up')); cv.addEventListener('pointercancel', end('cancel'));
  for (const k of ['touchstart', 'touchmove', 'contextmenu']) cv.addEventListener(k, (e) => e.preventDefault(), { passive: false });
  addEventListener('keydown', (e) => { if (e.key === ' ') e.preventDefault(); app.key(e.key); });
  // 다른 앱으로 가거나 화면을 끄면 소리를 멈춘다
  document.addEventListener('visibilitychange', () => sound.hide(document.hidden)); addEventListener('pagehide', () => sound.hide(true)); addEventListener('pageshow', () => sound.hide(document.hidden));
  let last = performance.now(), slow = 0;
  const loop = (now: number) => {
    const ms = now - last; last = now;
    slow = ms > 24 && ms < 200 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 50 && top > 1.25) { slow = 0; top = Math.max(1.25, Math.min(top, devicePixelRatio || 1) - 0.5); fit(); }
    app.tick(ms / 1000); app.draw(); sound.work(ms > 22 ? 1.5 : 4); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop); // 그리기 고리는 여기 하나뿐이다
}
boot().catch((e) => { console.error(e); document.getElementById('msg')!.textContent = '게임을 불러오지 못했어요. 새로 고침해 주세요.'; });
