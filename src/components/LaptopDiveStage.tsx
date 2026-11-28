import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeHeroInnerFit,
  computeLaptopDivePose,
  type LaptopDiveMode,
} from '../utils/portfolioLogic';
import LiquidRevealCutout from './LiquidRevealCutout';

const CF = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';
const HX = (u: string, w = 2048) =>
  `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(u)}&w=${w}&q=85`;

const RAW_ASSETS = {
  plate: '/src/assets/images/afnan_bw_hero_plate_1795879447007.jpg',
  casePlate: CF + 'hf_20261111_001031_4a7c3fd9-2168-4219-9736-096a17bbb0e2.png',
  cut: '/assets/aistudio/afnan_color_cutout.png',
  idPortrait: '/assets/aistudio/Gemini_Generated_Image_1oakbd1oakbd1oak_3476ae26.jpg',
  badge: CF + 'hf_20261111_001143_65c037e6-0768-4b12-9f17-17be132ce16b.png',
  trans: CF + 'hf_20261111_001144_2b054228-95af-41d5-922d-b02979fe485b.mp4',
};

const ASSETS = {
  plate: RAW_ASSETS.plate,
  casePlate: HX(RAW_ASSETS.casePlate, 2048),
  cut: RAW_ASSETS.cut,
  idPortrait: RAW_ASSETS.idPortrait,
  badge: HX(RAW_ASSETS.badge, 1200),
  trans: RAW_ASSETS.trans,
  afnanLandingScreen: '/assets/aistudio/image_14148e9e.png',
};

export interface LaptopDiveStageProps {
  /** True once the 5-column PinkPreloader starts lifting */
  preloaderReady: boolean;
  /** Current stage mode controlled or synced with App */
  mode: LaptopDiveMode;
  onModeChange: (nextMode: LaptopDiveMode) => void;
}

export default function LaptopDiveStage({
  preloaderReady,
  mode,
  onModeChange,
}: LaptopDiveStageProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);

  const plateRef = useRef<HTMLImageElement>(null);
  const cutRef = useRef<HTMLElement>(null);
  const casePlateRef = useRef<HTMLImageElement>(null);
  const transRef = useRef<HTMLVideoElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const flashRef = useRef<HTMLDivElement>(null);
  const screenPreviewRef = useRef<HTMLDivElement>(null);

  const wmRef = useRef<SVGSVGElement>(null);
  const scriptRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const mWmRef = useRef<SVGSVGElement>(null);
  const mScriptRef = useRef<HTMLDivElement>(null);
  const mBadgeWrapRef = useRef<HTMLDivElement>(null);
  const mBadgeInnerRef = useRef<HTMLDivElement>(null);

  const tag1Ref = useRef<HTMLButtonElement>(null);
  const tag2Ref = useRef<HTMLButtonElement>(null);
  const tag3Ref = useRef<HTMLAnchorElement>(null);
  const tag4Ref = useRef<HTMLAnchorElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  const ticketRef = useRef<HTMLDivElement>(null);
  const descRef = useRef<HTMLDivElement>(null);
  const descKRef = useRef<HTMLDivElement>(null);
  const descPRef = useRef<HTMLParagraphElement>(null);
  const descNumRef = useRef<HTMLDivElement>(null);

  const [isBusy, setIsBusy] = useState(false);
  const [overlayHidden, setOverlayHidden] = useState(false);
  const [activeSheet, setActiveSheet] = useState<'contacts' | 'discuss' | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [projectNote, setProjectNote] = useState('');
  const [projectSent, setProjectSent] = useState(false);

  const busyRef = useRef(false);
  const modeRef = useRef<LaptopDiveMode>(mode);
  const swayAnimRef = useRef<Animation | null>(null);
  const entranceDoneRef = useRef(false);
  const wheelLockUntilRef = useRef(0);

  modeRef.current = mode;

  const setBusyState = useCallback((val: boolean) => {
    busyRef.current = val;
    setIsBusy(val);
  }, []);

  const isReducedMotion = useCallback(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }, []);

  /**
   * Positions the 1440x810 `.ld-frame` according to §7 (`pose(mode)` & `fitHero(p)`)
   * plus the `'fullscreen'` zoom into the laptop screen rectangle.
   */
  const place = useCallback((targetMode: LaptopDiveMode) => {
    const frame = frameRef.current;
    const stage = stageRef.current;
    if (!frame || !stage) return;

    const W = window.innerWidth;
    const H = window.innerHeight;
    const ticketH = ticketRef.current?.offsetHeight || 140;
    const descH = descRef.current?.offsetHeight || 68;

    const p = computeLaptopDivePose(targetMode, W, H, {
      ticketHeight: ticketH,
      descHeight: descH,
    });

    frame.style.transform = `translate(${p.x.toFixed(2)}px, ${p.y.toFixed(2)}px) scale(${p.s.toFixed(5)})`;

    frame.classList.toggle('d-fade', !p.isMobile);
    frame.classList.toggle('m-fade', p.isMobile);

    const isCaseOrFull = targetMode === 'case' || targetMode === 'fullscreen';
    frame.classList.toggle('m-case', isCaseOrFull);
    stage.classList.toggle('m-case', isCaseOrFull);

    if (!p.isMobile && targetMode === 'hero') {
      const fit = computeHeroInnerFit(p, W, H);
      if (wmRef.current) {
        wmRef.current.style.left = `${fit.wmLeft.toFixed(2)}px`;
        wmRef.current.style.width = `${fit.wmWidth.toFixed(2)}px`;
      }
      if (badgeRef.current) {
        badgeRef.current.style.left = `${fit.badgeLeft.toFixed(2)}px`;
        badgeRef.current.style.top = `${fit.badgeTop.toFixed(2)}px`;
      }
      if (scriptRef.current) {
        scriptRef.current.style.left = `${fit.scriptLeft.toFixed(2)}px`;
      }
    }

    if (p.isMobile) {
      const mBadgeW = mBadgeWrapRef.current?.offsetWidth || W * 0.27;
      document.documentElement.style.setProperty('--mbs', (mBadgeW / 582).toFixed(4));
      document.documentElement.style.setProperty('--th', `${ticketH}px`);
    }
  }, []);

  const startBadgeSway = useCallback(() => {
    if (isReducedMotion()) return;
    swayAnimRef.current?.cancel();
    const target = window.innerWidth <= 820 ? mBadgeInnerRef.current : badgeRef.current;
    if (!target) return;
    swayAnimRef.current = target.animate(
      [{ transform: 'rotate(-1.1deg)' }, { transform: 'rotate(1.1deg)' }],
      {
        duration: 3200,
        iterations: Infinity,
        direction: 'alternate',
        easing: 'ease-in-out',
      },
    );
  }, [isReducedMotion]);

  const handleBadgeHover = useCallback(() => {
    if (modeRef.current !== 'hero' || isReducedMotion()) return;
    const target = window.innerWidth <= 820 ? mBadgeInnerRef.current : badgeRef.current;
    if (!target) return;
    target.animate(
      [
        { transform: 'rotate(0deg)' },
        { transform: 'rotate(-6deg)' },
        { transform: 'rotate(4deg)' },
        { transform: 'rotate(-2deg)' },
        { transform: 'rotate(0deg)' },
      ],
      {
        duration: 1400,
        easing: 'ease-out',
        composite: 'add',
      },
    );
  }, [isReducedMotion]);

  // Layout fitting on mount & window resize
  useEffect(() => {
    place(modeRef.current);
    const onResize = () => {
      frameRef.current?.classList.remove('glide');
      place(modeRef.current);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [place]);

  // §8 Entrance Web Animations once PinkPreloader lifts
  useEffect(() => {
    if (!preloaderReady || entranceDoneRef.current) return;
    entranceDoneRef.current = true;

    place(modeRef.current);

    const rm = isReducedMotion();
    const tags = [tag1Ref.current, tag2Ref.current, tag3Ref.current, tag4Ref.current].filter(
      Boolean,
    ) as HTMLElement[];

    if (rm) {
      tags.forEach((t) => {
        t.style.opacity = '1';
      });
      if (hintRef.current) hintRef.current.style.opacity = '0.85';
      return;
    }

    const defaultEase = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

    tags.forEach((tag, i) => {
      tag.animate(
        [
          { opacity: 0, transform: 'translateY(-40px) rotate(-4deg)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 700,
          delay: 120 + i * 80,
          easing: 'cubic-bezier(0.3, 1.5, 0.5, 1)',
          fill: 'both',
        },
      );
    });

    const wmTargets = [wmRef.current, mWmRef.current].filter(Boolean) as Element[];
    wmTargets.forEach((wm) => {
      wm.animate(
        [
          { opacity: 0, transform: 'translateY(60px)', clipPath: 'inset(100% 0 0 0)' },
          { opacity: 1, transform: 'translateY(0px)', clipPath: 'inset(0% 0 0 0)' },
        ],
        {
          duration: 1100,
          delay: 260,
          easing: defaultEase,
          fill: 'both',
        },
      );
    });

    const scriptTargets = [scriptRef.current, mScriptRef.current].filter(Boolean) as HTMLElement[];
    scriptTargets.forEach((sc) => {
      const rot = sc === mScriptRef.current ? 'rotate(-7deg)' : 'rotate(-8deg)';
      sc.animate(
        [
          { opacity: 0, transform: rot, clipPath: 'inset(0 100% 0 0)' },
          { opacity: 1, transform: rot, clipPath: 'inset(0 0% 0 0)' },
        ],
        {
          duration: 900,
          delay: 1050,
          easing: 'cubic-bezier(0.5, 0, 0.3, 1)',
          fill: 'both',
        },
      );
    });

    const badgeTargets = [badgeRef.current, mBadgeInnerRef.current].filter(
      Boolean,
    ) as HTMLElement[];
    badgeTargets.forEach((b) => {
      const anim = b.animate(
        [
          { opacity: 0, transform: 'translateY(-120%) rotate(8deg)', offset: 0 },
          { opacity: 1, transform: 'translateY(0%) rotate(-3deg)', offset: 0.6 },
          { opacity: 1, transform: 'translateY(0%) rotate(1.6deg)', offset: 0.8 },
          { opacity: 1, transform: 'translateY(0%) rotate(0deg)', offset: 1 },
        ],
        {
          duration: 1500,
          delay: 700,
          easing: defaultEase,
          fill: 'both',
        },
      );
      anim.onfinish = () => {
        if (modeRef.current === 'hero') {
          startBadgeSway();
        }
      };
    });

    if (hintRef.current) {
      hintRef.current.animate([{ opacity: 0 }, { opacity: 0.85 }], {
        duration: 600,
        delay: 1800,
        easing: defaultEase,
        fill: 'both',
      });
    }
  }, [preloaderReady, place, isReducedMotion, startBadgeSway]);

  const animateCaseIn = useCallback(
    (first: boolean) => {
      const rm = isReducedMotion();
      const mult = rm ? 0 : 1;
      const defaultEase = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

      if (ticketRef.current) {
        ticketRef.current.getAnimations().forEach((a) => a.cancel());
        ticketRef.current.style.opacity = '1';
        const isMob = window.innerWidth <= 820;
        const baseX = isMob ? 'translateX(-50%) ' : '';
        ticketRef.current.animate(
          [
            { opacity: 0, transform: `${baseX}translateY(-48px) rotate(-5deg)`, offset: 0 },
            { opacity: 1, transform: `${baseX}translateY(4px) rotate(1deg)`, offset: 0.7 },
            { opacity: 1, transform: `${baseX}translateY(0px) rotate(0deg)`, offset: 1 },
          ],
          {
            duration: 550 * mult,
            delay: (first ? 40 : 0) * mult,
            easing: defaultEase,
            fill: 'both',
          },
        );
      }

      const descKids = [descKRef.current, descPRef.current, descNumRef.current].filter(
        Boolean,
      ) as HTMLElement[];
      descKids.forEach((el, k) => {
        el.getAnimations().forEach((a) => a.cancel());
        el.style.opacity = '1';
        el.animate(
          [
            { opacity: 0, transform: 'translateY(12px)' },
            { opacity: 1, transform: 'translateY(0px)' },
          ],
          {
            duration: 450 * mult,
            delay: ((first ? 80 : 40) + k * 50) * mult,
            easing: defaultEase,
            fill: 'both',
          },
        );
      });
    },
    [isReducedMotion],
  );

  const animateCaseOut = useCallback(() => {
    const rm = isReducedMotion();
    const mult = rm ? 0 : 1;

    if (ticketRef.current) {
      const isMob = window.innerWidth <= 820;
      const baseX = isMob ? 'translateX(-50%) ' : '';
      ticketRef.current.animate(
        [
          { opacity: 1, transform: `${baseX}translateY(0px) rotate(0deg)` },
          { opacity: 0, transform: `${baseX}translateY(-40px) rotate(4deg)` },
        ],
        {
          duration: 380 * mult,
          easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
          fill: 'forwards',
        },
      );
    }

    const descKids = [descKRef.current, descPRef.current, descNumRef.current].filter(
      Boolean,
    ) as HTMLElement[];
    descKids.forEach((el, k) => {
      el.animate(
        [
          { opacity: 1, transform: 'translateY(0px)' },
          { opacity: 0, transform: 'translateY(-10px)' },
        ],
        {
          duration: 300 * mult,
          delay: k * 40 * mult,
          easing: 'cubic-bezier(0.5, 0, 0.75, 0)',
          fill: 'forwards',
        },
      );
    });
  }, [isReducedMotion]);

  const arriveCase = useCallback(() => {
    onModeChange('case');
    if (plateRef.current) {
      plateRef.current.style.visibility = 'hidden';
    }
    if (cutRef.current) {
      cutRef.current.style.opacity = '0';
    }
    if (casePlateRef.current) {
      casePlateRef.current.getAnimations().forEach((a) => a.cancel());
      casePlateRef.current.style.opacity = '1';
      casePlateRef.current.style.filter = 'grayscale(1) contrast(1.06)';
    }

    const rm = isReducedMotion();
    const mult = rm ? 0 : 1;

    if (screenRef.current) {
      screenRef.current.getAnimations().forEach((a) => a.cancel());
      screenRef.current.style.opacity = '1';
    }

    if (flashRef.current) {
      flashRef.current.animate([{ opacity: 0 }, { opacity: 0.45 }, { opacity: 0 }], {
        duration: 420 * mult,
        easing: 'ease-out',
        fill: 'forwards',
      });
    }

    if (screenPreviewRef.current) {
      screenPreviewRef.current.getAnimations().forEach((a) => a.cancel());
      screenPreviewRef.current.style.opacity = '1';
      screenPreviewRef.current.animate(
        [
          { opacity: 0.25, transform: 'scale(1.04)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        {
          duration: 480 * mult,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'both',
        },
      );
    }

    animateCaseIn(true);

    window.setTimeout(() => {
      frameRef.current?.classList.remove('glide');
      setBusyState(false);
    }, 120 * mult);
  }, [animateCaseIn, isReducedMotion, onModeChange, setBusyState]);

  /**
   * §9 Hero -> Laptop Dive (`toCase`)
   */
  const toCase = useCallback(() => {
    if (busyRef.current || modeRef.current !== 'hero') return;
    setBusyState(true);
    setActiveSheet(null);

    const rm = isReducedMotion();
    const mult = rm ? 0 : 1;
    const outEase = 'cubic-bezier(0.5, 0, 0.75, 0)';

    swayAnimRef.current?.cancel();

    const wmTargets = [wmRef.current, mWmRef.current].filter(Boolean) as Element[];
    wmTargets.forEach((wm) => {
      wm.animate(
        [
          { opacity: 1, transform: 'translateY(0px)' },
          { opacity: 0, transform: 'translateY(-40px)' },
        ],
        { duration: 300 * mult, easing: outEase, fill: 'forwards' },
      );
    });

    const scriptTargets = [scriptRef.current, mScriptRef.current].filter(Boolean) as HTMLElement[];
    scriptTargets.forEach((sc) => {
      sc.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 300 * mult,
        easing: outEase,
        fill: 'forwards',
      });
    });

    const badgeTargets = [badgeRef.current, mBadgeInnerRef.current].filter(
      Boolean,
    ) as HTMLElement[];
    badgeTargets.forEach((b) => {
      b.animate(
        [
          { opacity: 1, transform: 'translateY(0%) rotate(0deg)' },
          { opacity: 0, transform: 'translateY(-110%) rotate(-6deg)' },
        ],
        { duration: 300 * mult, easing: outEase, fill: 'forwards' },
      );
    });

    window.setTimeout(() => {
      if (rm) {
        document.documentElement.style.setProperty('--glide', '0s');
        frameRef.current?.classList.add('glide');
        place('case');
        if (casePlateRef.current) {
          casePlateRef.current.style.opacity = '1';
        }
        arriveCase();
        return;
      }

      document.documentElement.style.setProperty('--glide', '0.82s');
      frameRef.current?.classList.add('glide');
      place('case');

      const diveEase = 'cubic-bezier(0.65, 0, 0.35, 1)';

      if (plateRef.current) {
        plateRef.current.style.transformOrigin = '66% 56%';
        plateRef.current.animate(
          [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(1.42)' },
          ],
          {
            duration: 720,
            easing: diveEase,
            fill: 'forwards',
          },
        );
      }

      if (cutRef.current) {
        cutRef.current.style.transformOrigin = '66% 56%';
        cutRef.current.animate(
          [
            { opacity: 1, transform: 'scale(1)' },
            { opacity: 0, transform: 'scale(1.42)' },
          ],
          {
            duration: 640,
            easing: diveEase,
            fill: 'forwards',
          },
        );
      }

      if (casePlateRef.current) {
        casePlateRef.current.style.transformOrigin = '50% 54%';
        casePlateRef.current.animate(
          [
            { opacity: 0, transform: 'scale(0.84)' },
            { opacity: 1, transform: 'scale(1)' },
          ],
          {
            duration: 780,
            easing: diveEase,
            fill: 'forwards',
          },
        );
      }

      window.setTimeout(() => {
        if (plateRef.current) {
          plateRef.current.getAnimations().forEach((a) => a.cancel());
          plateRef.current.style.opacity = '1';
          plateRef.current.style.transform = 'scale(1)';
          plateRef.current.style.visibility = 'hidden';
        }
        if (cutRef.current) {
          cutRef.current.getAnimations().forEach((a) => a.cancel());
          cutRef.current.style.transform = 'scale(1)';
          cutRef.current.style.opacity = '0';
        }
        if (casePlateRef.current) {
          casePlateRef.current.getAnimations().forEach((a) => a.cancel());
          casePlateRef.current.style.transform = 'scale(1)';
          casePlateRef.current.style.opacity = '1';
        }
        arriveCase();
      }, 800);
    }, 180 * mult);
  }, [arriveCase, isReducedMotion, place, setBusyState]);

  /**
   * §12 Back to the hero (`toHero`)
   */
  const toHero = useCallback(() => {
    if (busyRef.current || modeRef.current !== 'case') return;
    setBusyState(true);
    setActiveSheet(null);

    const rm = isReducedMotion();
    const mult = rm ? 0 : 1;

    animateCaseOut();

    if (screenRef.current) {
      screenRef.current.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 300 * mult,
        easing: 'ease-out',
        fill: 'forwards',
      });
    }

    onModeChange('hero');
    document.documentElement.style.setProperty('--glide', rm ? '0s' : '0.9s');
    frameRef.current?.classList.add('glide');
    place('hero');

    if (plateRef.current) {
      plateRef.current.style.visibility = 'visible';
      plateRef.current.animate(
        [
          { opacity: 0.4, transform: 'scale(1.12)' },
          { opacity: 1, transform: 'scale(1)' },
        ],
        {
          duration: 900 * mult,
          easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
          fill: 'forwards',
        },
      );
    }

    if (cutRef.current) {
      cutRef.current.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 700 * mult,
        delay: 150 * mult,
        easing: 'ease-out',
        fill: 'forwards',
      });
    }

    if (casePlateRef.current) {
      casePlateRef.current.animate(
        [
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(0.9)' },
        ],
        {
          duration: 800 * mult,
          easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
          fill: 'forwards',
        },
      );
    }

    window.setTimeout(() => {
      const defaultEase = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
      const wmTargets = [wmRef.current, mWmRef.current].filter(Boolean) as Element[];
      wmTargets.forEach((wm) => {
        wm.animate(
          [
            { opacity: 0, transform: 'translateY(40px)', clipPath: 'inset(0% 0 0 0)' },
            { opacity: 1, transform: 'translateY(0px)', clipPath: 'inset(0% 0 0 0)' },
          ],
          { duration: 700 * mult, easing: defaultEase, fill: 'forwards' },
        );
      });

      const scriptTargets = [scriptRef.current, mScriptRef.current].filter(
        Boolean,
      ) as HTMLElement[];
      scriptTargets.forEach((sc) => {
        const rot = sc === mScriptRef.current ? 'rotate(-7deg)' : 'rotate(-8deg)';
        sc.animate(
          [
            { opacity: 0, transform: rot, clipPath: 'inset(0 100% 0 0)' },
            { opacity: 1, transform: rot, clipPath: 'inset(0 0% 0 0)' },
          ],
          {
            duration: 700 * mult,
            delay: 250 * mult,
            easing: 'cubic-bezier(0.5, 0, 0.3, 1)',
            fill: 'forwards',
          },
        );
      });

      const badgeTargets = [badgeRef.current, mBadgeInnerRef.current].filter(
        Boolean,
      ) as HTMLElement[];
      badgeTargets.forEach((b) => {
        const anim = b.animate(
          [
            { opacity: 0, transform: 'translateY(-110%) rotate(6deg)', offset: 0 },
            { opacity: 1, transform: 'translateY(0%) rotate(-2deg)', offset: 0.7 },
            { opacity: 1, transform: 'translateY(0%) rotate(0deg)', offset: 1 },
          ],
          { duration: 1100 * mult, easing: defaultEase, fill: 'forwards' },
        );
        anim.onfinish = () => {
          if (modeRef.current === 'hero') {
            startBadgeSway();
          }
        };
      });
    }, 250 * mult);

    window.setTimeout(() => {
      frameRef.current?.classList.remove('glide');
      setBusyState(false);
    }, 1000 * mult);
  }, [animateCaseOut, isReducedMotion, onModeChange, place, setBusyState, startBadgeSway]);

  /**
   * Second Scroll / Click Laptop Screen -> Camera Zooms Into the Laptop Screen to Full Screen
   * and opens the live interactive Black & White AFNAN interface!
   */
  const toFullscreen = useCallback(() => {
    if (busyRef.current || modeRef.current !== 'case') return;
    setBusyState(true);
    setActiveSheet(null);

    const rm = isReducedMotion();
    const mult = rm ? 0 : 1;

    animateCaseOut();

    document.documentElement.style.setProperty('--glide', rm ? '0s' : '0.92s');
    frameRef.current?.classList.add('glide');
    place('fullscreen');

    window.setTimeout(() => {
      onModeChange('fullscreen');
      setOverlayHidden(true);
      frameRef.current?.classList.remove('glide');
      setBusyState(false);
    }, 860 * mult);
  }, [animateCaseOut, isReducedMotion, onModeChange, place, setBusyState]);

  /**
   * Zooms back out from Fullscreen Black & White AFNAN Interface into the Laptop Screen (`case` mode).
   */
  const fromFullscreenToCase = useCallback(() => {
    if (busyRef.current || modeRef.current !== 'fullscreen') return;
    setBusyState(true);
    setOverlayHidden(false);

    const rm = isReducedMotion();
    const mult = rm ? 0 : 1;

    // Ensure frame starts at fullscreen pose before gliding back out to case pose
    frameRef.current?.classList.remove('glide');
    place('fullscreen');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        onModeChange('case');
        document.documentElement.style.setProperty('--glide', rm ? '0s' : '0.88s');
        frameRef.current?.classList.add('glide');
        place('case');
        animateCaseIn(false);

        window.setTimeout(() => {
          frameRef.current?.classList.remove('glide');
          setBusyState(false);
        }, 880 * mult);
      });
    });
  }, [animateCaseIn, isReducedMotion, onModeChange, place, setBusyState]);

  // Synchronize visual state when mode prop changes (including initial ?dive= query or '← my studio' button)
  useEffect(() => {
    if (mode === 'fullscreen') {
      if (!busyRef.current) {
        setOverlayHidden(true);
        place('fullscreen');
      }
      return;
    }

    if (mode === 'case') {
      if (plateRef.current) plateRef.current.style.visibility = 'hidden';
      if (cutRef.current) cutRef.current.style.opacity = '0';
      if (casePlateRef.current) {
        casePlateRef.current.getAnimations().forEach((a) => a.cancel());
        casePlateRef.current.style.opacity = '1';
        casePlateRef.current.style.filter = 'grayscale(1) contrast(1.06)';
      }
      if (screenRef.current) {
        screenRef.current.getAnimations().forEach((a) => a.cancel());
        screenRef.current.style.opacity = '1';
      }

      if (overlayHidden) {
        setOverlayHidden(false);
        const rm = isReducedMotion();
        frameRef.current?.classList.remove('glide');
        place('fullscreen');
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            document.documentElement.style.setProperty('--glide', rm ? '0s' : '0.88s');
            frameRef.current?.classList.add('glide');
            place('case');
            animateCaseIn(false);
            window.setTimeout(() => {
              frameRef.current?.classList.remove('glide');
            }, rm ? 0 : 880);
          });
        });
      } else if (!busyRef.current) {
        place('case');
        animateCaseIn(false);
      }
    } else if (mode === 'hero' && overlayHidden) {
      setOverlayHidden(false);
      place('hero');
    }
  }, [mode, overlayHidden, place, animateCaseIn, isReducedMotion]);

  // Wheel, Touch, and Keyboard capture while in studio hero or case mode
  useEffect(() => {
    if (!preloaderReady) return;

    let touchStartY = 0;
    let touchStartX = 0;

    const onWheel = (e: WheelEvent) => {
      if (activeSheet) return;

      // When in hero or case mode, capture all wheel events and drive the camera dive
      if (modeRef.current === 'hero' || modeRef.current === 'case') {
        e.preventDefault();
        const now = performance.now();
        if (busyRef.current || now < wheelLockUntilRef.current) return;
        if (Math.abs(e.deltaY) < 18) return;

        wheelLockUntilRef.current = now + 900;
        if (e.deltaY > 0) {
          if (modeRef.current === 'hero') {
            toCase();
          } else if (modeRef.current === 'case') {
            toFullscreen();
          }
        } else if (e.deltaY < 0) {
          if (modeRef.current === 'case') {
            toHero();
          }
        }
        return;
      }

      // When in fullscreen Black & White AFNAN page at scrollTop === 0, scrolling UP zooms back out to laptop
      if (modeRef.current === 'fullscreen' && window.scrollY <= 2 && e.deltaY <= -42) {
        const now = performance.now();
        if (busyRef.current || now < wheelLockUntilRef.current) return;
        e.preventDefault();
        wheelLockUntilRef.current = now + 950;
        fromFullscreenToCase();
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (activeSheet || busyRef.current) return;
      if (e.changedTouches.length !== 1) return;
      const dy = touchStartY - e.changedTouches[0].clientY;
      const dx = touchStartX - e.changedTouches[0].clientX;

      if (modeRef.current === 'hero') {
        if (dy >= 40) {
          toCase();
        }
      } else if (modeRef.current === 'case') {
        if (dy >= 40 || dx >= 40) {
          toFullscreen();
        } else if (dy <= -40 || dx <= -40) {
          toHero();
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (activeSheet) {
        if (e.key === 'Escape') setActiveSheet(null);
        return;
      }
      if (busyRef.current) return;
      if (modeRef.current === 'hero') {
        if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
          e.preventDefault();
          toCase();
        }
      } else if (modeRef.current === 'case') {
        if (
          e.key === 'ArrowDown' ||
          e.key === 'PageDown' ||
          e.key === ' ' ||
          e.key === 'ArrowRight' ||
          e.key === 'Enter'
        ) {
          e.preventDefault();
          toFullscreen();
        } else if (e.key === 'ArrowUp' || e.key === 'PageUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          toHero();
        }
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeSheet, fromFullscreenToCase, preloaderReady, toCase, toFullscreen, toHero]);

  const handleCopyEmail = useCallback(() => {
    navigator.clipboard?.writeText('AFNANMEER30@GMAIL.COM').catch(() => {});
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 2200);
  }, []);

  const renderBadgeContent = () => (
    <>
      <img
        src={ASSETS.badge}
        alt="Lanyard ID badge"
        referrerPolicy="no-referrer"
        onError={(e) => {
          const img = e.currentTarget;
          if (img.src !== RAW_ASSETS.badge) img.src = RAW_ASSETS.badge;
        }}
      />
      <div className="ld-card">
        <h4>ID CARD</h4>
        <span className="yr">2026</span>
        <div className="role">ART DIRECTOR // DESIGNER</div>
        <div className="ph">
          <img
            src={ASSETS.idPortrait}
            alt="Muhammad Afnan Ali Mir portrait"
            referrerPolicy="no-referrer"
          />
        </div>
        <div className="row">
          <span>NAME</span>
          <b>MUHAMMAD AFNAN ALI MIR</b>
        </div>
        <div className="row">
          <span>FOCUS</span>
          <b>MOTION DESIGN</b>
        </div>
        <div className="row">
          <span>ROLL NO.</span>
          <b>2603031</b>
        </div>
        <div className="row">
          <span>EMAIL</span>
          <b>AFNANMEER30@GMAIL.COM</b>
        </div>
      </div>
      <div
        className="ld-hit"
        onPointerEnter={handleBadgeHover}
        onClick={handleBadgeHover}
        role="button"
        tabIndex={-1}
        aria-label="Swing ID card"
      />
    </>
  );

  return (
    <div
      ref={rootRef}
      data-testid="laptop-dive-stage"
      data-dive-mode={mode}
      className={`ld-root${mode === 'case' || mode === 'fullscreen' ? ' is-case' : ''}${
        isBusy ? ' busy' : ''
      }${overlayHidden ? ' is-hidden' : ''}`}
      aria-hidden={overlayHidden}
    >
      <div ref={stageRef} className="ld-stage">
        {/* 1440x810 Photographic Scene Frame */}
        <div ref={frameRef} className="ld-frame d-fade">
          {/* z: auto — Monochrome Hero Photo Plate with Afnan's Face & Rimless Glasses */}
          <img
            ref={plateRef}
            className="ld-plate"
            src={ASSETS.plate}
            alt="Muhammad Afnan Ali Mir in monochrome studio holding retro phone and silver laptop"
            referrerPolicy="no-referrer"
          />

          {/* z: 3 — Giant "AFNAN" Wordmark SVG behind the man cutout */}
          <svg
            ref={wmRef}
            className="ld-wm"
            viewBox="0 0 1440 260"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ldWmGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                <stop offset="50%" stopColor="#e4e4e7" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#71717a" stopOpacity="0.28" />
              </linearGradient>
              <clipPath id="ldAfnanCutClip" clipPathUnits="objectBoundingBox">
                <path d="M 0.464 0.085 L 0.477 0.122 C 0.476 0.068 0.494 0.028 0.538 0.013 C 0.582 0.028 0.605 0.072 0.608 0.145 C 0.608 0.178 0.600 0.205 0.582 0.228 L 0.625 0.278 L 0.678 0.335 L 0.715 0.480 L 0.715 1.0 L 0.315 1.0 L 0.315 0.460 L 0.348 0.332 L 0.382 0.282 L 0.436 0.264 L 0.448 0.175 L 0.462 0.128 Z" />
              </clipPath>
            </defs>
            <text
              x="14"
              y="214"
              textLength="1412"
              lengthAdjust="spacingAndGlyphs"
              fill="url(#ldWmGrad)"
            >
              AFNAN
            </text>
          </svg>

          {/* z: 4 — Pixel-aligned Character Cutout with WebGL Liquid-Trail Cursor Color Reveal */}
          <LiquidRevealCutout
            ref={cutRef}
            className="ld-cut"
            colorSrc={ASSETS.cut}
            fallbackSrc={ASSETS.plate}
            active={mode === 'hero' && !overlayHidden}
          />

          {/* z: 5 — Hanging Lanyard ID Badge */}
          <div ref={badgeRef} className="ld-badge">
            {renderBadgeContent()}
          </div>

          {/* z: 6 — Handwritten "motion-design" */}
          <div ref={scriptRef} className="ld-script">
            motion-design
          </div>

          {/* z: 6 — Kling 3.0 Camera Push-In Transition Video (monochrome filtered) */}
          <video
            ref={transRef}
            className="ld-trans"
            muted
            playsInline
            preload="auto"
            crossOrigin="anonymous"
          />

          {/* z: 7 — Case Plate (Silver Laptop Dead-Centre & Square to Camera, monochrome filtered) */}
          <img
            ref={casePlateRef}
            className="ld-caseplate"
            src={ASSETS.casePlate}
            alt="Silver laptop centered in monochrome studio"
            referrerPolicy="no-referrer"
            onError={(e) => {
              const img = e.currentTarget;
              if (img.src !== RAW_ASSETS.casePlate) img.src = RAW_ASSETS.casePlate;
            }}
          />

          {/* z: 8 — Laptop Display (.ld-screen): Single Screen showing Black & White AFNAN Landing Page */}
          <div ref={screenRef} className="ld-screen" data-testid="laptop-inner-screen">
            <div
              ref={screenPreviewRef}
              className="relative h-full w-full bg-black overflow-hidden"
            >
              <img
                src={ASSETS.afnanLandingScreen}
                alt="AFNAN Black and White Interactive 3D Landing Page inside laptop screen"
                className="h-full w-full object-cover"
              />
              {/* Subtle live interactive prompt badge at bottom-center of laptop display */}
              <div className="pointer-events-none absolute inset-x-0 bottom-5 flex justify-center">
                <span
                  className="bg-black/85 px-3.5 py-1.5 text-[11px] font-mono uppercase tracking-[0.22em] text-white/90"
                  style={{ border: '1px solid rgba(255,255,255,0.24)' }}
                >
                  Scroll or click screen to enter full screen
                </span>
              </div>
            </div>
            <div ref={flashRef} className="ld-flash" />
          </div>

          {/* z: 9 — Click target over laptop display in Case mode */}
          <button
            type="button"
            className="ld-screen-hit"
            onClick={toFullscreen}
            aria-label="Zoom into laptop screen and open AFNAN portfolio"
            title="Click or scroll to enter full screen"
          />
        </div>
      </div>

      {/* =========================================================
          VIEWPORT-PINNED UI LAYER (.ld-ui)
          ========================================================= */}
      <div className="ld-ui">
        {/* 4 White Rectangle Nav Tags */}
        <button
          ref={tag1Ref}
          type="button"
          className="ld-tag t1"
          onClick={() => {
            setActiveSheet(null);
            if (mode === 'case') {
              toHero();
            } else {
              handleBadgeHover();
            }
          }}
        >
          my studio
        </button>

        <button
          ref={tag2Ref}
          type="button"
          className="ld-tag t2"
          onClick={() => {
            setActiveSheet(null);
            if (mode === 'hero') {
              toCase();
            } else if (mode === 'case') {
              toFullscreen();
            }
          }}
        >
          portfolio
        </button>

        <a
          ref={tag3Ref}
          href="#contacts"
          className="ld-tag t3"
          onClick={(e) => {
            e.preventDefault();
            handleBadgeHover();
            setActiveSheet((prev) => (prev === 'contacts' ? null : 'contacts'));
          }}
        >
          contacts
        </a>

        <a
          ref={tag4Ref}
          href="#discuss"
          className="ld-tag t4"
          onClick={(e) => {
            e.preventDefault();
            setActiveSheet((prev) => (prev === 'discuss' ? null : 'discuss'));
          }}
        >
          discuss a project
        </a>

        {/* Centre Logo "AFNAN" (fades in during case mode, returns to hero when clicked) */}
        <button type="button" className="ld-logo" onClick={toHero}>
          AFNAN
        </button>

        {/* Mobile-only duplicated Hero Wordmark, Script, and Lanyard Badge (<=820px) */}
        <div className="ld-m-only" aria-hidden="true">
          {mode === 'hero' && (
            <>
              <svg
                ref={mWmRef}
                className="ld-m-wm"
                viewBox="0 0 1440 240"
                preserveAspectRatio="none"
              >
                <defs>
                  <linearGradient id="ldMWmGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#ffffff" stopOpacity="1" />
                    <stop offset="50%" stopColor="#e4e4e7" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#71717a" stopOpacity="0.3" />
                  </linearGradient>
                </defs>
                <text
                  x="10"
                  y="210"
                  textLength="1420"
                  lengthAdjust="spacingAndGlyphs"
                  fill="url(#ldMWmGrad)"
                >
                  AFNAN
                </text>
              </svg>

              <div ref={mScriptRef} className="ld-m-script">
                motion-design
              </div>

              <div ref={mBadgeWrapRef} className="ld-m-badge">
                <div ref={mBadgeInnerRef} className="ld-badge">
                  {renderBadgeContent()}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Scroll Hint ("scroll into the work") */}
        <div ref={hintRef} className="ld-hint">
          <div className="ld-hint-line">
            <div className="ld-hint-bead" />
          </div>
          <span>scroll into the work</span>
        </div>

        {/* Case Mode Top-Right Punched Paper Ticket Card */}
        <div ref={ticketRef} className="ld-ticket">
          <span className="ld-hole tl" />
          <span className="ld-hole tr" />
          <span className="ld-hole bl" />
          <span className="ld-hole br" />
          <h2>AFNAN STUDIO</h2>
          <div className="rows">
            <div>AFNAN / INTERACTIVE 3D / 2026</div>
            <div>BLACK &amp; WHITE MONOCHROME EDITION</div>
            <div>SINGLE SCREEN · SCROLL TO ZOOM IN</div>
          </div>
        </div>

        {/* Case Mode Left Description */}
        <div ref={descRef} className="ld-desc">
          <div ref={descKRef} className="k">
            afnan.portfolio
          </div>
          <p ref={descPRef}>
            — a monochrome 3D world inside the laptop. Scroll once more or click the screen to zoom
            into full screen.
          </p>
          <div ref={descNumRef} className="num">
            01 / 01
          </div>
        </div>

        {/* Case Mode Prev (Back to studio) & Next (Enter screen) Round Buttons */}
        <button
          type="button"
          className="ld-nav-case prev"
          onClick={toHero}
          aria-label="Back to studio hero"
        >
          <span className="c">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
          </span>
          <span className="lbl">
            my <br />
            studio
          </span>
        </button>

        <button
          type="button"
          className="ld-nav-case next"
          onClick={toFullscreen}
          aria-label="Enter laptop screen full screen"
        >
          <span className="c">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
          <span className="lbl">
            enter <br />
            screen
          </span>
        </button>

        {/* Interactive Contact & Discuss a Project Popover Sheet */}
        {activeSheet && (
          <div
            className="pointer-events-auto fixed right-6 top-16 z-50 w-[min(90vw,340px)] bg-white p-5 text-[#09090b] shadow-2xl"
            style={{ borderRadius: 4 }}
            role="dialog"
            aria-label={activeSheet === 'contacts' ? 'Studio contacts' : 'Discuss a project'}
          >
            <div className="flex items-center justify-between border-b border-black/15 pb-2.5">
              <span className="text-xs font-extrabold uppercase tracking-wider">
                {activeSheet === 'contacts' ? 'ID Card · Contacts' : 'Discuss a Project'}
              </span>
              <button
                type="button"
                onClick={() => setActiveSheet(null)}
                className="cursor-pointer border-0 bg-transparent px-1.5 py-0.5 text-xs font-bold text-black/60 hover:text-black"
                aria-label="Close panel"
              >
                ✕
              </button>
            </div>

            {activeSheet === 'contacts' ? (
              <div className="mt-3 space-y-2.5 text-xs">
                <div className="flex items-center justify-between border-b border-dotted border-black/30 pb-1.5">
                  <span className="font-bold text-black/60">NAME</span>
                  <span className="font-semibold">MUHAMMAD AFNAN ALI MIR</span>
                </div>
                <div className="flex items-center justify-between border-b border-dotted border-black/30 pb-1.5">
                  <span className="font-bold text-black/60">ROLL NO.</span>
                  <span className="font-semibold">2603031</span>
                </div>
                <div className="flex items-center justify-between border-b border-dotted border-black/30 pb-1.5">
                  <span className="font-bold text-black/60">EMAIL</span>
                  <span className="font-semibold">AFNANMEER30@GMAIL.COM</span>
                </div>
                <div className="pt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    className="w-full cursor-pointer border-0 bg-[#09090b] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#27272a]"
                  >
                    {copiedEmail ? 'Copied Email Address' : 'Copy Email Address'}
                  </button>
                </div>
              </div>
            ) : (
              <form
                className="mt-3 space-y-2.5 text-xs"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!projectNote.trim()) return;
                  setProjectSent(true);
                  setProjectNote('');
                }}
              >
                <label className="block font-semibold text-black/75" htmlFor="ld-project-brief">
                  Brief or timeline idea
                </label>
                <textarea
                  id="ld-project-brief"
                  rows={3}
                  required
                  value={projectNote}
                  onChange={(e) => {
                    setProjectNote(e.target.value);
                    if (projectSent) setProjectSent(false);
                  }}
                  placeholder="Motion design, interactive 3D web, or creative direction..."
                  className="w-full border border-black/25 bg-[#f4f4f5] p-2 text-xs text-black focus:outline-2 focus:outline-[#09090b]"
                />
                {projectSent && (
                  <p className="text-[11px] font-semibold text-[#09090b]">
                    Note saved — reach out directly at AFNANMEER30@GMAIL.COM.
                  </p>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    className="flex-1 cursor-pointer border-0 bg-[#09090b] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#27272a]"
                  >
                    Send Brief
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSheet(null);
                      if (mode === 'hero') toCase();
                      else if (mode === 'case') toFullscreen();
                    }}
                    className="cursor-pointer border border-black/20 bg-white px-3 py-2 text-xs font-semibold text-black hover:bg-black/5"
                  >
                    Open Screen
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
