export type RGBA = [number, number, number, number];

export const GREETINGS = [
  'H E L L O',
  'B O N J O U R',
  'H O L A',
  '안녕하세요',
  'C I A O',
  'H A L L O',
  'こんにちは',
] as const;

export const clamp = (x: number, a: number, b: number): number =>
  x < a ? a : x > b ? b : x;

export const fract = (x: number): number => x - Math.floor(x);

/**
 * Parses hex, rgb/rgba, hsl/hsla, and CSS var(--token, fallback) color strings
 * into normalized [0..1] RGBA tuples for WebGL uniforms.
 */
export function parseColor(input: string | undefined, fallback: RGBA): RGBA {
  if (!input) return fallback;
  let s = String(input).trim();
  if (s.slice(0, 4).toLowerCase() === 'var(') {
    const comma = s.indexOf(',');
    const close = s.lastIndexOf(')');
    if (comma < 0 || close < comma) return fallback;
    s = s.slice(comma + 1, close).trim();
  }
  if (s[0] === '#') {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) {
      let x = '';
      for (const c of h) x += c + c;
      h = x;
    }
    if (h.length === 6) h += 'ff';
    if (h.length !== 8 || /[^0-9a-f]/i.test(h)) return fallback;
    return [
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255,
      parseInt(h.slice(6, 8), 16) / 255,
    ];
  }
  const m = s.match(/^(rgba?|hsla?)\(([^)]*)\)$/i);
  if (!m) return fallback;
  const parts = m[2].split(/[\s,/]+/).filter((p) => p.length > 0);
  if (parts.length < 3) return fallback;
  const num = (t: string, scale: number) => {
    const v = parseFloat(t);
    if (!Number.isFinite(v)) return 0;
    return t.indexOf('%') >= 0 ? (v / 100) * scale : v;
  };
  const alpha = parts.length > 3 ? clamp(num(parts[3], 1), 0, 1) : 1;
  if (m[1].toLowerCase().slice(0, 3) === 'rgb') {
    return [
      clamp(num(parts[0], 255) / 255, 0, 1),
      clamp(num(parts[1], 255) / 255, 0, 1),
      clamp(num(parts[2], 255) / 255, 0, 1),
      alpha,
    ];
  }
  const hh = fract(parseFloat(parts[0]) / 360);
  const sat = clamp(num(parts[1], 1), 0, 1);
  const li = clamp(num(parts[2], 1), 0, 1);
  const q = li < 0.5 ? li * (1 + sat) : li + sat - li * sat;
  const p = 2 * li - q;
  const chan = (t: number) => {
    const u = fract(t);
    if (u < 1 / 6) return p + (q - p) * 6 * u;
    if (u < 1 / 2) return q;
    if (u < 2 / 3) return p + (q - p) * (2 / 3 - u) * 6;
    return p;
  };
  return [chan(hh + 1 / 3), chan(hh), chan(hh - 1 / 3), alpha];
}

export interface LatticeCell {
  x: number;
  y: number;
}

/**
 * Selects the 3 nearest lattice cell centres around (x, y) excluding rank 0
 * (the cell containing the cursor) so the triangle rig frames the pointer.
 */
export function snapLatticeCells(
  x: number,
  y: number,
  cw: number,
  ch: number,
  handles = 3,
): LatticeCell[] {
  const cx = Math.floor(x / cw);
  const cy = Math.floor(y / ch);
  const found: { x: number; y: number; d: number }[] = [];
  for (let i = -1; i <= 1; i += 1) {
    for (let j = -1; j <= 1; j += 1) {
      const px = (cx + i + 0.5) * cw;
      const py = (cy + j + 0.5) * ch;
      found.push({ x: px, y: py, d: Math.hypot(px - x, py - y) });
    }
  }
  found.sort((a, b) => a.d - b.d);
  return found.slice(1, 1 + handles).map(({ x: fx, y: fy }) => ({ x: fx, y: fy }));
}

export interface PreloaderSchedule {
  greetingEvents: { word: string; showAtMs: number; hideAtMs: number }[];
  liftCurtainAtMs: number;
  completeAtMs: number;
}

/**
 * Computes deterministic timestamps for the 5-column pink preloader and
 * multilingual greeting crossfade sequence.
 */
export function getPreloaderSchedule(
  greetings: readonly string[] = GREETINGS,
  stepIntervalMs = 240,
): PreloaderSchedule {
  const greetingEvents = greetings.map((word, idx) => {
    const showAtMs = idx * stepIntervalMs;
    const isLast = idx === greetings.length - 1;
    const hideAtMs = isLast
      ? greetings.length * stepIntervalMs + 170
      : showAtMs + stepIntervalMs - 75;
    return { word, showAtMs, hideAtMs };
  });
  const liftCurtainAtMs = greetings.length * stepIntervalMs + 260;
  const completeAtMs = liftCurtainAtMs + 1250;
  return { greetingEvents, liftCurtainAtMs, completeAtMs };
}

export interface DiePipSpec {
  faceValue: number;
  normal: [number, number, number];
  tangent: [number, number, number];
  bitangent: [number, number, number];
  coords: [number, number][];
}

/**
 * Standard Western casino die layout where opposite faces sum to 7:
 * 6 (+Z) opposite 1 (-Z), 5 (+Y) opposite 2 (-Y), 3 (+X) opposite 4 (-X).
 */
export function getDieFaceSpecs(): DiePipSpec[] {
  const s = 0.44;
  return [
    {
      faceValue: 6,
      normal: [0, 0, 1],
      tangent: [1, 0, 0],
      bitangent: [0, 1, 0],
      coords: [
        [-s, s],
        [s, s],
        [-s, 0],
        [s, 0],
        [-s, -s],
        [s, -s],
      ],
    },
    {
      faceValue: 1,
      normal: [0, 0, -1],
      tangent: [-1, 0, 0],
      bitangent: [0, 1, 0],
      coords: [[0, 0]],
    },
    {
      faceValue: 5,
      normal: [0, 1, 0],
      tangent: [1, 0, 0],
      bitangent: [0, 0, -1],
      coords: [
        [-s, s],
        [s, s],
        [0, 0],
        [-s, -s],
        [s, -s],
      ],
    },
    {
      faceValue: 2,
      normal: [0, -1, 0],
      tangent: [1, 0, 0],
      bitangent: [0, 0, 1],
      coords: [
        [-s, s],
        [s, -s],
      ],
    },
    {
      faceValue: 3,
      normal: [1, 0, 0],
      tangent: [0, 0, -1],
      bitangent: [0, 1, 0],
      coords: [
        [-s, s],
        [0, 0],
        [s, -s],
      ],
    },
    {
      faceValue: 4,
      normal: [-1, 0, 0],
      tangent: [0, 0, 1],
      bitangent: [0, 1, 0],
      coords: [
        [-s, s],
        [s, s],
        [-s, -s],
        [s, -s],
      ],
    },
  ];
}

/**
 * Formats the live TRK_03 optical tracker confidence readout (0.980 - 0.999).
 */
export function computeTrackerConfidence(rotX: number, rotY: number): string {
  const signal =
    0.993 + Math.sin(rotX * 1.7 + rotY * 2.3) * 0.004 + Math.cos(rotY * 3.1) * 0.002;
  return clamp(signal, 0.98, 0.999).toFixed(3);
}

export interface DieScrollTransform {
  progress: number;
  offsetX: number;
  offsetY: number;
  rollRotZ: number;
  rollRotY: number;
  hudOpacity: number;
}

/**
 * Computes the 3D world-space roll-out-to-left transform for the chrome die
 * as the page scrolls downward from 0 to ~72% of viewport height.
 */
export function computeDieScrollTransform(
  scrollY: number,
  viewportHeight: number,
  exitDistanceX = 5.4,
): DieScrollTransform {
  const span = Math.max(220, viewportHeight * 0.56);
  const progress = clamp(scrollY / span, 0, 1);
  // Ease-in-out cubic curve for weighty physical acceleration off-screen
  const eased =
    progress < 0.5
      ? 2 * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 2) / 2;

  const offsetX = eased === 0 ? 0 : -eased * exitDistanceX;
  // Subtle rolling-corner hop while spinning counter-clockwise (+Z) to the left
  const hop = Math.abs(Math.sin(eased * Math.PI * 3.5)) * 0.14 * (1 - eased * 0.4);
  const offsetY = hop - eased * 0.25;
  const rollRotZ = eased * Math.PI * 2.35;
  const rollRotY = eased === 0 ? 0 : -eased * Math.PI * 0.85;
  const hudOpacity = clamp(1 - progress * 4.5, 0, 1);

  return {
    progress,
    offsetX,
    offsetY,
    rollRotZ,
    rollRotY,
    hudOpacity,
  };
}

export interface SketchWork {
  id: string;
  src: string;
  title: string;
  medium: string;
}

export const SKETCH_WORKS: readonly SketchWork[] = [
  {
    id: 'sketch-01',
    src: '/assets/aistudio/image_30ac976f.png',
    title: 'Portrait Study I',
    medium: 'Graphite on paper',
  },
  {
    id: 'sketch-02',
    src: '/assets/aistudio/image_0ea6d07a.png',
    title: 'Margin Study',
    medium: 'Blue ballpoint on ruled notebook',
  },
  {
    id: 'sketch-03',
    src: '/assets/aistudio/image_13dc6f75.png',
    title: 'Mercedes F1 & Stipple',
    medium: 'Fineliner & marker',
  },
  {
    id: 'sketch-04',
    src: '/assets/aistudio/image_2ac0db03.png',
    title: 'Portrait Study II',
    medium: 'Charcoal & pencil hatching',
  },
  {
    id: 'sketch-05',
    src: '/assets/aistudio/image_9f4f7837.png',
    title: 'Midnight Lyrics',
    medium: 'Pencil & hand lettering',
  },
] as const;

export type PspDirection = 'up' | 'down' | 'left' | 'right';

/**
 * Cycles the active sketch index based on PSP D-pad direction input.
 * Left / Up step backward; Right / Down step forward with wrap-around.
 */
export function stepSketchIndex(
  currentIndex: number,
  direction: PspDirection,
  total: number = SKETCH_WORKS.length,
): number {
  if (total <= 0) return 0;
  const delta = direction === 'left' || direction === 'up' ? -1 : 1;
  return ((currentIndex + delta) % total + total) % total;
}

export interface PspChoreographyState {
  phase: 'pre' | 'enter' | 'center' | 'exit' | 'post';
  /** Normalized X factor: +1 = offscreen right, 0 = centered, -1 = offscreen left */
  pspNormX: number;
  /** Normalized X factor for About Me block: -1 = offscreen left, 0 = settled, +1 = offscreen right */
  aboutMeNormX: number;
  aboutMeOpacity: number;
  backdropOpacity: number;
  isInteractive: boolean;
  isActiveInViewport: boolean;
}

/**
 * Computes scroll-driven entrance (PSP from right, About Me from left), centered interactive
 * hold, and exit (PSP to left, About Me to right) for the sticky PSP showcase section.
 */
export function computePspScrollChoreography(
  sectionTopPx: number,
  sectionHeightPx: number,
  viewportHeightPx: number,
): PspChoreographyState {
  const vh = Math.max(1, viewportHeightPx);
  const stickyTravel = Math.max(vh * 0.6, sectionHeightPx - vh);

  const isActiveInViewport =
    sectionTopPx < vh * 1.15 && sectionTopPx + sectionHeightPx > -vh * 0.15;

  if (sectionTopPx >= vh * 0.92) {
    return {
      phase: 'pre',
      pspNormX: 1,
      aboutMeNormX: -1,
      aboutMeOpacity: 0,
      backdropOpacity: 0,
      isInteractive: false,
      isActiveInViewport,
    };
  }

  if (sectionTopPx > 0) {
    const t = clamp(1 - sectionTopPx / (vh * 0.92), 0, 1);
    const easedOut = 1 - Math.pow(1 - t, 3);
    const norm = 1 - easedOut;
    return {
      phase: 'enter',
      pspNormX: norm === 0 ? 0 : norm,
      aboutMeNormX: norm === 0 ? 0 : -norm,
      aboutMeOpacity: easedOut,
      backdropOpacity: easedOut,
      isInteractive: t >= 0.72,
      isActiveInViewport,
    };
  }

  const stickyProgress = clamp(-sectionTopPx / stickyTravel, 0, 1);

  // Dwell in the centered interactive state for the first 52% of sticky scroll
  if (stickyProgress <= 0.52) {
    return {
      phase: 'center',
      pspNormX: 0,
      aboutMeNormX: 0,
      aboutMeOpacity: 1,
      backdropOpacity: 1,
      isInteractive: true,
      isActiveInViewport,
    };
  }

  const exitT = clamp((stickyProgress - 0.52) / 0.48, 0, 1);
  const easedInOut =
    exitT < 0.5
      ? 2 * exitT * exitT
      : 1 - Math.pow(-2 * exitT + 2, 2) / 2;

  if (exitT >= 0.999) {
    return {
      phase: 'post',
      pspNormX: -1,
      aboutMeNormX: 1,
      aboutMeOpacity: 0,
      backdropOpacity: 0,
      isInteractive: false,
      isActiveInViewport,
    };
  }

  return {
    phase: 'exit',
    pspNormX: easedInOut === 0 ? 0 : -easedInOut,
    aboutMeNormX: easedInOut,
    aboutMeOpacity: clamp(1 - easedInOut * 1.15, 0, 1),
    backdropOpacity: clamp(1 - easedInOut * 1.05, 0, 1),
    isInteractive: exitT < 0.25,
    isActiveInViewport,
  };
}

export type LaptopDiveMode = 'hero' | 'case' | 'fullscreen';

export interface LaptopDivePose {
  x: number;
  y: number;
  s: number;
  isMobile: boolean;
}

export interface MobileCaseMetrics {
  ticketHeight?: number;
  descHeight?: number;
}

/**
 * Computes the 1440x810 `.frame` transform (`translate(x, y) scale(s)`) for:
 * - 'hero': Top-anchored full-cover studio hero (or bottom-anchored man on <=820px)
 * - 'case': Centered silver laptop between top nav and bottom
 * - 'fullscreen': Camera zoomed directly into the laptop `.screen` rect
 *   (left: 272.8, top: 102.7, width: 894.4, height: 604.7) so the screen
 *   fills 100% of the viewport before revealing the live Black & White AFNAN page.
 */
export function computeLaptopDivePose(
  mode: LaptopDiveMode,
  W: number,
  H: number,
  mobileMetrics: MobileCaseMetrics = {},
): LaptopDivePose {
  const isMobile = W <= 820;

  if (mode === 'fullscreen') {
    const s = Math.max(W / 894.4, H / 604.7) * 1.02;
    const x = W / 2 - 720 * s;
    const y = H / 2 - 405.05 * s;
    return { x, y, s, isMobile };
  }

  if (!isMobile) {
    const cover = Math.max(W / 1440, H / 810);
    const u = Math.min(W / 1440, H / 900);
    if (mode === 'hero') {
      const s = cover;
      const x = (W - 1440 * s) / 2;
      const y = 0;
      return { x, y, s, isMobile };
    }
    // mode === 'case'
    const top = 66 * u;
    const fit = (H - top - 28 * u) / (762 - 79);
    let s: number;
    let y: number;
    if (fit >= cover) {
      s = cover;
      y = Math.min(0, Math.max(H - 810 * s, top - 79 * s));
    } else {
      s = fit;
      y = top - 79 * fit;
    }
    const x = (W - 1440 * s) / 2;
    return { x, y, s, isMobile };
  }

  // Phone / tablet (<= 820px)
  if (mode === 'hero') {
    const s = Math.min(W / 650, (0.62 * H) / 810);
    const x = W / 2 - 805 * s;
    const y = H - 790 * s;
    return { x, y, s, isMobile };
  }

  // Mobile case
  const ticketHeight = mobileMetrics.ticketHeight ?? 140;
  const descHeight = mobileMetrics.descHeight ?? 68;
  const navH = 0.022 * H + 42 + 22;
  const uiBottom = 62 + ticketHeight + 18 + Math.max(60, descHeight) + 14;
  const s = Math.min((W - 28) / 905, Math.max(0.2, (H - navH - uiBottom) / (762 - 95)));
  const x = W / 2 - 720 * s;
  const y = H - navH - 762 * s;
  return { x, y, s, isMobile };
}

export interface HeroInnerFit {
  wmLeft: number;
  wmWidth: number;
  badgeLeft: number;
  badgeTop: number;
  scriptLeft: number;
}

/**
 * Keeps the desktop hero wordmark, lanyard badge, and handwritten script
 * inside the visible portion of the 1440x810 frame across aspect ratios.
 */
export function computeHeroInnerFit(pose: LaptopDivePose, W: number, H: number): HeroInnerFit {
  const { x, y, s } = pose;
  const vl = Math.max(0, -x / s);
  const vr = Math.min(1440, (W - x) / s);
  const pad = 18 / s;

  const wmLeft = vl + 0.6 * pad;
  const wmWidth = vr - vl - 1.2 * pad;
  const badgeLeft = Math.min(986, vr - pad - 417);
  const vb = Math.min(810, (H - y) / s);
  const badgeTop = Math.min(-165, vb - 56 / s - 935);
  const scriptLeft = vl + pad + 70;

  return {
    wmLeft,
    wmWidth,
    badgeLeft,
    badgeTop,
    scriptLeft,
  };
}

/**
 * Computes the sinusoidal variable playbackRate curve for the 5.04s Kling transition clip
 * so it starts smoothly, peaks near 4.2x mid-move, and eases into the laptop landing in ~1.72s.
 */
export function computeTransitionPlaybackRate(
  currentTime: number,
  duration: number,
): { progress: number; playbackRate: number; isFinished: boolean } {
  const p = duration > 0 ? clamp(currentTime / duration, 0, 1) : 0;
  const playbackRate = Math.max(1.2, 1.8 + 2.4 * Math.sin(Math.PI * Math.min(p * 1.08, 1)));
  return {
    progress: p,
    playbackRate,
    isFinished: p >= 0.995,
  };
}

export interface ContactsChoreographyState {
  /** 0 when far above Section 4, ramps to 1 as user arrives so particles assemble into the portrait */
  particleAssembly: number;
  /** Shader uDepth: starts dispersed (42) and settles into crisp depth (2.2) */
  particleDepth: number;
  /** Shader uRandom: starts scattered (26) and settles into tight cohesion (1.0) */
  particleRandom: number;
  /** Shader uSize: starts small specks (0.45) and blooms to full particle dot size (1.28) */
  particleSize: number;
  /** 0 -> 1 progress through the sticky runway of Section 4 */
  endProgress: number;
  /** True once user reaches near the bottom of Section 4, triggering the top-center lanyard drop */
  lanyardRevealed: boolean;
  /** Vertical translateY percentage for the swinging lanyard container (-108 = hidden above, 0 = dropped in) */
  lanyardDropY: number;
  /** Opacity of the bottom contacts GlassDock bar */
  dockOpacity: number;
}

/**
 * Pure scroll choreography for Section 4 (My Contacts):
 * 1. As the user approaches Section 4, scattered background particles combine into the monochrome portrait.
 * 2. As the user reaches the end of the section, the swinging lanyard ID card drops down from top center.
 * 3. The monochrome GlassDock contacts bar settles cleanly at the bottom.
 */
export function computeContactsChoreography(
  sectionTopPx: number,
  sectionHeightPx: number,
  viewportHeightPx: number,
): ContactsChoreographyState {
  const vh = Math.max(1, viewportHeightPx);
  const stickyTravel = Math.max(vh * 0.5, sectionHeightPx - vh);

  // Approach phase: starts assembling as soon as section top enters within 1.15 * vh,
  // completes crisp portrait formation when section top reaches 0.08 * vh
  const rawApproach = clamp((vh * 1.15 - sectionTopPx) / (vh * 1.07), 0, 1);
  const particleAssembly = 1 - Math.pow(1 - rawApproach, 3);

  const particleDepth = 42 - (42 - 2.2) * particleAssembly;
  const particleRandom = 26 - (26 - 1.0) * particleAssembly;
  const particleSize = 0.45 + (1.28 - 0.45) * particleAssembly;

  // Sticky runway phase: 0 at section top pinned to viewport top, 1 at very bottom of page
  const endProgress = clamp(-sectionTopPx / stickyTravel, 0, 1);

  // Lanyard pops down from top-center once user reaches the end band (>= 0.40)
  const lanyardRevealed = endProgress >= 0.4;
  const dropT = clamp((endProgress - 0.34) / 0.32, 0, 1);
  const easedDrop = 1 - Math.pow(1 - dropT, 3);
  const lanyardDropY = easedDrop >= 1 ? 0 : -108 * (1 - easedDrop);

  // Contacts dock fades in smoothly as section pins into view
  const dockOpacity = rawApproach >= 1 ? 1 : clamp((rawApproach - 0.55) / 0.45, 0, 1);

  return {
    particleAssembly,
    particleDepth,
    particleRandom,
    particleSize,
    endProgress,
    lanyardRevealed,
    lanyardDropY,
    dockOpacity,
  };
}

export interface CreativeStarRollState {
  /** 0 while docked in top-left corner, ramps smoothly to 1 as the bottom finale fills the viewport */
  rollProgress: number;
  /** Opacity for the centered "back to skills" CTA below the rolled-in star */
  buttonOpacity: number;
  /** Subtle upward settle offset (px) for the CTA button */
  buttonOffsetY: number;
}

/**
 * Pure scroll choreography for the Creative & Art finale:
 * As the bottom `#creative-star-finale` section scrolls into view (`finaleTopPx` moving from
 * `viewportHeightPx` down to `0`), the docked top-left corner star rolls smoothly out into
 * the horizontal center above the "back to skills" action button.
 */
export function computeCreativeStarRoll(
  finaleTopPx: number,
  viewportHeightPx: number,
): CreativeStarRollState {
  const vh = Math.max(1, viewportHeightPx);
  const raw = clamp((vh - finaleTopPx) / (vh * 0.9), 0, 1);

  const rollProgress =
    raw <= 0
      ? 0
      : raw >= 1
        ? 1
        : raw < 0.5
          ? 2 * raw * raw
          : 1 - Math.pow(-2 * raw + 2, 2) / 2;

  const buttonOpacity =
    raw <= 0.42 ? 0 : raw >= 0.9 ? 1 : clamp((raw - 0.42) / 0.48, 0, 1);
  const buttonOffsetY = buttonOpacity >= 1 ? 0 : Number(((1 - buttonOpacity) * 22).toFixed(2));

  return {
    rollProgress,
    buttonOpacity,
    buttonOffsetY,
  };
}

export const LIQUID_REVEAL_PARAMS = {
  trailSamples: 72,       // 44 on tablet
  trailRadius: 0.46,      // brush size at full speed
  trailIdleScale: 0.28,   // brush size multiplier when slow
  trailTaper: 1.9,        // base tail taper exponent
  trailTaperIdle: 1.6,    // short blob-like tail when slow
  trailTaperFast: 1.25,   // long streak when moving fast
  trailLength: 0.64,      // active fraction of trail history
  revealThreshold: 0.08,  // cutoff where color becomes solid
  revealEdge: 0.005,      // tight liquid edge width
  revealWarp: 1.29,       // organic edge wobble strength
  revealWarpScale: 2.9,   // noise frequency
  revealSpeed: 1.25,      // noise scroll speed
  pointerLerp: 0.17,      // cursor smoothing
  pacePeak: 0.029,        // NDC/frame speed counted as 100% fast
  paceAttack: 0.09,       // how fast the trail swells
  paceRelease: 0.205,     // how smoothly the trail drains
  paceThreshold: 0.06,    // pace below which nothing is revealed
  paceRamp: 0.15,         // ramp range above threshold
} as const;

export interface LiquidRevealParams {
  trailSamples: number;
  trailRadius: number;
  trailIdleScale: number;
  trailTaper: number;
  trailTaperIdle: number;
  trailTaperFast: number;
  trailLength: number;
  revealThreshold: number;
  revealEdge: number;
  revealWarp: number;
  revealWarpScale: number;
  revealSpeed: number;
  pointerLerp: number;
  pacePeak: number;
  paceAttack: number;
  paceRelease: number;
  paceThreshold: number;
  paceRamp: number;
}

export interface LiquidTrailState {
  hasMoved: boolean;
  rawX: number;
  rawY: number;
  smoothedX: number;
  smoothedY: number;
  lastSmoothedX: number;
  lastSmoothedY: number;
  pace: number;
  trailSamples: number;
  /** Interleaved [x0, y0, x1, y1, ...] newest first (index 0 is newest) */
  trail: Float32Array;
}

export interface LiquidTrailUniforms {
  pace: number;
  radius: number;
  taper: number;
  activeSpan: number;
  gate: number;
  trailMin: [number, number];
  trailMax: [number, number];
}

/**
 * Converts viewport client coordinates into normalized device coordinates [-1..1],
 * with +Y pointing up.
 */
export function clientToNdc(
  clientX: number,
  clientY: number,
  viewportWidth: number,
  viewportHeight: number,
): [number, number] {
  const w = Math.max(1, viewportWidth);
  const h = Math.max(1, viewportHeight);
  const ndcX = (clientX / w) * 2 - 1;
  const ndcY = 1 - (clientY / h) * 2;
  return [ndcX === 0 ? 0 : ndcX, ndcY === 0 ? 0 : ndcY];
}

/**
 * Creates a fresh cursor trail tracking state.
 * Until the first pointermove is received, hasMoved is false and pace stays 0.
 */
export function createLiquidTrailState(samples: number = LIQUID_REVEAL_PARAMS.trailSamples): LiquidTrailState {
  const count = Math.max(2, Math.floor(samples));
  const trail = new Float32Array(count * 2);
  trail.fill(10); // offscreen initially
  return {
    hasMoved: false,
    rawX: 0,
    rawY: 0,
    smoothedX: 0,
    smoothedY: 0,
    lastSmoothedX: 0,
    lastSmoothedY: 0,
    pace: 0,
    trailSamples: count,
    trail,
  };
}

/**
 * Records a pointermove event in NDC coordinates.
 * On the very first event, snaps smoothed, lastSmoothed, and all trail history
 * samples to that position so the trail never streaks in from the center on load.
 */
export function recordLiquidPointerMove(
  state: LiquidTrailState,
  ndcX: number,
  ndcY: number,
): void {
  state.rawX = ndcX;
  state.rawY = ndcY;
  if (!state.hasMoved) {
    state.hasMoved = true;
    state.smoothedX = ndcX;
    state.smoothedY = ndcY;
    state.lastSmoothedX = ndcX;
    state.lastSmoothedY = ndcY;
    state.pace = 0;
    for (let i = 0; i < state.trailSamples; i++) {
      state.trail[i * 2] = ndcX;
      state.trail[i * 2 + 1] = ndcY;
    }
  }
}

/**
 * Advances the cursor trail by one animation frame and returns the shader uniforms
 * (including the aspect-corrected NDC bounding box early-out uTrailMin / uTrailMax).
 */
export function stepLiquidTrailFrame(
  state: LiquidTrailState,
  aspect: number,
  params: LiquidRevealParams = LIQUID_REVEAL_PARAMS,
): LiquidTrailUniforms {
  if (!state.hasMoved) {
    return {
      pace: 0,
      radius: params.trailRadius * params.trailIdleScale,
      taper: params.trailTaper * params.trailTaperIdle,
      activeSpan: 1,
      gate: 0,
      trailMin: [10, 10],
      trailMax: [-10, -10],
    };
  }

  state.lastSmoothedX = state.smoothedX;
  state.lastSmoothedY = state.smoothedY;

  state.smoothedX += (state.rawX - state.smoothedX) * params.pointerLerp;
  state.smoothedY += (state.rawY - state.smoothedY) * params.pointerLerp;

  const dx = state.smoothedX - state.lastSmoothedX;
  const dy = state.smoothedY - state.lastSmoothedY;
  const dist = Math.hypot(dx, dy);
  const instSpeed = clamp(dist / Math.max(1e-5, params.pacePeak), 0, 1);

  const easeRate = instSpeed > state.pace ? params.paceAttack : params.paceRelease;
  state.pace += (instSpeed - state.pace) * easeRate;
  if (state.pace < 1e-4) state.pace = 0;

  // Shift ring buffer in-place so index 0 is newest
  for (let i = state.trailSamples - 1; i > 0; i--) {
    state.trail[i * 2] = state.trail[(i - 1) * 2];
    state.trail[i * 2 + 1] = state.trail[(i - 1) * 2 + 1];
  }
  state.trail[0] = state.smoothedX;
  state.trail[1] = state.smoothedY;

  const p = clamp(state.pace, 0, 1);
  const gateT = clamp((p - params.paceThreshold) / Math.max(1e-5, params.paceRamp), 0, 1);
  const gate = gateT * gateT * (3 - 2 * gateT);

  const radiusScale = params.trailIdleScale + (1 - params.trailIdleScale) * p;
  const radius = params.trailRadius * radiusScale;

  const taperMult = params.trailTaperIdle + (params.trailTaperFast - params.trailTaperIdle) * p;
  const taper = params.trailTaper * taperMult;

  const activeSpan = Math.max(params.trailLength * (state.trailSamples - 1), 1);
  const activeCount = Math.min(state.trailSamples, Math.ceil(activeSpan) + 1);

  // Compute aspect-corrected NDC bounding box inflated by radius + warp * 0.22 + 0.05
  const pad = radius + params.revealWarp * 0.22 + 0.05;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < activeCount; i++) {
    const tx = state.trail[i * 2] * aspect;
    const ty = state.trail[i * 2 + 1];
    if (tx < minX) minX = tx;
    if (tx > maxX) maxX = tx;
    if (ty < minY) minY = ty;
    if (ty > maxY) maxY = ty;
  }

  return {
    pace: p,
    radius,
    taper,
    activeSpan,
    gate,
    trailMin: [minX - pad, minY - pad],
    trailMax: [maxX + pad, maxY + pad],
  };
}




