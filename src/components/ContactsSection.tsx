import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Copy, Home, Instagram, Laptop, Mail } from 'lucide-react';
import { computeContactsChoreography } from '../utils/portfolioLogic';
import { GlassDock, type DockItem } from './ui/glass-dock';
import { InteractiveParticles } from './ui/interactive-particles';

const CONTACTS_PARTICLE_PORTRAIT =
  '/assets/aistudio/Gemini_Generated_Image_1oakbd1oakbd1oak_3476ae26.jpg';
const INSTAGRAM_URL = 'https://www.instagram.com/meer._.dr4fts/?hl=en';
const EMAIL_ADDRESS = 'afnanmeer30@gmail.com';

export interface ContactsSectionProps {
  inverted: boolean;
  onReturnHome: () => void;
  onOpenStudio: () => void;
}

export default function ContactsSection({
  inverted,
  onReturnHome,
  onOpenStudio,
}: ContactsSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [assembly, setAssembly] = useState(0);
  const [dockOpacity, setDockOpacity] = useState(0);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const handleCopyEmail = useCallback(() => {
    navigator.clipboard?.writeText(EMAIL_ADDRESS).catch(() => {});
    setCopiedEmail(true);
    window.setTimeout(() => setCopiedEmail(false), 2200);
  }, []);

  useEffect(() => {
    const update = () => {
      const el = sectionRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 900;
      const state = computeContactsChoreography(rect.top, rect.height, vh);

      setAssembly(state.particleAssembly);
      setDockOpacity(state.dockOpacity);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update, { passive: true });

    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const dockItems: DockItem[] = [
    {
      title: 'Home',
      ariaLabel: 'Scroll back to top of portfolio',
      icon: Home,
      onClick: onReturnHome,
    },
    {
      title: 'My Studio',
      ariaLabel: 'Return to studio laptop view',
      icon: Laptop,
      onClick: onOpenStudio,
    },
    {
      title: 'Instagram',
      ariaLabel: 'Open Instagram @meer._.dr4fts',
      icon: Instagram,
      href: INSTAGRAM_URL,
      external: true,
    },
    {
      title: 'Email',
      ariaLabel: `Send email to ${EMAIL_ADDRESS}`,
      icon: Mail,
      href: `mailto:${EMAIL_ADDRESS}`,
    },
    {
      title: copiedEmail ? 'Copied!' : 'Copy Email',
      ariaLabel: `Copy email address ${EMAIL_ADDRESS}`,
      icon: copiedEmail ? Check : Copy,
      onClick: handleCopyEmail,
    },
  ];

  const borderSubtle = inverted ? 'border-black/15' : 'border-white/15';
  const mutedText = inverted ? 'text-black/60' : 'text-white/60';
  const linkText = inverted
    ? 'text-black/75 hover:text-black'
    : 'text-white/75 hover:text-white';

  return (
    <section
      ref={sectionRef}
      id="my-contacts"
      aria-label="My Contacts"
      data-testid="contacts-section"
      className={`relative z-10 h-[125vh] w-full border-t ${borderSubtle}`}
    >
      <div
        className={`sticky top-0 flex h-screen w-full flex-col justify-end overflow-hidden transition-colors duration-300 ${
          inverted ? 'bg-[#f4f4f6] text-[#09090b]' : 'bg-black text-white'
        }`}
      >
        {/* Background: Interactive GPU Particles that assemble into the monochrome portrait as user approaches */}
        <div
          className="absolute inset-0 z-0"
          style={{
            filter: inverted ? 'invert(1)' : 'none',
          }}
        >
          <InteractiveParticles
            src={CONTACTS_PARTICLE_PORTRAIT}
            background="#000000"
            color="#ffffff"
            assemblyProgress={assembly}
            size={1.65}
            randomness={0.85}
            depth={2.0}
            threshold={16}
            opacity={0.96}
          />
          {/* Subtle bottom vignette scrim for crisp readability of the bottom contacts dock */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.02) 38%, rgba(0,0,0,0.14) 72%, rgba(0,0,0,0.84) 100%)',
            }}
          />
        </div>

        {/* Bottom Monochrome GlassDock + Direct Links */}
        <div
          className="pointer-events-none relative z-20 mx-auto flex w-full max-w-3xl flex-col items-center px-6 pb-8 text-center sm:pb-10"
          style={{
            opacity: Math.max(0.08, dockOpacity),
            transform: `translate3d(0, ${((1 - dockOpacity) * 18).toFixed(1)}px, 0)`,
          }}
        >
          <div className="pointer-events-auto">
            <GlassDock items={dockItems} inverted={inverted} />
          </div>

          <div
            className="pointer-events-auto mt-3.5 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs tracking-wide"
            style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
          >
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={`transition-colors ${linkText}`}
            >
              @meer._.dr4fts
            </a>
            <span aria-hidden="true" className={mutedText}>
              ·
            </span>
            <a href={`mailto:${EMAIL_ADDRESS}`} className={`transition-colors ${linkText}`}>
              {EMAIL_ADDRESS}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
