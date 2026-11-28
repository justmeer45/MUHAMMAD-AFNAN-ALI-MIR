import { useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import { Autoplay, EffectCoverflow, Navigation, Pagination } from 'swiper/modules';
import { Swiper, SwiperSlide } from 'swiper/react';
import 'swiper/css';
import 'swiper/css/effect-coverflow';
import 'swiper/css/pagination';
import 'swiper/css/navigation';
import 'swiper/css/effect-cards';

import { cn } from '../lib/utils';

export interface CatPhotoItem {
  src: string;
  alt: string;
}

export const CAT_PHOTOS: CatPhotoItem[] = [
  {
    src: '/assets/aistudio/image_9d03ff09.png',
    alt: 'Fluffy white heterochromia cat sitting on desk in front of gaming monitor and keyboard',
  },
  {
    src: '/assets/aistudio/image_192a378a.png',
    alt: 'White cat curled up on a patterned blanket in warm afternoon sunlight',
  },
  {
    src: '/assets/aistudio/image_335ce795.png',
    alt: 'White Persian cat with one amber eye and one blue eye lounging on tiled floor',
  },
  {
    src: '/assets/aistudio/image_eff706a5.png',
    alt: 'Fluffy white cat lying belly-up on the bed with paws tucked in the air',
  },
  {
    src: '/assets/aistudio/image_29027a53.png',
    alt: 'White cat sleeping curled on a plush rug covering its eyes with a paw',
  },
  {
    src: '/assets/aistudio/image_e658023c.png',
    alt: 'White cat perched next to glowing RGB PC fans looking across the room',
  },
  {
    src: '/assets/aistudio/image_ad720d15.png',
    alt: 'Fluffy white cat napping peacefully stretched out under a table',
  },
  {
    src: '/assets/aistudio/image_101375c0.png',
    alt: 'Fluffy white kitten sitting upright beside a folded purple fleece blanket',
  },
  {
    src: '/assets/aistudio/image_145e35eb.png',
    alt: 'White cat fast asleep upside down with a fluffy tail fanned across the blanket',
  },
  {
    src: '/assets/aistudio/image_ef50f4d4.png',
    alt: 'Extreme close-up of pink nose and soft white fur while tucked asleep',
  },
  {
    src: '/assets/aistudio/image_e89d524d.png',
    alt: 'Close portrait of white Persian cat with blue and amber eyes resting on floor',
  },
  {
    src: '/assets/aistudio/image_d2f053b6.png',
    alt: 'White cat curled in a deep nap on a soft shaggy rug',
  },
  {
    src: '/assets/aistudio/image_10e7c22d.png',
    alt: 'White Persian cat resting on patterned bedding looking curiously to the side',
  },
  {
    src: '/assets/aistudio/image_31984823.png',
    alt: 'Wide hallway shot of white Persian cat lounging on glossy floor tiles',
  },
  {
    src: '/assets/aistudio/image_933fcc17.png',
    alt: 'White cat stretched belly-up along the bedroom wall on a purple blanket',
  },
];

export interface Carousel003Props {
  images: CatPhotoItem[];
  className?: string;
  showPagination?: boolean;
  showNavigation?: boolean;
  loop?: boolean;
  autoplay?: boolean;
  spaceBetween?: number;
  inverted?: boolean;
  onActiveIndexChange?: (index: number) => void;
}

export const Carousel_003 = ({
  images,
  className,
  showPagination = false,
  showNavigation = false,
  loop = true,
  autoplay = false,
  spaceBetween = 0,
  inverted = false,
  onActiveIndexChange,
}: Carousel003Props) => {
  const bulletColor = inverted ? '#09090b' : '#ffffff';
  const slideBorder = inverted ? 'rgba(9, 9, 11, 0.14)' : 'rgba(255, 255, 255, 0.14)';

  const css = `
  .Carousal_003 {
    width: 100%;
    height: 390px;
    padding-top: 12px !important;
    padding-bottom: 54px !important;
  }

  .Carousal_003 .swiper-slide {
    background-position: center;
    background-size: cover;
    width: 300px;
    border-radius: 14px;
    overflow: hidden;
    border: 1px solid ${slideBorder};
  }

  @media (max-width: 640px) {
    .Carousal_003 {
      height: 340px;
    }
    .Carousal_003 .swiper-slide {
      width: 248px;
    }
  }

  .Carousal_003 .swiper-pagination-bullet {
    background-color: ${bulletColor} !important;
    opacity: 0.28;
    transition: opacity 0.2s ease, transform 0.2s ease;
  }

  .Carousal_003 .swiper-pagination-bullet-active {
    opacity: 1 !important;
    transform: scale(1.15);
  }

  .Carousal_003 .swiper-button-next,
  .Carousal_003 .swiper-button-prev {
    color: ${bulletColor};
    width: 40px;
    height: 40px;
    border-radius: 9999px;
    background: ${inverted ? 'rgba(255, 255, 255, 0.85)' : 'rgba(15, 15, 18, 0.78)'};
    border: 1px solid ${inverted ? 'rgba(9, 9, 11, 0.16)' : 'rgba(255, 255, 255, 0.18)'};
    backdrop-filter: blur(8px);
    top: calc(50% - 20px);
    transition: transform 0.2s ease, background-color 0.2s ease;
  }

  .Carousal_003 .swiper-button-next:hover,
  .Carousal_003 .swiper-button-prev:hover {
    transform: scale(1.06);
  }

  .Carousal_003 .swiper-button-next::after,
  .Carousal_003 .swiper-button-prev::after,
  .Carousal_003 .swiper-navigation-icon {
    display: none !important;
  }
`;

  return (
    <motion.div
      initial={{ opacity: 0, translateY: 20 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{
        duration: 0.3,
        delay: 0.2,
      }}
      className={cn('relative w-full max-w-4xl px-5', className)}
    >
      <style>{css}</style>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
        className="w-full"
      >
        <Swiper
          spaceBetween={spaceBetween}
          autoplay={
            autoplay
              ? {
                  delay: 1500,
                  disableOnInteraction: true,
                }
              : false
          }
          effect="coverflow"
          grabCursor={true}
          slidesPerView="auto"
          centeredSlides={true}
          loop={loop}
          coverflowEffect={{
            rotate: 40,
            stretch: 0,
            depth: 100,
            modifier: 1,
            slideShadows: true,
          }}
          pagination={
            showPagination
              ? {
                  clickable: true,
                }
              : false
          }
          navigation={
            showNavigation
              ? {
                  nextEl: '.cat-swiper-next',
                  prevEl: '.cat-swiper-prev',
                }
              : false
          }
          onSlideChange={(swiper) => {
            onActiveIndexChange?.(swiper.realIndex);
          }}
          className="Carousal_003"
          modules={[EffectCoverflow, Autoplay, Pagination, Navigation]}
        >
          {images.map((image, index) => (
            <SwiperSlide key={image.src} className="">
              <img
                className="h-full w-full object-cover object-center select-none"
                src={image.src}
                alt={image.alt}
                loading={index < 4 ? 'eager' : 'lazy'}
                draggable={false}
              />
            </SwiperSlide>
          ))}
          {showNavigation && (
            <>
              <button
                type="button"
                aria-label="Previous cat photo"
                className="cat-swiper-prev swiper-button-prev after:hidden flex items-center justify-center cursor-pointer"
              >
                <ChevronLeftIcon
                  className={cn('h-5 w-5', inverted ? 'text-[#09090b]' : 'text-white')}
                />
              </button>
              <button
                type="button"
                aria-label="Next cat photo"
                className="cat-swiper-next swiper-button-next after:hidden flex items-center justify-center cursor-pointer"
              >
                <ChevronRightIcon
                  className={cn('h-5 w-5', inverted ? 'text-[#09090b]' : 'text-white')}
                />
              </button>
            </>
          )}
        </Swiper>
      </motion.div>
    </motion.div>
  );
};

export interface Skiper49Props {
  inverted?: boolean;
}

export const Skiper49 = ({ inverted = false }: Skiper49Props) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const mutedText = inverted ? 'text-black/55' : 'text-white/55';
  const bodyText = inverted ? 'text-black/80' : 'text-white/80';

  const formattedIndex = String(activeIndex + 1).padStart(2, '0');
  const formattedTotal = String(CAT_PHOTOS.length).padStart(2, '0');

  return (
    <div
      data-testid="my-cat-gallery"
      className="relative z-10 flex w-full flex-col items-center justify-center overflow-hidden px-4 py-12"
    >
      <div className="mb-8 max-w-xl text-center select-text">
        <p
          className={`font-mono text-xs uppercase tracking-[0.26em] ${mutedText}`}
          style={{ fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}
        >
          02 · MY CAT
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">My Cat</h1>
        <p className={`mt-3 text-base font-light tracking-tight sm:text-lg ${bodyText}`}>
          Chief supervisor of every late-night coding and sketching session.
        </p>
      </div>

      <Carousel_003
        images={CAT_PHOTOS}
        showPagination
        showNavigation
        loop
        inverted={inverted}
        onActiveIndexChange={setActiveIndex}
      />

      <p
        className={`mt-2 font-mono text-[11px] uppercase tracking-[0.24em] ${mutedText}`}
        style={{
          fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {formattedIndex} / {formattedTotal} · DRAG OR SWIPE
      </p>
    </div>
  );
};

export default Skiper49;
