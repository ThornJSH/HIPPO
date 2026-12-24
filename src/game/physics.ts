// 작은 2D 물리 엔진. 모양은 세 가지뿐이다.
//  - 원(하마, 물고기, 돌)
//  - 굵기가 있는 꺾은선(사용자가 그은 선, 통나무): 마디가 둥글어 매끄럽게 미끄러진다
//  - 고정/움직이는 지형(기울일 수 있는 상자, 원)
// 같은 입력이면 항상 같은 결과가 나온다(난이도 검사와 힌트가 이것에 기댄다).

export interface Body {
  id: number; tag: string;
  x: number; y: number; a: number;
  vx: number; vy: number; w: number;
  px: number; py: number; pw: number; // 겹침을 푸는 데만 쓰는 가짜 속도
  im: number; ii: number; mass: number;
  r: number;
  pts: number[] | null;  // 꺾은선이면 몸통 기준 좌표 [x0,y0,x1,y1...]
  wp: number[];          // 세계 좌표
  cut: boolean[];        // cut[i]면 i번째 점과 다음 점은 이어지지 않는다(덧그은 선이 붙은 몸체)
  rest: number; fric: number; g: number; ld: number; ad: number;
  x0: number; y0: number; x1: number; y1: number;
  data: any;
}

export interface Solid {
  tag: string; round: boolean;
  x: number; y: number; hw: number; hh: number; a: number; c: number; s: number;
  vx: number; vy: number; va: number;
  rest: number; fric: number; bound: number;
  base: { x: number; y: number; a: number };
  move?: { dx: number; dy: number; period: number; phase?: number };
  spin?: number;
  data: any;
}

interface Contact {
  a: Body; b: Body | null; s: Solid | null;
  nx: number; ny: number; // b(또는 지형)에서 a로 향하는 방향
  rax: number; ray: number; rbx: number; rby: number;
  pen: number; jn: number; jt: number; jp: number;
  mn: number; mt: number; target: number; bias: number; fr: number;
  svx: number; svy: number;
}

export type HitFn = (a: Body, b: Body | null, s: Solid | null, speed: number, x: number, y: number) => void;

const SLOP = 0.4;
let nextId = 1;

function blank(tag: string): Body {
  return {
    id: nextId++, tag, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, px: 0, py: 0, pw: 0, im: 1, ii: 1, mass: 1,
    r: 1, pts: null, wp: [], cut: [], rest: 0.1, fric: 0.4, g: 1, ld: 0, ad: 0,
    x0: 0, y0: 0, x1: 0, y1: 0, data: null,
  };
}

export function circleBody(tag: string, x: number, y: number, r: number, mass: number, o: Partial<Body> = {}): Body {
  const b = blank(tag);
  b.x = x; b.y = y; b.r = r; b.mass = mass; b.im = 1 / mass; b.ii = 1 / (0.5 * mass * r * r);
  return Object.assign(b, o);
}

/** 굵기 r인 꺾은선 몸체. pts는 세계 좌표 점들. */
export function polyBody(tag: string, pts: { x: number; y: number }[], r: number, massPerPx: number, o: Partial<Body> = {}, cut: boolean[] = []): Body {
  const b = blank(tag);
  b.cut = cut;
  let m = 0, cx = 0, cy = 0;
  const n = pts.length;
  for (let i = 0; i < n - 1; i++) {
    if (cut[i]) continue;
    const p = pts[i], q = pts[i + 1], l = Math.hypot(q.x - p.x, q.y - p.y) || 0.001;
    m += l; cx += l * (p.x + q.x) / 2; cy += l * (p.y + q.y) / 2;
  }
  cx /= m; cy /= m;
  let I = 0;
  for (let i = 0; i < n - 1; i++) {
    if (cut[i]) continue;
    const p = pts[i], q = pts[i + 1], l = Math.hypot(q.x - p.x, q.y - p.y) || 0.001;
    const mx = (p.x + q.x) / 2 - cx, my = (p.y + q.y) / 2 - cy;
    I += l * massPerPx * (mx * mx + my * my + l * l / 12 + r * r / 2);
  }
  b.mass = m * massPerPx; b.im = 1 / b.mass; b.ii = 1 / I;
  b.x = cx; b.y = cy; b.r = r;
  b.pts = [];
  for (const p of pts) b.pts.push(p.x - cx, p.y - cy);
  Object.assign(b, o);
  refresh(b);
  return b;
}

export function boxSolid(x: number, y: number, w: number, h: number, a = 0, o: Partial<Solid> = {}): Solid {
  const s: Solid = {
    tag: 'stone', round: false, x, y, hw: w / 2, hh: h / 2, a, c: Math.cos(a), s: Math.sin(a),
    vx: 0, vy: 0, va: 0, rest: 0.1, fric: 0.6, bound: Math.hypot(w, h) / 2, base: { x, y, a }, data: null,
  };
  return Object.assign(s, o);
}
export function roundSolid(x: number, y: number, r: number, o: Partial<Solid> = {}): Solid {
  const s = boxSolid(x, y, r * 2, r * 2, 0, o);
  s.round = true; s.bound = r;
  return s;
}

function refresh(b: Body) {
  if (!b.pts) {
    b.x0 = b.x - b.r; b.x1 = b.x + b.r; b.y0 = b.y - b.r; b.y1 = b.y + b.r;
    return;
  }
  const c = Math.cos(b.a), s = Math.sin(b.a), p = b.pts, w = b.wp;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < p.length; i += 2) {
    const X = b.x + p[i] * c - p[i + 1] * s, Y = b.y + p[i] * s + p[i + 1] * c;
    w[i] = X; w[i + 1] = Y;
    if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y;
  }
  b.x0 = x0 - b.r; b.x1 = x1 + b.r; b.y0 = y0 - b.r; b.y1 = y1 + b.r;
}

const out = { nx: 0, ny: 0, pen: 0, x: 0, y: 0 };
/** 원과 지형. 닿으면 true, 결과는 out. */
export function circleVsSolid(px: number, py: number, r: number, s: Solid): boolean {
  const dx = px - s.x, dy = py - s.y;
  if (dx * dx + dy * dy > (s.bound + r) * (s.bound + r)) return false;
  if (s.round) {
    const d = Math.hypot(dx, dy) || 0.001, pen = s.hw + r - d;
    if (pen <= 0) return false;
    out.nx = dx / d; out.ny = dy / d; out.pen = pen; out.x = s.x + out.nx * s.hw; out.y = s.y + out.ny * s.hw;
    return true;
  }
  const lx = dx * s.c + dy * s.s, ly = -dx * s.s + dy * s.c;
  let qx = lx < -s.hw ? -s.hw : lx > s.hw ? s.hw : lx, qy = ly < -s.hh ? -s.hh : ly > s.hh ? s.hh : ly;
  let nx: number, ny: number, pen: number;
  if (qx === lx && qy === ly) { // 중심이 상자 안
    const ex = s.hw - Math.abs(lx), ey = s.hh - Math.abs(ly);
    if (ex < ey) { nx = lx < 0 ? -1 : 1; ny = 0; pen = ex + r; qx = nx * s.hw; }
    else { nx = 0; ny = ly < 0 ? -1 : 1; pen = ey + r; qy = ny * s.hh; }
  } else {
    const ex = lx - qx, ey = ly - qy, d2 = ex * ex + ey * ey;
    if (d2 >= r * r) return false;
    const d = Math.sqrt(d2) || 0.001;
    nx = ex / d; ny = ey / d; pen = r - d;
  }
  out.nx = nx * s.c - ny * s.s; out.ny = nx * s.s + ny * s.c; out.pen = pen;
  out.x = s.x + qx * s.c - qy * s.s; out.y = s.y + qx * s.s + qy * s.c;
  return true;
}

export class World {
  bodies: Body[] = [];
  solids: Solid[] = [];
  gravity = 900;
  time = 0;
  substeps = 5;
  iters = 4;
  onHit: HitFn | null = null;
  /** true를 돌려주면 두 물체는 서로 부딪히지 않는다 */
  ignore: ((a: Body, b: Body) => boolean) | null = null;
  private cs: Contact[] = [];

  add(b: Body) { refresh(b); this.bodies.push(b); return b; }
  remove(b: Body) { const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); }

  private placeSolids(t: number, h: number) {
    for (const s of this.solids) {
      if (s.move) {
        const k = Math.PI * 2 / s.move.period, ph = (s.move.phase || 0) * Math.PI * 2;
        const f = Math.sin(t * k + ph), nx = s.base.x + s.move.dx * f, ny = s.base.y + s.move.dy * f;
        s.vx = h ? (nx - s.x) / h : 0; s.vy = h ? (ny - s.y) / h : 0; s.x = nx; s.y = ny;
      }
      if (s.spin) { s.va = h ? s.spin : 0; s.a = s.base.a + s.spin * t; s.c = Math.cos(s.a); s.s = Math.sin(s.a); }
    }
  }
  reset() { this.time = 0; this.placeSolids(0, 0); }

  step(dt: number) {
    const h = dt / this.substeps;
    for (let k = 0; k < this.substeps; k++) this.sub(h);
  }

  private push(a: Body, b: Body | null, s: Solid | null, nx: number, ny: number, pen: number, x: number, y: number, h: number) {
    const rax = x - a.x, ray = y - a.y, rbx = b ? x - b.x : 0, rby = b ? y - b.y : 0;
    const ran = rax * ny - ray * nx, rbn = rbx * ny - rby * nx, rat = rax * nx + ray * ny, rbt = rbx * nx + rby * ny;
    const ib = b ? b.im : 0, iib = b ? b.ii : 0;
    const mn = 1 / (a.im + ib + a.ii * ran * ran + iib * rbn * rbn), mt = 1 / (a.im + ib + a.ii * rat * rat + iib * rbt * rbt);
    let svx = 0, svy = 0;
    if (s) { svx = s.vx - s.va * (y - s.y); svy = s.vy + s.va * (x - s.x); }
    const vbx = b ? b.vx - b.w * rby : svx, vby = b ? b.vy + b.w * rbx : svy;
    const vn = (a.vx - a.w * ray - vbx) * nx + (a.vy + a.w * rax - vby) * ny;
    const e = Math.max(a.rest, b ? b.rest : s!.rest);
    if (this.onHit && vn < -30) this.onHit(a, b, s, -vn, x, y);
    this.cs.push({
      a, b, s, nx, ny, rax, ray, rbx, rby, pen, jn: 0, jt: 0, jp: 0, mn, mt,
      target: vn < -45 ? -e * vn : 0, bias: Math.min(160, Math.max(0, pen - SLOP) * 0.15 / h),
      fr: Math.sqrt(a.fric * (b ? b.fric : s!.fric)), svx, svy,
    });
  }

  private detect(h: number) {
    this.cs.length = 0;
    const B = this.bodies;
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      for (const s of this.solids) {
        if (s.x + s.bound < a.x0 || s.x - s.bound > a.x1 || s.y + s.bound < a.y0 || s.y - s.bound > a.y1) continue;
        if (s.data && s.data.pass && s.data.pass(a)) continue;
        if (!a.pts) {
          if (circleVsSolid(a.x, a.y, a.r, s)) this.push(a, null, s, out.nx, out.ny, out.pen, out.x, out.y, h);
        } else this.polySolid(a, s, h);
      }
      for (let j = i + 1; j < B.length; j++) {
        const b = B[j];
        if (a.x1 < b.x0 || b.x1 < a.x0 || a.y1 < b.y0 || b.y1 < a.y0) continue;
        if (this.ignore && this.ignore(a, b)) continue;
        if (!a.pts && !b.pts) {
          const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy) || 0.001, pen = a.r + b.r - d;
          if (pen > 0) this.push(a, b, null, dx / d, dy / d, pen, b.x + dx / d * b.r, b.y + dy / d * b.r, h);
        } else if (!a.pts) this.circlePoly(a, a.x, a.y, a.r, b, h);
        else if (!b.pts) this.circlePoly(b, b.x, b.y, b.r, a, h);
        else { this.polyPoly(a, b, h); this.polyPoly(b, a, h); }
      }
    }
  }

  // 이어진 점들이 한꺼번에 닿으면 양 끝과 가장 깊은 곳만 쓴다
  private polySolid(a: Body, s: Solid, h: number) {
    const w = a.wp; let run = false;
    let f = [0, 0, 0, 0, 0], l = f, d = f;
    const flush = () => {
      this.push(a, null, s, f[0], f[1], f[2], f[3], f[4], h);
      if (l !== f) this.push(a, null, s, l[0], l[1], l[2], l[3], l[4], h);
      if (d !== f && d !== l) this.push(a, null, s, d[0], d[1], d[2], d[3], d[4], h);
    };
    for (let i = 0; i < w.length; i += 2) {
      if (circleVsSolid(w[i], w[i + 1], a.r, s)) {
        const c = [out.nx, out.ny, out.pen, out.x, out.y];
        if (run && c[0] * l[0] + c[1] * l[1] < 0.9) { flush(); run = false; }
        if (!run) { f = l = d = c; run = true; } else { l = c; if (c[2] > d[2]) d = c; }
      } else if (run) { flush(); run = false; }
    }
    if (run) flush();
  }

  private circlePoly(c: Body, cx: number, cy: number, r: number, p: Body, h: number) {
    const w = p.wp, R = r + p.r, n = w.length;
    let best = R * R, bx = 0, by = 0, run = false;
    const flush = () => {
      const dx = cx - bx, dy = cy - by, d = Math.sqrt(best) || 0.001;
      this.push(c, p, null, dx / d, dy / d, R - d, bx + dx / d * p.r, by + dy / d * p.r, h);
    };
    for (let i = 0; i + 3 < n; i += 2) {
      if (p.cut[i >> 1]) { if (run) { flush(); run = false; } best = R * R; continue; }
      const ax = w[i], ay = w[i + 1], ex = w[i + 2] - ax, ey = w[i + 3] - ay;
      let t = ((cx - ax) * ex + (cy - ay) * ey) / (ex * ex + ey * ey || 1);
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = ax + ex * t, qy = ay + ey * t, d2 = (cx - qx) * (cx - qx) + (cy - qy) * (cy - qy);
      if (d2 < R * R) {
        if (!run) { run = true; best = d2; bx = qx; by = qy; } else if (d2 < best) { best = d2; bx = qx; by = qy; }
      } else if (run) { flush(); run = false; }
    }
    if (run) flush();
  }

  private polyPoly(a: Body, b: Body, h: number) {
    const w = a.wp;
    for (let i = 0; i < w.length; i += 2) {
      const x = w[i], y = w[i + 1];
      if (x + a.r < b.x0 || x - a.r > b.x1 || y + a.r < b.y0 || y - a.r > b.y1) continue;
      this.circlePoly(a, x, y, a.r, b, h);
    }
  }

  private sub(h: number) {
    this.time += h;
    this.placeSolids(this.time, h);
    const B = this.bodies;
    for (const b of B) {
      b.vy += this.gravity * b.g * h;
      const ld = 1 / (1 + b.ld * h), ad = 1 / (1 + b.ad * h);
      b.vx *= ld; b.vy *= ld; b.w *= ad;
      b.px = b.py = b.pw = 0;
    }
    this.detect(h);
    const C = this.cs;
    for (let it = 0; it < this.iters; it++) {
      for (const c of C) {
        const { a, b, nx, ny } = c;
        let rvx = a.vx - a.w * c.ray - (b ? b.vx - b.w * c.rby : c.svx), rvy = a.vy + a.w * c.rax - (b ? b.vy + b.w * c.rbx : c.svy);
        let j = (c.target - (rvx * nx + rvy * ny)) * c.mn, o = c.jn;
        c.jn = Math.max(0, o + j); j = c.jn - o;
        apply(a, b, c, nx * j, ny * j);
        rvx = a.vx - a.w * c.ray - (b ? b.vx - b.w * c.rby : c.svx); rvy = a.vy + a.w * c.rax - (b ? b.vy + b.w * c.rbx : c.svy);
        const tx = -ny, ty = nx, lim = c.fr * c.jn;
        j = -(rvx * tx + rvy * ty) * c.mt; o = c.jt;
        c.jt = Math.max(-lim, Math.min(lim, o + j)); j = c.jt - o;
        apply(a, b, c, tx * j, ty * j);
        // 겹침 풀기: 진짜 속도에는 섞지 않아 튕겨 나가지 않는다
        if (c.bias > 0) {
          const pvn = (a.px - a.pw * c.ray - (b ? b.px - b.pw * c.rby : 0)) * nx + (a.py + a.pw * c.rax - (b ? b.py + b.pw * c.rbx : 0)) * ny;
          let q = (c.bias - pvn) * c.mn; const oq = c.jp;
          c.jp = Math.max(0, oq + q); q = c.jp - oq;
          a.px += nx * q * a.im; a.py += ny * q * a.im; a.pw += (c.rax * ny - c.ray * nx) * q * a.ii;
          if (b) { b.px -= nx * q * b.im; b.py -= ny * q * b.im; b.pw -= (c.rbx * ny - c.rby * nx) * q * b.ii; }
        }
      }
    }
    for (const b of B) {
      b.x += (b.vx + b.px) * h; b.y += (b.vy + b.py) * h; b.a += (b.w + b.pw) * h;
      refresh(b);
    }
  }
}

function apply(a: Body, b: Body | null, c: Contact, jx: number, jy: number) {
  a.vx += jx * a.im; a.vy += jy * a.im; a.w += (c.rax * jy - c.ray * jx) * a.ii;
  if (b) { b.vx -= jx * b.im; b.vy -= jy * b.im; b.w -= (c.rbx * jy - c.rby * jx) * b.ii; }
}
