import Lenis from 'lenis';
import { motion, type MotionValue, useScroll, useTransform } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { computeCreativeStarRoll } from '../utils/portfolioLogic';
import HalftoneStarsBackdrop from './HalftoneStarsBackdrop';

export interface CreativeSketchItem {
  src: string;
  alt: string;
}

export const CREATIVE_SKETCHES: readonly CreativeSketchItem[] = [
  {
    src: '/assets/aistudio/image_681f540c.png',
    alt: 'Mercedes-AMG Formula 1 car drawn in blue marker and fineliner ink',
  },
  {
    src: '/assets/aistudio/image_d1a161c0.png',
    alt: 'Sunlight-lit graphite portrait study in sketchbook',
  },
  {
    src: '/assets/aistudio/image_30ac976f.png',
    alt: 'Close-up graphite pencil portrait study of a face',
  },
  {
    src: '/assets/aistudio/image_0ea6d07a.png',
    alt: 'Blue ballpoint pen portrait sketched on lined notebook paper',
  },
  {
    src: '/assets/aistudio/image_13dc6f75.png',
    alt: 'Rolled sketchbook showing Mercedes F1 car alongside stipple ink portrait',
  },
  {
    src: '/assets/aistudio/image_2ac0db03.png',
    alt: 'Detailed graphite pencil portrait study with hatched shading',
  },
  {
    src: '/assets/aistudio/image_d366d9e1.png',
    alt: 'Dark charcoal and pencil portrait study',
  },
  {
    src: '/assets/aistudio/image_9f4f7837.png',
    alt: 'Arctic Monkeys Do I Wanna Know hand-lettered lyrics and portrait with green pencil',
  },
  {
    src: '/assets/aistudio/image_7e79f61b.png',
    alt: 'Purple-lit midnight sketchbook study of Do I Wanna Know lyrics and face',
  },
] as const;

interface CreativeArtGalleryProps {
  inverted: boolean;
  onBackToSkills: () => void;
}

export function CreativeArtGallery({ inverted, onBackToSkills }: CreativeArtGalleryProps) {
  const galleryRef = useRef<HTMLDivElement>(null);
  const finaleRef = useRef<HTMLElement>(null);
  const backWrapRef = useRef<HTMLDivElement>(null);

  const [dimension, setDimension] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  const { scrollYProgress } = useScroll({
    target: galleryRef,
    offset: ['start end', 'end start'],
  });

  const { height } = dimension;
  const y = useTransform(scrollYProgress, [0, 1], [0, height * 2]);
  const y2 = useTransform(scrollYProgress, [0, 1], [0, height * 3.3]);
  const y3 = useTransform(scrollYProgress, [0, 1], [0, height * 1.25]);
  const y4 = useTransform(scrollYProgress, [0, 1], [0, height * 3]);

  // Skiper 30 smooth scroll (Lenis) + viewport resize measurement
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lenis = reduced ? null : new Lenis();
    let rafId = 0;

    const raf = (time: number) => {
      lenis?.raf(time);
      rafId = requestAnimationFrame(raf);
    };

    const resize = () => {
      setDimension({ width: window.innerWidth, height: window.innerHeight });
    };

    window.addEventListener('resize', resize);
    resize();
    if (lenis) {
      rafId = requestAnimationFrame(raf);
    }

    return () => {
      window.removeEventListener('resize', resize);
      if (rafId) cancelAnimationFrame(rafId);
      lenis?.destroy();
    };
  }, []);

  // Scroll-coupled opacity & settle lift for the bottom "back to skills" CTA
  useEffect(() => {
    let raf = 0;
    let lastOpacity = -1;

    const tick = () => {
      const finale = finaleRef.current;
      const cta = backWrapRef.current;
      if (finale && cta) {
        const { buttonOpacity, buttonOffsetY } = computeCreativeStarRoll(
          finale.getBoundingClientRect().top,
          window.innerHeight,
        );
        if (Math.abs(buttonOpacity - lastOpacity) > 0.002 || lastOpacity < 0) {
          lastOpacity = buttonOpacity;
          cta.style.opacity = buttonOpacity.toFixed(3);
          cta.style.transform = `translate3d(0, ${buttonOffsetY.toFixed(2)}px, 0)`;
          cta.style.pointerEvents = buttonOpacity > 0.35 ? 'auto' : 'none';
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const mutedText = inverted ? 'text-black/60' : 'text-white/60';
  const bodyText = inverted ? 'text-black/85' : 'text-white/85';
  const galleryBg = inverted ? 'bg-[#e6e6ea]' : 'bg-[#0a0a0c]';
  const borderSubtle = inverted ? 'border-black/15' : 'border-white/15';
  const hairlineBg = inverted
    ? 'after:bg-gradient-to-t after:from-black after:to-transparent'
    : 'after:bg-gradient-to-t after:from-white after:to-transparent';
  const hairlineDownBg = inverted
    ? 'after:bg-gradient-to-b after:from-black after:to-transparent'
    : 'after:bg-gradient-to-b after:from-white after:to-transparent';

  // Distribute all 9 unique sketches across the 4 Skiper 30 parallax columns (3 frames per column)
  const col1 = [CREATIVE_SKETCHES[0], CREATIVE_SKETCHES[1], CREATIVE_SKETCHES[7]];
  const col2 = [CREATIVE_SKETCHES[2], CREATIVE_SKETCHES[3], CREATIVE_SKETCHES[8]];
  const col3 = [CREATIVE_SKETCHES[4], CREATIVE_SKETCHES[5], CREATIVE_SKETCHES[6]];
  const col4 = [CREATIVE_SKETCHES[1], CREATIVE_SKETCHES[0], CREATIVE_SKETCHES[2]];

  return (
    <div
      className={`relative w-full transition-colors duration-300 ${
        inverted ? 'bg-[#f4f4f6] text-[#09090b]' : 'bg-black text-white'
      }`}
    >
      {/* =========================================================
          ACT 1: MINIMAL CREATIVE & ART LANDING SCREEN (100vh)
          ========================================================= */}
      <section
        aria-label="01 · CREATIVE & ART"
        className="relative flex h-screen w-full flex-col items-center justify-center overflow-hidden px-6 text-center"
      >
        <HalftoneStarsBackdrop inverted={inverted} variant="section" />

        <div className="relative z-10 mx-auto max-w-2xl select-text">
          <p
            className={`font-mono text-xs uppercase tracking-[0.26em] ${mutedText}`}
            style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
          >
            01 · CREATIVE &amp; ART
          </p>
          <h1 className={`mt-4 text-xl font-light tracking-tight sm:text-3xl ${bodyText}`}>
            Sketchbooks, anatomy studies, and late-night visual experiments.
          </h1>
        </div>

        <div className="pointer-events-none absolute bottom-12 left-1/2 z-10 grid -translate-x-1/2 content-start justify-items-center gap-5 text-center">
          <span
            className={`relative max-w-[14ch] font-mono text-[11px] uppercase leading-tight tracking-[0.2em] opacity-55 after:absolute after:left-1/2 after:top-full after:mt-3 after:h-14 after:w-px after:-translate-x-1/2 after:content-[''] ${hairlineDownBg}`}
            style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
          >
            scroll down to see
          </span>
        </div>
      </section>

      {/* =========================================================
          ACT 2: SKIPER 30 4-COLUMN SCROLL PARALLAX GALLERY (175vh)
          ========================================================= */}
      <section
        aria-label="Sketchbook parallax gallery"
        data-testid="creative-parallax-gallery"
        ref={galleryRef}
        className={`relative box-border flex h-[175vh] w-full gap-[2vw] overflow-hidden border-y ${borderSubtle} p-[2vw] ${galleryBg}`}
      >
        <ParallaxColumn images={col1} y={y} topOffset="-45%" inverted={inverted} />
        <ParallaxColumn images={col2} y={y2} topOffset="-95%" inverted={inverted} />
        <ParallaxColumn images={col3} y={y3} topOffset="-45%" inverted={inverted} />
        <ParallaxColumn images={col4} y={y4} topOffset="-75%" inverted={inverted} />
      </section>

      {/* =========================================================
          ACT 3: STAR ROLL-IN FINALE & RETURN TO SKILLS (100vh)
          Top-left StickyStarLogo rolls down into the center here.
          ========================================================= */}
      <section
        id="creative-star-finale"
        ref={finaleRef}
        aria-label="Return to skills"
        className="relative flex h-screen w-full flex-col items-center justify-between overflow-hidden px-6 py-12 text-center"
      >
        {/* Top subtle Skiper 30 reverse scroll cue */}
        <div className="pointer-events-none relative z-10 mt-6 grid content-start justify-items-center gap-4">
          <span
            className={`relative max-w-[14ch] font-mono text-[11px] uppercase leading-tight tracking-[0.2em] opacity-45 after:absolute after:bottom-full after:left-1/2 after:mb-3 after:h-10 after:w-px after:-translate-x-1/2 after:content-[''] ${hairlineBg}`}
            style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
          >
            scroll up to see
          </span>
        </div>

        {/* Center stage reserved for the rolled-in star (~41vh), with Back to Skills cleanly beneath */}
        <div
          ref={backWrapRef}
          className="relative z-20 mb-20 flex flex-col items-center gap-4 sm:mb-24"
          style={{ opacity: 0, pointerEvents: 'none', willChange: 'transform, opacity' }}
        >
          <p
            className={`font-mono text-[11px] uppercase tracking-[0.26em] ${mutedText}`}
            style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
          >
            END OF SKETCHBOOK
          </p>

          <button
            type="button"
            onClick={onBackToSkills}
            className={`group inline-flex cursor-pointer items-center gap-3 rounded-full border px-7 py-3 font-mono text-xs uppercase tracking-[0.22em] transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 ${
              inverted
                ? 'border-black/25 bg-[#09090b] text-white hover:bg-black/85 focus-visible:outline-[#09090b]'
                : 'border-white/25 bg-white text-[#09090b] hover:bg-zinc-200 focus-visible:outline-white'
            }`}
            style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
          >
            <span
              aria-hidden="true"
              className="inline-block transition-transform duration-300 group-hover:-translate-x-1"
            >
              ←
            </span>
            <span>back to skills</span>
          </button>
        </div>
      </section>
    </div>
  );
}

interface ParallaxColumnProps {
  images: readonly CreativeSketchItem[];
  y: MotionValue<number>;
  topOffset: string;
  inverted: boolean;
}

function ParallaxColumn({ images, y, topOffset, inverted }: ParallaxColumnProps) {
  return (
    <motion.div
      className="relative flex h-full w-1/4 min-w-[165px] flex-col gap-[2vw] sm:min-w-[215px] lg:min-w-[250px]"
      style={{ y, top: topOffset }}
    >
      {images.map((item, i) => (
        <figure
          key={`${item.src}-${i}`}
          className={`relative m-0 h-full w-full overflow-hidden rounded-[2px] border ${
            inverted ? 'border-black/12 bg-white' : 'border-white/12 bg-zinc-950'
          }`}
        >
          <img
            src={item.src}
            alt={item.alt}
            loading="eager"
            decoding="async"
            className="pointer-events-none h-full w-full object-cover"
          />
        </figure>
      ))}
    </motion.div>
  );
}

export default CreativeArtGallery;
