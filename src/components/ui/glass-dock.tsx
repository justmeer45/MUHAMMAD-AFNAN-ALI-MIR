import * as React from 'react';
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '../../lib/utils';

export type DockIconComponent = React.ComponentType<{ className?: string }>;

export interface DockItem {
  title: string;
  ariaLabel?: string;
  icon: DockIconComponent;
  href?: string;
  external?: boolean;
  onClick?: () => void;
}

export interface GlassDockProps extends React.HTMLAttributes<HTMLDivElement> {
  items: DockItem[];
  dockClassName?: string;
  inverted?: boolean;
}

/**
 * Monochrome GlassDock Bar (VengeanceUI GlassDock adapted to match user reference bar —
 * strictly the clean glass icon bar with smooth hover tooltip, no center dock text).
 */
export const GlassDock = React.forwardRef<HTMLDivElement, GlassDockProps>(
  ({ items, className, dockClassName, inverted = false, ...props }, ref) => {
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
    const [direction, setDirection] = useState(0);

    const handleMouseEnter = (index: number) => {
      if (hoveredIndex !== null && index !== hoveredIndex) {
        setDirection(index > hoveredIndex ? 1 : -1);
      }
      setHoveredIndex(index);
    };

    return (
      <div ref={ref} className={cn('relative w-max', className)} {...props}>
        <nav
          aria-label="Contact links"
          className={cn(
            'relative flex items-center justify-center gap-5 rounded-[22px] border px-7 py-3.5 backdrop-blur-xl shadow-2xl transition-colors duration-300',
            inverted
              ? 'border-black/15 bg-white/85 text-[#09090b]'
              : 'border-white/15 bg-[#070709]/85 text-white',
            dockClassName,
          )}
          onMouseLeave={() => {
            setHoveredIndex(null);
            setDirection(0);
          }}
        >
          <AnimatePresence>
            {hoveredIndex !== null && items[hoveredIndex] && (
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 8 }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  y: 0,
                }}
                exit={{ opacity: 0, scale: 0.92, y: 8 }}
                transition={{ type: 'spring', stiffness: 260, damping: 24 }}
                className="pointer-events-none absolute -top-12 left-1/2 z-30 -translate-x-1/2"
              >
                <div
                  className={cn(
                    'flex min-w-[96px] items-center justify-center overflow-hidden rounded-lg border px-3.5 py-1.5 shadow-lg',
                    inverted
                      ? 'border-black/15 bg-[#09090b] text-white'
                      : 'border-white/20 bg-white text-[#09090b]',
                  )}
                >
                  <AnimatePresence mode="popLayout" custom={direction}>
                    <motion.span
                      key={items[hoveredIndex].title}
                      custom={direction}
                      initial={{
                        x: direction > 0 ? 18 : -18,
                        opacity: 0,
                      }}
                      animate={{
                        x: 0,
                        opacity: 1,
                      }}
                      exit={{
                        x: direction > 0 ? -18 : 18,
                        opacity: 0,
                      }}
                      transition={{ duration: 0.18, ease: 'easeOut' }}
                      className="whitespace-nowrap text-[12px] font-medium tracking-wide"
                    >
                      {items[hoveredIndex].title}
                    </motion.span>
                  </AnimatePresence>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {items.map((item, index) => {
            const Icon = item.icon;
            const isHovered = hoveredIndex === index;

            const iconNode = (
              <motion.span
                whileTap={{ scale: 0.92 }}
                animate={{
                  scale: isHovered ? 1.14 : 1,
                  y: isHovered ? -2 : 0,
                }}
                transition={{ type: 'spring', stiffness: 320, damping: 22 }}
                className="flex h-10 w-10 items-center justify-center"
              >
                <Icon
                  className={cn(
                    'h-[22px] w-[22px] transition-colors duration-200',
                    inverted
                      ? isHovered
                        ? 'text-black'
                        : 'text-black/60'
                      : isHovered
                        ? 'text-white'
                        : 'text-white/65',
                  )}
                />
              </motion.span>
            );

            const sharedClass = cn(
              'relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl transition-colors focus-visible:outline-2 focus-visible:outline-offset-2',
              inverted ? 'focus-visible:outline-black' : 'focus-visible:outline-white',
            );

            if (item.href) {
              return (
                <a
                  key={item.title}
                  href={item.href}
                  target={item.external ? '_blank' : undefined}
                  rel={item.external ? 'noopener noreferrer' : undefined}
                  aria-label={item.ariaLabel ?? item.title}
                  onMouseEnter={() => handleMouseEnter(index)}
                  onFocus={() => handleMouseEnter(index)}
                  onBlur={() => setHoveredIndex(null)}
                  onClick={item.onClick}
                  className={sharedClass}
                >
                  {iconNode}
                </a>
              );
            }

            return (
              <button
                key={item.title}
                type="button"
                aria-label={item.ariaLabel ?? item.title}
                onMouseEnter={() => handleMouseEnter(index)}
                onFocus={() => handleMouseEnter(index)}
                onBlur={() => setHoveredIndex(null)}
                onClick={item.onClick}
                className={sharedClass}
              >
                {iconNode}
              </button>
            );
          })}
        </nav>
      </div>
    );
  },
);

GlassDock.displayName = 'GlassDock';

export default GlassDock;
