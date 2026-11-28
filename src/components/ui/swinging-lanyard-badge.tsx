import { useEffect, useRef } from 'react';

/**
 * Swinging Lanyard Badge (Verlet rope physics adapted from user's Originkit paste)
 * Renders a dual-strap monochrome lanyard, metal crimp, jump ring, split ring,
 * translucent sleeve with punched holes & gloss sweep, and Afnan's custom ID CARD insert.
 */

const ADVANCED_DEFAULTS = {
  hover: 64,
  grain: 0,
  vignette: 0,
  stretch: 56,
  dragStiffness: 60,
  ropeWeight: 26,
  iterations: 12,
  anchorY: -5,
  strapSpread: 92,
  strapWidth: 14,
  strapSheen: 32,
  clipLength: 78,
  clipColor: '#A6A5AD',
  holderWidth: 62,
  holderColor: '#F7F7F7',
  holderOpacity: 95,
  holderRadius: 9,
  borderColor: '#D0D0D2',
  insertTop: 64,
  insertMargin: 14,
  holeSize: 21,
  gloss: 38,
  shadowColor: '#000000',
  shadowOpacity: 48,
  shadowBlur: 22,
  shadowX: 14,
  shadowY: 22,
};

const N = 12;
const SUB = 1 / 240;
const SLOT_Y = 27;
const MAX_SLOT_BEND = (32 * Math.PI) / 180;
const MIN_CRIMP_ANGLE = (105 * Math.PI) / 180;

type Pt = { x: number; y: number; px: number; py: number; im: number };

function parseColor(c: string): [number, number, number, number] {
  if (!c || typeof c !== 'string') return [0, 0, 0, 1];
  const s = c.trim();
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) {
      h = h
        .split('')
        .map((x) => x + x)
        .join('');
    }
    const n = parseInt(h.slice(0, 6), 16);
    const a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, a];
  }
  const m = s.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const p = m[1]
      .split(/[\s,/]+/)
      .filter(Boolean)
      .map(parseFloat);
    return [p[0] || 0, p[1] || 0, p[2] || 0, p[3] ?? 1];
  }
  return [0, 0, 0, 1];
}

function rgba(c: string, a = 1) {
  const [r, g, b, al] = parseColor(c);
  return `rgba(${r | 0},${g | 0},${b | 0},${al * a})`;
}

function mix(c1: string, c2: string, t: number) {
  const a = parseColor(c1);
  const b = parseColor(c2);
  const k = Math.max(0, Math.min(1, t));
  return `rgba(${(a[0] + (b[0] - a[0]) * k) | 0},${(a[1] + (b[1] - a[1]) * k) | 0},${
    (a[2] + (b[2] - a[2]) * k) | 0
  },${a[3] + (b[3] - a[3]) * k})`;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const k = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.arcTo(x + w, y, x + w, y + h, k);
  ctx.arcTo(x + w, y + h, x, y + h, k);
  ctx.arcTo(x, y + h, x, y, k);
  ctx.arcTo(x, y, x + w, y, k);
  ctx.closePath();
}

/**
 * Draws the high-resolution monochrome ID CARD artwork inside the badge sleeve:
 * - Header: "ID CARD" + "2026"
 * - Subheader: "ART DIRECTOR // DESIGNER"
 * - Custom portrait photo cleanly cropped to Afnan's face & rimless glasses (grayscale)
 * - Dotted rows: NAME (MUHAMMAD AFNAN ALI MIR), FOCUS (MOTION DESIGN), ROLL NO. (2603031), EMAIL
 */
function paintAfnanIdCard(
  t: CanvasRenderingContext2D,
  tw: number,
  th: number,
  portraitImg: HTMLImageElement | null,
) {
  t.fillStyle = '#fafafa';
  t.fillRect(0, 0, tw, th);

  const px = tw * 0.072;
  const contentW = tw - px * 2;

  // Title: ID CARD
  t.fillStyle = '#111214';
  t.textBaseline = 'top';
  t.textAlign = 'left';
  t.font = `800 ${Math.round(tw * 0.132)}px "Inter Tight", "Plus Jakarta Sans", system-ui, sans-serif`;
  t.fillText('ID CARD', px, th * 0.048);

  // Year: 2026
  t.textAlign = 'right';
  t.font = `700 ${Math.round(tw * 0.048)}px "Inter Tight", "Plus Jakarta Sans", system-ui, sans-serif`;
  t.fillText('2026', tw - px, th * 0.075);

  // Hairline rule
  const ruleY = th * 0.178;
  t.strokeStyle = '#1f2023';
  t.lineWidth = Math.max(1.5, tw * 0.005);
  t.beginPath();
  t.moveTo(px, ruleY);
  t.lineTo(tw - px, ruleY);
  t.stroke();

  // Role line
  t.textAlign = 'left';
  t.font = `700 ${Math.round(tw * 0.041)}px "Inter Tight", "Plus Jakarta Sans", system-ui, sans-serif`;
  t.fillStyle = '#18181b';
  t.fillText('ART DIRECTOR // DESIGNER', px, ruleY + th * 0.022);

  // Centered portrait frame
  const photoW = tw * 0.45;
  const photoH = th * 0.345;
  const photoX = (tw - photoW) / 2;
  const photoY = th * 0.255;
  const photoR = tw * 0.028;

  t.save();
  rr(t, photoX, photoY, photoW, photoH, photoR);
  t.fillStyle = '#e4e4e7';
  t.fill();
  t.clip();

  if (portraitImg && portraitImg.naturalWidth > 0) {
    // Tightly crop to Afnan's face, parted hair, freckles, and rimless glasses
    // (excludes the phone on right and lower-left text from image_40b43fe3.png)
    const iw = portraitImg.naturalWidth;
    const ih = portraitImg.naturalHeight;
    const sx = iw * 0.01;
    const sy = ih * 0.09;
    const sw = iw * 0.56;
    const sh = ih * 0.44;

    const scale = Math.max(photoW / sw, photoH / sh);
    const dw = sw * scale;
    const dh = sh * scale;
    const dx = photoX + (photoW - dw) / 2;
    const dy = photoY + (photoH - dh) / 2;

    t.filter = 'grayscale(1) contrast(1.08)';
    t.imageSmoothingQuality = 'high';
    t.drawImage(portraitImg, sx, sy, sw, sh, dx, dy, dw, dh);
    t.filter = 'none';
  }
  t.restore();

  // Subtle frame stroke around portrait
  t.strokeStyle = 'rgba(0,0,0,0.12)';
  t.lineWidth = Math.max(1, tw * 0.003);
  rr(t, photoX, photoY, photoW, photoH, photoR);
  t.stroke();

  // Four dotted metadata rows
  const rows: [string, string][] = [
    ['NAME', 'MUHAMMAD AFNAN ALI MIR'],
    ['FOCUS', 'MOTION DESIGN'],
    ['ROLL NO.', '2603031'],
    ['EMAIL', 'AFNANMEER30@GMAIL.COM'],
  ];

  let rowY = th * 0.655;
  const rowStep = th * 0.078;
  const fontSize = Math.max(9, Math.round(tw * 0.0365));

  for (const [label, value] of rows) {
    t.fillStyle = '#18181b';
    t.textBaseline = 'bottom';

    t.textAlign = 'left';
    t.font = `700 ${fontSize}px "Inter Tight", "Plus Jakarta Sans", system-ui, sans-serif`;
    t.fillText(label, px, rowY);

    t.textAlign = 'right';
    t.font = `600 ${fontSize}px "Inter Tight", "Plus Jakarta Sans", system-ui, sans-serif`;
    t.fillText(value, tw - px, rowY, contentW * 0.78);

    // Dotted underline
    t.save();
    t.strokeStyle = '#3f3f46';
    t.lineWidth = Math.max(1.2, tw * 0.0045);
    t.setLineDash([tw * 0.008, tw * 0.011]);
    t.beginPath();
    t.moveTo(px, rowY + th * 0.014);
    t.lineTo(tw - px, rowY + th * 0.014);
    t.stroke();
    t.restore();

    rowY += rowStep;
  }
}

export interface SwingingLanyardBadgeProps {
  /** Path to Afnan's custom portrait image embedded on the ID Card insert */
  portraitSrc?: string;
  /** Whether the user has scrolled to the reveal point at the end of the Contacts section */
  revealed?: boolean;
  /** Base card height in CSS pixels (scales responsively on smaller screens) */
  size?: number;
  strapColor?: string;
  className?: string;
}

const IMAGE_CACHE = new Map<string, HTMLImageElement>();

export function SwingingLanyardBadge({
  portraitSrc = '/assets/aistudio/image_40b43fe3.png',
  revealed = true,
  size = 360,
  strapColor = '#3f3f46',
  className,
}: SwingingLanyardBadgeProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const valsRef = useRef({
    portraitSrc,
    revealed,
    size,
    strapColor,
  });
  valsRef.current = { portraitSrc, revealed, size, strapColor };
  const impulseRef = useRef(0);
  const wakeRef = useRef<(() => void) | null>(null);

  // Trigger a gentle realistic swing impulse whenever the ID card drops in from top center
  useEffect(() => {
    if (revealed) {
      impulseRef.current += 1;
      wakeRef.current?.();
    }
  }, [revealed]);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced =
      typeof window !== 'undefined' &&
      !!window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let last = -1;
    let acc = 0;
    let ready = false;
    let visible = true;
    let seenImpulse = impulseRef.current;

    const iJ = N;
    const iRA = N + 1;
    const iP = 2 * N + 1;
    const iB = 2 * N + 2;
    const pts: Pt[] = [];
    for (let i = 0; i <= iB; i++) pts.push({ x: 0, y: 0, px: 0, py: 0, im: 1 });
    const leftIdx: number[] = [];
    for (let k = 0; k < N; k++) leftIdx.push(k);
    leftIdx.push(iJ);
    const rightIdx: number[] = [];
    for (let k = 0; k < N; k++) rightIdx.push(iRA + k);
    rightIdx.push(iJ);

    let ptrX = 0;
    let ptrY = 0;
    let over = 0;
    let overTarget = 0;
    let userDrag: null | { t: number; lx: number; tx: number; ty: number } = null;

    const getImage = (src?: string) => {
      if (!src) return null;
      let img = IMAGE_CACHE.get(src);
      if (!img) {
        img = new Image();
        img.decoding = 'async';
        img.onload = () => {
          wake();
        };
        img.src = src;
        IMAGE_CACHE.set(src, img);
      }
      return img.complete && img.naturalWidth > 0 ? img : null;
    };

    const adv = ADVANCED_DEFAULTS;

    const geom = (v: typeof valsRef.current) => {
      const responsiveSz = Math.min(v.size, Math.max(210, H * 0.56, Math.min(W * 0.56, v.size)));
      const sz = Math.max(180, Math.min(v.size, responsiveSz));
      const s = sz / 400;
      const cx = W / 2;
      const ay = (adv.anchorY / 100) * H;
      const jy = 0.2 * H;
      const spread = adv.strapSpread * s;
      const clipLen = adv.clipLength * s;
      const slotY = SLOT_Y * s;
      const hH = sz;
      const hW = (sz * adv.holderWidth) / 100;
      const stick = hH - slotY;
      const segL = Math.hypot(spread, jy - ay) / N;
      const minJB = Math.sqrt(
        clipLen * clipLen + stick * stick + 2 * clipLen * stick * Math.cos(MAX_SLOT_BEND),
      );
      const minSP = Math.sqrt(
        segL * segL + clipLen * clipLen - 2 * segL * clipLen * Math.cos(MIN_CRIMP_ANGLE),
      );
      return { s, cx, ay, jy, spread, clipLen, slotY, hH, hW, stick, segL, minJB, minSP };
    };

    const place = (G: ReturnType<typeof geom>) => {
      for (let k = 0; k <= N; k++) {
        const t = k / N;
        const l = pts[leftIdx[k]];
        l.x = G.cx - G.spread * (1 - t);
        l.y = G.ay + (G.jy - G.ay) * t;
        const r = pts[rightIdx[k]];
        r.x = G.cx + G.spread * (1 - t);
        r.y = G.ay + (G.jy - G.ay) * t;
      }
      pts[iP].x = G.cx;
      pts[iP].y = G.jy + G.clipLen;
      pts[iB].x = G.cx;
      pts[iB].y = G.jy + G.clipLen + G.stick;
      for (const p of pts) {
        p.px = p.x;
        p.py = p.y;
      }
    };

    const grabPoint = (t: number, lx: number) => {
      const P = pts[iP];
      const B = pts[iB];
      const len = Math.hypot(B.x - P.x, B.y - P.y) || 1;
      const ux = (B.x - P.x) / len;
      const uy = (B.y - P.y) / len;
      return { x: P.x + ux * t * len + uy * lx, y: P.y + uy * t * len - ux * lx };
    };

    const satisfy = (a: Pt, b: Pt, rest: number) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const w = a.im + b.im;
      if (!w) return;
      const diff = (d - rest) / (d * w);
      a.x += dx * diff * a.im;
      a.y += dy * diff * a.im;
      b.x -= dx * diff * b.im;
      b.y -= dy * diff * b.im;
    };

    const apart = (a: Pt, b: Pt, minD: number) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      if (d >= minD) return;
      const w = a.im + b.im;
      if (!w) return;
      const diff = (d - minD) / (d * w);
      a.x += dx * diff * a.im;
      a.y += dy * diff * a.im;
      b.x -= dx * diff * b.im;
      b.y -= dy * diff * b.im;
    };

    const soft = (a: Pt, b: Pt, rest: number, k: number) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 1e-6;
      const w = a.im + b.im;
      if (!w) return;
      const diff = ((d - rest) / (d * w)) * k;
      a.x += dx * diff * a.im;
      a.y += dy * diff * a.im;
      b.x -= dx * diff * b.im;
      b.y -= dy * diff * b.im;
    };

    const tether = (A: Pt, p: Pt, maxD: number) => {
      const dx = p.x - A.x;
      const dy = p.y - A.y;
      const d = Math.hypot(dx, dy);
      if (d > maxD && d > 0) {
        p.x = A.x + (dx / d) * maxD;
        p.y = A.y + (dy / d) * maxD;
      }
    };

    const keepIn = (G: ReturnType<typeof geom>) => {
      const P = pts[iP];
      const B = pts[iB];
      const pad = G.s + 4;
      const hw = G.hW / 2;
      const xOk = W > G.hW + 2 * pad;
      const yOk = H > G.hH + 2 * pad;
      if (!xOk && !yOk) return;
      for (const t of [-G.slotY / G.stick, 1]) {
        for (const side of [-1, 1]) {
          const len = Math.hypot(B.x - P.x, B.y - P.y) || 1;
          const ux = (B.x - P.x) / len;
          const uy = (B.y - P.y) / len;
          const cx = P.x + ux * t * len + uy * side * hw;
          const cy = P.y + uy * t * len - ux * side * hw;
          let dx = 0;
          let dy = 0;
          if (xOk) dx = Math.max(0, pad - cx) + Math.min(0, W - pad - cx);
          if (yOk) dy = Math.max(0, pad - cy) + Math.min(0, H - pad - cy);
          if (!dx && !dy) continue;
          const den = (1 - t) * (1 - t) + t * t;
          P.x += (dx * (1 - t)) / den;
          P.y += (dy * (1 - t)) / den;
          B.x += (dx * t) / den;
          B.y += (dy * t) / den;
        }
      }
    };

    const step = (
      h: number,
      G: ReturnType<typeof geom>,
      hoverAmt: number,
      settling: boolean,
    ) => {
      const ropeIm = 1 / Math.max(0.02, (adv.ropeWeight / 100) * 0.5);
      for (let i = 0; i < pts.length; i++) pts[i].im = ropeIm;
      pts[iP].im = 1;
      pts[iB].im = 1;
      const LA = pts[0];
      const RA = pts[iRA];
      LA.im = 0;
      RA.im = 0;
      LA.x = LA.px = G.cx - G.spread;
      LA.y = LA.py = G.ay;
      RA.x = RA.px = G.cx + G.spread;
      RA.y = RA.py = G.ay;

      const g = 15 * H;
      const c = settling ? 12 : 1.25;
      const keep = Math.exp(-c * h);
      const maxStep = H * 0.04;
      for (const p of pts) {
        if (p.im === 0) continue;
        let vx = (p.x - p.px) * keep;
        let vy = (p.y - p.py) * keep;
        const sp = Math.hypot(vx, vy);
        if (sp > maxStep) {
          vx *= maxStep / sp;
          vy *= maxStep / sp;
        }
        p.px = p.x;
        p.py = p.y;
        p.x += vx;
        p.y += vy + g * h * h;
      }

      const grab = settling ? null : userDrag;
      if (!settling && !grab && hoverAmt > 0 && over > 0.001) {
        const B = pts[iB];
        B.x += (ptrX - B.x) * 10 * hoverAmt * over * h * h;
      }
      if (grab) {
        const P = pts[iP];
        const B = pts[iB];
        const gp = grabPoint(grab.t, grab.lx);
        const f = 1 - Math.exp(-((adv.dragStiffness / 50) * 20) * h);
        const dX = (grab.tx - gp.x) * f;
        const dY = (grab.ty - gp.y) * f;
        const t = grab.t;
        const den = (1 - t) * (1 - t) + t * t;
        P.x += (dX * (1 - t)) / den;
        P.y += (dY * (1 - t)) / den;
        B.x += (dX * t) / den;
        B.y += (dY * t) / den;
      }

      const iters = adv.iterations;
      const give = adv.stretch / 100;
      const kStep = 1 - 0.12 * give;
      const kIter = 1 - Math.pow(1 - kStep, 1 / iters);
      const reach = 1 + 0.5 * give;
      for (let it = 0; it < iters; it++) {
        for (let k = 0; k < N; k++) {
          soft(pts[leftIdx[k]], pts[leftIdx[k + 1]], G.segL, kIter);
          soft(pts[rightIdx[k]], pts[rightIdx[k + 1]], G.segL, kIter);
        }
        satisfy(pts[iJ], pts[iP], G.clipLen);
        satisfy(pts[iP], pts[iB], G.stick);
        for (let k = 1; k <= N; k++) {
          tether(LA, pts[leftIdx[k]], k * G.segL * reach);
          tether(RA, pts[rightIdx[k]], k * G.segL * reach);
        }
        satisfy(pts[leftIdx[N - 1]], pts[rightIdx[N - 1]], 0);
        apart(pts[iJ], pts[iB], G.minJB);
        apart(pts[leftIdx[N - 1]], pts[iP], G.minSP);
        apart(pts[rightIdx[N - 1]], pts[iP], G.minSP);
        satisfy(pts[iJ], pts[iP], G.clipLen);
        satisfy(pts[iP], pts[iB], G.stick);
        keepIn(G);
      }
    };

    const settle = () => {
      const G = geom(valsRef.current);
      place(G);
      for (let i = 0; i < 420; i++) step(SUB, G, 0, true);
      for (const p of pts) {
        p.px = p.x;
        p.py = p.y;
      }
    };

    const SHADOW_OFF = 20000;
    const withShadow = (s: number, drawFn: () => void) => {
      ctx.save();
      ctx.shadowColor = rgba(adv.shadowColor, adv.shadowOpacity / 100);
      ctx.shadowBlur = adv.shadowBlur * s * dpr;
      ctx.shadowOffsetX = (SHADOW_OFF + adv.shadowX * s) * dpr;
      ctx.shadowOffsetY = adv.shadowY * s * dpr;
      ctx.translate(-SHADOW_OFF, 0);
      ctx.fillStyle = '#000';
      ctx.strokeStyle = '#000';
      drawFn();
      ctx.restore();
    };

    const polyline = (list: Pt[]) => {
      ctx.beginPath();
      ctx.moveTo(list[0].x, list[0].y);
      for (let i = 1; i < list.length; i++) ctx.lineTo(list[i].x, list[i].y);
    };

    const angDiff = (a: number, b: number) => {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return Math.abs(d);
    };

    const smooth = (e: number[][], first: boolean) => {
      if (first) ctx.moveTo(e[0][0], e[0][1]);
      else ctx.lineTo(e[0][0], e[0][1]);
      for (let i = 1; i < e.length - 1; i++) {
        ctx.quadraticCurveTo(
          e[i][0],
          e[i][1],
          (e[i][0] + e[i + 1][0]) / 2,
          (e[i][1] + e[i + 1][1]) / 2,
        );
      }
      ctx.lineTo(e[e.length - 1][0], e[e.length - 1][1]);
    };

    type Strap = { list: Pt[]; L: number[][]; R: number[][]; wf: number[]; fade: number[] };

    const strapEdges = (
      list: Pt[],
      base: number,
      width: number,
      restSeg: number,
      sMerge: number,
      sFull: number,
    ): Strap => {
      const n = list.length;
      const L: number[][] = [];
      const R: number[][] = [];
      const wf: number[] = [];
      const fade: number[] = [];
      const sUp: number[] = new Array(n);
      sUp[n - 1] = 0;
      for (let i = n - 2; i >= 0; i--) {
        sUp[i] = sUp[i + 1] + Math.hypot(list[i + 1].x - list[i].x, list[i + 1].y - list[i].y);
      }
      for (let i = 0; i < n; i++) {
        const a = list[Math.max(0, i - 1)];
        const b = list[Math.min(n - 1, i + 1)];
        const tx = b.x - a.x;
        const ty = b.y - a.y;
        const tl = Math.hypot(tx, ty) || 1;
        const ang = Math.atan2(ty, tx);
        const dev = angDiff(ang, base);
        const turn = 0.84 + 0.16 * Math.abs(Math.cos(Math.min(dev * 1.2, Math.PI / 2)));
        const ratio = tl / Math.max(1e-3, restSeg * (i === 0 || i === n - 1 ? 1 : 2));
        const k = Math.max(0, Math.min(1, (sUp[i] - sMerge) / Math.max(1e-3, sFull - sMerge)));
        const fd = k * k * (3 - 2 * k);
        const f = 1 - (1 - turn * Math.max(0.72, Math.min(1, 1 - (ratio - 1) * 1.2))) * fd;
        wf.push(f);
        fade.push(fd);
        const nx = -ty / tl;
        const ny = tx / tl;
        const hw = (width / 2) * f;
        L.push([list[i].x + nx * hw, list[i].y + ny * hw]);
        R.push([list[i].x - nx * hw, list[i].y - ny * hw]);
      }
      return { list, L, R, wf, fade };
    };

    const outline = (st: Strap) => {
      smooth(st.L, true);
      smooth([...st.R].reverse(), false);
      ctx.closePath();
    };

    const alongStrap = (st: Strap, rgb: string, alpha: (i: number) => number) => {
      const list = st.list;
      const n = list.length;
      const x0 = list[0].x;
      const y0 = list[0].y;
      const ax = list[n - 1].x - x0;
      const ay = list[n - 1].y - y0;
      const aa = ax * ax + ay * ay || 1;
      const g = ctx.createLinearGradient(x0, y0, x0 + ax, y0 + ay);
      let t = 0;
      for (let i = 0; i < n; i++) {
        t = Math.max(t, Math.min(1, ((list[i].x - x0) * ax + (list[i].y - y0) * ay) / aa));
        g.addColorStop(t, `rgba(${rgb},${Math.max(0, alpha(i))})`);
      }
      return g;
    };

    const drawStraps = (
      left: Pt[],
      right: Pt[],
      baseL: number,
      baseR: number,
      width: number,
      color: string,
      sheen: number,
      restSeg: number,
    ) => {
      const n = left.length;
      const J = left[n - 1];
      const S = left[n - 2];
      const stem = Math.hypot(S.x - J.x, S.y - J.y);
      const lx = left[n - 3].x - S.x;
      const ly = left[n - 3].y - S.y;
      const rx = right[n - 3].x - S.x;
      const ry = right[n - 3].y - S.y;
      const c = (lx * rx + ly * ry) / (Math.hypot(lx, ly) * Math.hypot(rx, ry) || 1);
      const half = Math.acos(Math.max(-1, Math.min(1, c))) / 2;
      const crotch = stem + Math.min(4 * width, width / 2 / Math.max(0.05, Math.sin(half)));
      const sMerge = crotch + 0.5 * width;
      const sFull = sMerge + 2.5 * width;
      const A = strapEdges(left, baseL, width, restSeg, sMerge, sFull);
      const B = strapEdges(right, baseR, width, restSeg, sMerge, sFull);

      for (const st of [A, B]) {
        ctx.beginPath();
        outline(st);
        ctx.fillStyle = color;
        ctx.fill();
        if (st.wf.some((f) => f < 0.99)) {
          ctx.beginPath();
          outline(st);
          ctx.fillStyle = alongStrap(st, '0,0,0', (i) => Math.min(0.3, (1 - st.wf[i]) * 1.6));
          ctx.fill();
        }
        if (sheen > 0) {
          ctx.beginPath();
          smooth(
            st.L.map((l, i) => [l[0] + (st.R[i][0] - l[0]) * 0.3, l[1] + (st.R[i][1] - l[1]) * 0.3]),
            true,
          );
          ctx.strokeStyle = alongStrap(st, '255,255,255', (i) => sheen * 0.3 * st.fade[i]);
          ctx.lineWidth = width * 0.22;
          ctx.lineJoin = 'round';
          ctx.stroke();
        }
      }
    };

    let tileKey = '';
    let tilePat: CanvasPattern | null = null;
    const tileM = new DOMMatrix();
    const insertTile = (img: HTMLImageElement | null, iw: number, ih: number) => {
      const q = 2 * dpr;
      const tw = Math.ceil(iw * q) + 2;
      const th = Math.ceil(ih * q) + 2;
      const key = `${img ? `${img.src}:${img.naturalWidth}` : 'pending'}|${tw}|${th}`;
      if (key === tileKey) return tilePat;
      tileKey = key;
      tilePat = null;
      const c = document.createElement('canvas');
      c.width = tw;
      c.height = th;
      const t = c.getContext('2d');
      if (!t) return null;
      paintAfnanIdCard(t, tw, th, img);
      tilePat = ctx.createPattern(c, 'no-repeat');
      return tilePat;
    };

    const drawCard = (
      v: typeof valsRef.current,
      G: ReturnType<typeof geom>,
      ang: number,
      hoverAmt: number,
    ) => {
      const s = G.s;
      const P = pts[iP];
      const top = -G.slotY;
      const left = -G.hW / 2;
      const r = adv.holderRadius * s;
      ctx.save();
      ctx.translate(P.x, P.y);
      ctx.rotate(ang);

      const holeR = (adv.holeSize / 2) * s;
      const holeX = Math.min(80 * s, G.hW / 2 - holeR - 6 * s);
      const sleevePath = () => {
        rr(ctx, left, top, G.hW, G.hH, r);
        if (holeR > 0) {
          for (const hx of [-holeX, holeX]) {
            ctx.moveTo(hx + holeR, 0);
            ctx.arc(hx, 0, holeR, 0, Math.PI * 2);
          }
        }
        const sw = 30 * s;
        const sh = 6.5 * s;
        ctx.moveTo(-sw + sh, -sh);
        ctx.lineTo(sw - sh, -sh);
        ctx.arc(sw - sh, 0, sh, -Math.PI / 2, Math.PI / 2);
        ctx.lineTo(-sw + sh, sh);
        ctx.arc(-sw + sh, 0, sh, Math.PI / 2, Math.PI * 1.5);
        ctx.closePath();
      };

      // Translucent sleeve
      ctx.globalAlpha = adv.holderOpacity / 100;
      ctx.fillStyle = adv.holderColor;
      sleevePath();
      ctx.fill('evenodd');
      ctx.globalAlpha = 1;

      // Custom ID CARD insert
      const m = adv.insertMargin * s;
      const ix = left + m;
      const iy = top + adv.insertTop * s;
      const iw = G.hW - 2 * m;
      const ih = G.hH - adv.insertTop * s - 8 * s;
      const img = getImage(v.portraitSrc);
      const tile = insertTile(img, iw, ih);
      if (tile) {
        tileM.a = tileM.d = 1 / (2 * dpr);
        tileM.e = ix - 1 / (2 * dpr);
        tileM.f = iy - 1 / (2 * dpr);
        tile.setTransform(tileM);
        ctx.fillStyle = tile;
      } else {
        ctx.fillStyle = '#fafafa';
      }
      ctx.fillRect(ix, iy, iw, ih);

      // Top band rims & weld seam
      ctx.lineWidth = 1.5 * s;
      ctx.strokeStyle = adv.borderColor;
      for (const hx of [-holeX, holeX]) {
        ctx.beginPath();
        ctx.arc(hx, 0, holeR, 0, Math.PI * 2);
        ctx.stroke();
      }
      rr(ctx, -30 * s, -6.5 * s, 60 * s, 13 * s, 6.5 * s);
      ctx.stroke();
      ctx.lineWidth = 1 * s;
      ctx.strokeStyle = adv.borderColor;
      ctx.beginPath();
      ctx.moveTo(left + 3 * s, top + 48 * s);
      ctx.lineTo(-left - 3 * s, top + 48 * s);
      ctx.stroke();
      ctx.strokeStyle = '#A6A5AD';
      ctx.beginPath();
      ctx.moveTo(left + 3 * s, top + 51 * s);
      ctx.lineTo(-left - 3 * s, top + 51 * s);
      ctx.stroke();

      // Gloss specular sheen
      const gl = adv.gloss / 100;
      if (gl > 0) {
        const lg = ctx.createLinearGradient(left, 0, -left, 0);
        lg.addColorStop(0, `rgba(255,255,255,${0.7 * gl})`);
        lg.addColorStop(0.1, 'rgba(255,255,255,0)');
        lg.addColorStop(0.86, 'rgba(0,0,0,0)');
        lg.addColorStop(1, `rgba(0,0,0,${0.14 * gl})`);
        ctx.fillStyle = lg;
        sleevePath();
        ctx.fill('evenodd');

        const sp =
          0.35 + Math.sin(ang) * 1.1 + over * hoverAmt * ((ptrX - P.x) / Math.max(1, W)) * 0.6;
        if (sp > -0.15 && sp < 1.15) {
          const bg = ctx.createLinearGradient(left, top, -left, top + G.hH);
          const a = Math.max(0, Math.min(1, sp - 0.14));
          const b = Math.max(0, Math.min(1, sp));
          const c = Math.max(0, Math.min(1, sp + 0.14));
          bg.addColorStop(a, 'rgba(255,255,255,0)');
          bg.addColorStop(b, `rgba(255,255,255,${0.45 * gl})`);
          bg.addColorStop(c, 'rgba(255,255,255,0)');
          ctx.fillStyle = bg;
          sleevePath();
          ctx.fill('evenodd');
        }
      }

      // Sleeve edges
      ctx.lineWidth = 2 * s;
      ctx.strokeStyle = adv.borderColor;
      rr(ctx, left, top, G.hW, G.hH, r);
      ctx.stroke();
      ctx.lineWidth = 1 * s;
      ctx.strokeStyle = 'rgba(228,228,230,0.8)';
      rr(ctx, left + 5 * s, top + 5 * s, G.hW - 10 * s, G.hH - 10 * s, Math.max(0, r - 4 * s));
      ctx.stroke();
      ctx.restore();
    };

    const drawClip = (
      v: typeof valsRef.current,
      G: ReturnType<typeof geom>,
      cardAng: number,
      front: boolean,
    ) => {
      const J = pts[iJ];
      const P = pts[iP];
      const Sl = pts[leftIdx[N - 1]];
      const Sr = pts[rightIdx[N - 1]];
      const s = G.s;
      const L = Math.hypot(P.x - J.x, P.y - J.y) || 1;
      const ux = (P.x - J.x) / L;
      const uy = (P.y - J.y) / L;
      const ang = Math.atan2(uy, ux) - Math.PI / 2;
      const silver = adv.clipColor;
      const light = mix(silver, '#FFFFFF', 0.7);
      const dark = mix(silver, '#000000', 0.5);
      const metal = (x0: number, x1: number) => {
        const g = ctx.createLinearGradient(x0, 0, x1, 0);
        g.addColorStop(0, light);
        g.addColorStop(0.35, silver);
        g.addColorStop(0.75, mix(silver, '#000000', 0.2));
        g.addColorStop(1, dark);
        return g;
      };

      const T = { x: J.x + ux * 0.3 * L, y: J.y + uy * 0.3 * L };
      const cs = Math.cos(cardAng);
      const sn = Math.sin(cardAng);
      const Bt = { x: P.x - sn * 2 * s, y: P.y + cs * 2 * s };
      const ry = Math.max(4 * s, Math.hypot(Bt.x - T.x, Bt.y - T.y) / 2);
      const rx = ry * 0.55;
      const ringW = 4.2 * s;
      const ringAng = Math.atan2(Bt.y - T.y, Bt.x - T.x) - Math.PI / 2;
      const ringArc = (a0: number, a1: number) => {
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, a0, a1);
      };
      const wire = (a0: number, a1: number, shade: number) => {
        ctx.lineCap = 'round';
        ringArc(a0, a1);
        ctx.strokeStyle = mix(dark, '#000000', shade);
        ctx.lineWidth = ringW;
        ctx.stroke();
        ringArc(a0, a1);
        ctx.strokeStyle = mix(silver, '#000000', shade);
        ctx.lineWidth = ringW * 0.62;
        ctx.stroke();
        ringArc(a0 + 0.12, a1 - 0.12);
        ctx.strokeStyle = `rgba(255,255,255,${0.75 * (1 - shade)})`;
        ctx.lineWidth = ringW * 0.2;
        ctx.stroke();
      };

      ctx.save();
      ctx.translate((T.x + Bt.x) / 2, (T.y + Bt.y) / 2);
      ctx.rotate(ringAng);
      if (!front) {
        wire(-Math.PI / 2, Math.PI / 2, 0.3);
        ctx.restore();
        return;
      }
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.3)';
      ctx.shadowBlur = 3 * s * dpr;
      ctx.shadowOffsetX = 1.5 * s * dpr;
      ctx.shadowOffsetY = 2 * s * dpr;
      ringArc(Math.PI / 2, Math.PI * 1.5);
      ctx.strokeStyle = dark;
      ctx.lineWidth = ringW;
      ctx.stroke();
      ctx.restore();
      wire(Math.PI / 2, Math.PI * 1.5, 0);
      ctx.restore();

      ctx.save();
      ctx.translate(J.x, J.y);
      ctx.rotate(ang);
      const strapW = adv.strapWidth * s;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const tabW = strapW;
      const sx = (Sl.x + Sr.x) / 2 - J.x;
      const sy = (Sl.y + Sr.y) / 2 - J.y;
      const stemLen = Math.hypot(sx, sy) || 1;
      const tabLen = Math.min(stemLen, strapW * 0.25);
      ctx.save();
      ctx.rotate(-ang);
      ctx.rotate(Math.atan2(sy, sx) + Math.PI / 2);
      ctx.fillStyle = v.strapColor;
      rr(ctx, -tabW / 2, -tabLen, tabW, tabLen + 0.05 * L, tabW * 0.15);
      ctx.fill();
      ctx.restore();

      ctx.lineWidth = 0.034 * L;
      ctx.strokeStyle = dark;
      ctx.beginPath();
      ctx.ellipse(0, 0.245 * L, 0.05 * L, 0.065 * L, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 0.018 * L;
      ctx.strokeStyle = light;
      ctx.beginPath();
      ctx.ellipse(0, 0.245 * L, 0.05 * L, 0.065 * L, 0, Math.PI * 0.9, Math.PI * 1.6);
      ctx.stroke();

      const cw = strapW * 1.55;
      const ch = 0.22 * L;
      ctx.fillStyle = metal(-cw / 2, cw / 2);
      rr(ctx, -cw / 2, -0.03 * L, cw, ch, 0.05 * L);
      ctx.fill();
      ctx.strokeStyle = mix(dark, '#000000', 0.25);
      ctx.lineWidth = 0.016 * L;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 0.012 * L;
      rr(ctx, -cw / 2 + 0.03 * L, -0.03 * L + 0.03 * L, cw - 0.06 * L, ch - 0.06 * L, 0.03 * L);
      ctx.stroke();
      ctx.restore();
    };

    const draw = (
      v: typeof valsRef.current,
      G: ReturnType<typeof geom>,
      hoverAmt: number,
    ) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      const s = G.s;
      const P = pts[iP];
      const B = pts[iB];
      const ang = Math.atan2(B.y - P.y, B.x - P.x) - Math.PI / 2;
      const left = leftIdx.map((i) => pts[i]);
      const right = rightIdx.map((i) => pts[i]);
      const strapW = adv.strapWidth * s;
      const baseL = Math.atan2(G.jy - G.ay, G.spread);
      const baseR = Math.atan2(G.jy - G.ay, -G.spread);

      if (adv.shadowOpacity > 0) {
        withShadow(s, () => {
          ctx.lineWidth = strapW;
          ctx.lineJoin = 'round';
          polyline(left);
          ctx.stroke();
          polyline(right);
          ctx.stroke();
        });
        withShadow(s, () => {
          ctx.translate(P.x, P.y);
          ctx.rotate(ang);
          rr(ctx, -G.hW / 2, -G.slotY, G.hW, G.hH, adv.holderRadius * s);
          ctx.fill();
        });
      }

      const sheen = adv.strapSheen / 100;
      drawStraps(left, right, baseL, baseR, strapW, v.strapColor, sheen, G.segL);
      drawClip(v, G, ang, false);
      drawCard(v, G, ang, hoverAmt);
      drawClip(v, G, ang, true);
    };

    let idleTimer = 0;

    function wake() {
      idleTimer = 0;
      if (visible && !raf) {
        last = -1;
        raf = requestAnimationFrame(frame);
      }
    }
    wakeRef.current = wake;

    const frame = (now: number) => {
      if (!visible) {
        raf = 0;
        return;
      }
      if (!ready) {
        raf = requestAnimationFrame(frame);
        return;
      }

      const dt = last < 0 ? 0 : Math.min((now - last) / 1000, 1 / 20);
      last = now;
      const v = valsRef.current;
      const G = geom(v);

      // Apply natural drop-in swing nudge when newly revealed
      if (impulseRef.current !== seenImpulse) {
        seenImpulse = impulseRef.current;
        idleTimer = 0;
        if (!reduced) {
          pts[iB].px -= 4.8 * G.s;
          pts[iP].px -= 2.1 * G.s;
        }
      }

      const hoverAmt = reduced ? 0 : adv.hover / 50;
      over += (overTarget - over) * (1 - Math.exp(-dt * 6));
      if (!reduced) {
        acc += dt;
        let n = 0;
        while (acc >= SUB && n < 24) {
          step(SUB, G, hoverAmt, false);
          acc -= SUB;
          n++;
        }
        if (n >= 24) acc = 0;
      }
      draw(v, G, hoverAmt);

      const B = pts[iB];
      const P = pts[iP];
      const speedSq =
        (B.x - B.px) * (B.x - B.px) +
        (B.y - B.py) * (B.y - B.py) +
        (P.x - P.px) * (P.x - P.px) +
        (P.y - P.py) * (P.y - P.py);

      const imgReady = !!getImage(v.portraitSrc);
      if (imgReady && !userDrag && over < 0.01 && speedSq < 0.004) {
        idleTimer += dt || 0.016;
      } else {
        idleTimer = 0;
      }

      if (idleTimer > 1.2) {
        raf = 0;
        return;
      }
      raf = requestAnimationFrame(frame);
    };

    const resize = () => {
      const w = root.offsetWidth;
      const h = root.offsetHeight;
      if (!w || !h) return;
      const changed = w !== W || h !== H;
      W = w;
      H = h;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      if (changed) {
        settle();
        ready = true;
      }
      draw(valsRef.current, geom(valsRef.current), 0);
    };

    const hitCard = (x: number, y: number) => {
      const G = geom(valsRef.current);
      const P = pts[iP];
      const B = pts[iB];
      const len = Math.hypot(B.x - P.x, B.y - P.y) || 1;
      const ux = (B.x - P.x) / len;
      const uy = (B.y - P.y) / len;
      const dx = x - P.x;
      const dy = y - P.y;
      const lx = dx * uy - dy * ux;
      const ly = dx * ux + dy * uy;
      const pad = 10;
      if (Math.abs(lx) <= G.hW / 2 + pad && ly >= -G.slotY - pad && ly <= G.stick + pad) {
        return { t: Math.max(0.02, Math.min(1, ly / G.stick)), lx };
      }
      return null;
    };

    const local = (e: PointerEvent) => {
      const r = root.getBoundingClientRect();
      const k = r.width / (W || 1) || 1;
      return [(e.clientX - r.left) / k, (e.clientY - r.top) / k];
    };

    const onDown = (e: PointerEvent) => {
      if (reduced) return;
      wake();
      const [x, y] = local(e);
      const hit = hitCard(x, y);
      if (!hit) return;
      userDrag = { t: hit.t, lx: hit.lx, tx: x, ty: y };
      try {
        root.setPointerCapture(e.pointerId);
      } catch {
        // ignore pointer capture fallback
      }
      root.style.cursor = 'grabbing';
      e.preventDefault();
    };

    const onMove = (e: PointerEvent) => {
      [ptrX, ptrY] = local(e);
      overTarget = 1;
      wake();
      if (userDrag) {
        userDrag.tx = ptrX;
        userDrag.ty = ptrY;
        return;
      }
      if (!reduced) root.style.cursor = hitCard(ptrX, ptrY) ? 'grab' : 'default';
    };

    const onLeave = () => {
      if (!userDrag) overTarget = 0;
    };

    const onUp = (e: PointerEvent) => {
      if (!userDrag) return;
      userDrag = null;
      wake();
      try {
        root.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      root.style.cursor = 'grab';
    };

    root.addEventListener('pointerdown', onDown);
    root.addEventListener('pointermove', onMove);
    root.addEventListener('pointerleave', onLeave);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    const ro = new ResizeObserver(resize);
    ro.observe(root);
    resize();

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        wake();
      }
    });
    io.observe(root);
    wake();

    return () => {
      wakeRef.current = null;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      root.removeEventListener('pointerdown', onDown);
      root.removeEventListener('pointermove', onMove);
      root.removeEventListener('pointerleave', onLeave);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, []);

  return (
    <div
      ref={rootRef}
      data-testid="swinging-lanyard-badge"
      aria-label="Interactive swinging ID card of Muhammad Afnan Ali Mir — drag to swing"
      className={className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'visible',
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
      />
    </div>
  );
}

export default SwingingLanyardBadge;
