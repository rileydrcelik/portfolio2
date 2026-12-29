'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { ChevronDownIcon, HomeIcon, PaintBrushIcon, CameraIcon, MusicalNoteIcon, CodeBracketIcon, ShoppingBagIcon } from '@heroicons/react/24/outline';
import Image from 'next/image';
import Link from 'next/link';
import { Tooltip } from '@chakra-ui/react';
import GlassTooltipLabel from '@/components/ui/GlassTooltipLabel';
import { getPosts, getSplashText, Post } from '@/lib/api';
import { pick } from '@/lib/pick';
import { HERO_TONE_STYLES } from '@/lib/useHeroTone';

const SITE_TITLE = 'riley drcelik';
const MAX_SLIDES = 20;

const SLIDES_CACHE_KEY = 'splash_slides';
const LINES_CACHE_KEY = 'splash_lines';
const LAST_SLIDE_KEY = 'splash_last_slide';
const LAST_LINE_KEY = 'splash_last_line';

interface Slide {
  id: string;
  url: string;
  /** Small version to show until `url` loads, for images that are slow to. */
  preview: string | null;
  alt: string;
  link: string | null;
}

const isHttpUrl = (value: string) => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/** The slide for a featured post; null when it has no image. */
const toSlide = (post: Post): Slide | null => {
  // For text posts content_url holds the text itself, which isn't a URL.
  const candidates = [post.splash_image_url, post.content_url, post.thumbnail_url]
    .map((value) => value?.trim() ?? '')
    .filter((value) => !/\s/.test(value) && isHttpUrl(value));
  if (!candidates.length) return null;

  // Old uploads are raw PNGs of 20 MB and up, so those go through a route that
  // shrinks them. Newer ones are already compressed.
  const original = candidates[0];
  const isRaw = /\.png$/i.test(original);
  const url = isRaw ? `/api/splash-image?url=${encodeURIComponent(original)}` : original;
  const preview = (isRaw && candidates.find((value) => !/\.png$/i.test(value))) || null;
  const link = post.slug && post.category && post.album
    ? `/${[post.category, post.album, post.slug].map(encodeURIComponent).join('/')}`
    : null;
  return { id: post.id, url, preview, alt: post.title || 'Splash', link };
};

const slideKey = (slide: Slide) => slide.id;
const lineKey = (line: string) => line;

const readCache = <T,>(key: string): T[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const writeCache = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked; the splash just loads from the network.
  }
};

export default function SplashSection() {
  const [scrollY, setScrollY] = useState(0);
  const [windowHeight, setWindowHeight] = useState(0);
  const [titleVisible, setTitleVisible] = useState(false);
  // Picked at random on each load.
  const [slide, setSlide] = useState<Slide | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const splashRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setWindowHeight(window.innerHeight);

    // Trigger title fade-in after a brief delay
    setTimeout(() => {
      setTitleVisible(true);
    }, 300);

    let ticking = false;

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrollY(window.scrollY);
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Pick from the cached images and text at once, then refresh both lists.
  useEffect(() => {
    const lastSlide = readCache<string>(LAST_SLIDE_KEY)[0] ?? null;
    const lastLine = readCache<string>(LAST_LINE_KEY)[0] ?? null;
    const showSlides = (fresh: Slide[]) => setSlide((current) => pick(fresh, current, lastSlide, slideKey));
    const showLines = (fresh: string[]) => setLine((current) => pick(fresh, current, lastLine, lineKey));

    showSlides(readCache<Slide>(SLIDES_CACHE_KEY));
    showLines(readCache<string>(LINES_CACHE_KEY));

    getPosts({ is_major: true, limit: MAX_SLIDES })
      .then((posts) => {
        const fresh = posts.map(toSlide).filter((slide): slide is Slide => slide !== null);
        showSlides(fresh);
        writeCache(SLIDES_CACHE_KEY, fresh);
      })
      .catch((error) => console.error('[SplashSection] Failed to fetch featured posts:', error));

    getSplashText()
      .then((fresh) => {
        showLines(fresh);
        writeCache(LINES_CACHE_KEY, fresh);
      })
      .catch((error) => console.error('[SplashSection] Failed to fetch splash text:', error));
  }, []);

  // Remember what was shown, so the next load shows something else.
  useEffect(() => {
    if (slide) writeCache(LAST_SLIDE_KEY, [slideKey(slide)]);
  }, [slide]);
  useEffect(() => {
    if (line) writeCache(LAST_LINE_KEY, [lineKey(line)]);
  }, [line]);

  // Always white. useHeroTone can sample the image and flip to dark text, but
  // that is switched off for now.
  const toneStyles = HERO_TONE_STYLES.light;

  // Smooth fade out starting from 50% scroll through the splash
  const fadeStart = windowHeight * 0.5; // Start fading at 50% through viewport
  const fadeEnd = windowHeight * 1.0; // Fully faded at end of viewport
  const fadeOut = windowHeight > 0 ? Math.max(0, Math.min(1, (fadeEnd - scrollY) / (fadeEnd - fadeStart))) : 1;

  // Sidebar collapse, 0 (open) to 1 (closed) over the first 70% of the splash.
  // Eased at both ends, and sprung so it glides after the scroll position
  // instead of jumping with every wheel tick.
  const reduceMotion = useReducedMotion();
  const { scrollY: scrollPosition } = useScroll();
  const collapseTarget = useTransform(scrollPosition, (y) => {
    if (typeof window === 'undefined') return 0;
    const t = Math.max(0, Math.min(1, y / (window.innerHeight * 0.7)));
    return t * t * (3 - 2 * t);
  });
  const collapseSpring = useSpring(collapseTarget, { stiffness: 120, damping: 22, restDelta: 0.001 });
  const collapse = reduceMotion ? collapseTarget : collapseSpring;
  const sidebarOpacity = useTransform(collapse, [0, 1], [1, 0]);
  const topSidebarY = useTransform(collapse, [0, 1], [0, 240]);
  const bottomSidebarY = useTransform(collapse, [0, 1], [0, -96]);

  // Title opacity: fade in on mount, then fade out on scroll
  const titleOpacity = titleVisible ? fadeOut : 0;

  // Scroll indicator fades out faster - starts fading immediately on scroll
  const scrollIndicatorOpacity = windowHeight > 0 ? Math.max(0, Math.min(1, (windowHeight * 0.3 - scrollY) / (windowHeight * 0.3))) : 1;

  const scrollPastSplash = () => {
    if (!splashRef.current) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: window.scrollY + splashRef.current.getBoundingClientRect().bottom,
      behavior: reduceMotion ? 'auto' : 'smooth',
    });
  };

  // Reveal a slow image while it is still downloading, not only once it's done.
  useEffect(() => {
    if (!slide) return;
    const timer = setTimeout(() => setLoadedUrl(slide.url), 150);
    return () => clearTimeout(timer);
  }, [slide]);

  // Last Updated Date logic
  const [lastUpdated, setLastUpdated] = useState<string>('');

  useEffect(() => {
    // 1. Check cache first for instant load
    // We try to verify if there's a stored date
    const cachedDate = localStorage.getItem('splash_last_updated_mdy');
    if (cachedDate) {
      setLastUpdated(cachedDate);
    }

    // 2. Fetch fresh data
    const fetchLastUpdated = async () => {
      try {
        const posts = await getPosts({ limit: 1, sort_by: 'updated_at' });
        if (posts.length > 0) {
          const dateObj = new Date(posts[0].updated_at || posts[0].date);
          const formattedDate = dateObj.toLocaleDateString('en-US', {
            month: '2-digit',
            day: '2-digit',
            year: '2-digit'
          });

          setLastUpdated(formattedDate);
          localStorage.setItem('splash_last_updated_mdy', formattedDate);
        }
      } catch (error) {
        console.error('[SplashSection] Failed to fetch last updated:', error);
      }
    };

    fetchLastUpdated();
  }, []);

  const image = slide && (
    <>
      {slide.preview && (
        <Image src={slide.preview} alt={slide.alt} fill className="object-cover select-none" priority draggable={false} />
      )}
      <Image
        src={slide.url}
        // The preview already carries the alt text.
        alt={slide.preview ? '' : slide.alt}
        fill
        className="object-cover select-none"
        priority
        quality={90}
        draggable={false}
        onLoad={() => setLoadedUrl(slide.url)}
        onError={(event) => {
          // Leave the preview showing, without a broken-image icon over it.
          if (slide.preview) event.currentTarget.style.visibility = 'hidden';
        }}
      />
    </>
  );

  const heading = (
    <>
      <h1 className={`text-5xl sm:text-6xl md:text-8xl font-serif mb-1 select-none leading-tight transition-all duration-300 ${toneStyles.title} ${toneStyles.titleHover}`}>
        {SITE_TITLE}
      </h1>
      {/* One line tall whatever the text, so the title never shifts. Longer
          text wraps and hangs below. */}
      <div className="relative h-7 md:h-8">
        {line && (
          <motion.p
            key={line}
            className={`absolute left-0 top-0 w-max max-w-[min(56rem,calc(100vw-2rem))] text-xl md:text-2xl font-serif select-none ${toneStyles.description} ${toneStyles.descriptionHover}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.6, ease: 'easeInOut' }}
          >
            {line}
          </motion.p>
        )}
      </div>
    </>
  );

  return (
    <>
      {/* Date of the last update */}
      <div
        className="absolute left-6 top-6 z-40 pointer-events-none"
        style={{
          opacity: fadeOut,
          willChange: 'opacity'
        }}
      >
        <p className="text-[10px] text-white/40 tracking-[0.2em] font-medium">
          {lastUpdated && `updated: ${lastUpdated}`}
        </p>
      </div>

      {/* No backdrop blur on these: under the fading parents browsers apply it
          only some of the time, so it flashed on load and then dropped out. */}
      {/* Top Splash Sidebar - first 3 icons */}
      <div
        className="absolute left-0 top-0 h-full w-full pointer-events-none z-50"
        style={{
          opacity: fadeOut,
          transition: 'opacity 0.4s ease-out',
          willChange: 'opacity'
        }}
      >
        <motion.div
          className="absolute left-4 top-[calc(50%-15rem)] w-16"
          initial={{ y: 240, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 1.2, ease: [0.04, 0.62, 0.23, 0.98] }}
        >
          <motion.div
            className="flex flex-col items-center px-2 pb-4 pt-6 text-white rounded-t-2xl pointer-events-auto"
            style={{
              gap: '1.5rem',
              background: 'linear-gradient(180deg, rgba(255, 255, 255, 0.175) 0%, rgba(255, 255, 255, 0) 100%)',
              y: topSidebarY,
              opacity: sidebarOpacity
            }}
          >
            <Tooltip
              placement="right"
              hasArrow={false}
              offset={[0, 20]}
              bg="transparent"
              p={0}
              label={<GlassTooltipLabel text="Home" />}
            >
              <Link href="/"><HomeIcon className="w-6 h-6 text-white/70 hover:text-white transition-colors cursor-pointer" /></Link>
            </Tooltip>
            <Tooltip
              placement="right"
              hasArrow={false}
              offset={[0, 20]}
              bg="transparent"
              p={0}
              label={<GlassTooltipLabel text="Art" />}
            >
              <Link href="/art"><PaintBrushIcon className="w-6 h-6 text-white/70 hover:text-white transition-colors cursor-pointer" /></Link>
            </Tooltip>
            <Tooltip
              placement="right"
              hasArrow={false}
              offset={[0, 20]}
              bg="transparent"
              p={0}
              label={<GlassTooltipLabel text="Photography" />}
            >
              <Link href="/photo"><CameraIcon className="w-6 h-6 text-white/70 hover:text-white transition-colors cursor-pointer" /></Link>
            </Tooltip>
          </motion.div>
        </motion.div>
      </div>

      {/* Bottom Splash Sidebar - last 3 icons */}
      <div
        className="absolute left-0 top-0 h-full w-full pointer-events-none z-50"
        style={{
          opacity: fadeOut,
          transition: 'opacity 0.4s ease-out',
          willChange: 'opacity'
        }}
      >
        <motion.div
          className="absolute left-4 top-[calc(50%+6rem)] w-16"
          initial={{ y: -96, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 1.2, delay: 0.1, ease: [0.04, 0.62, 0.23, 0.98] }}
        >
          <motion.div
            className="flex flex-col items-center px-2 pt-4 pb-6 text-white rounded-b-2xl pointer-events-auto"
            style={{
              gap: '1.5rem',
              background: 'linear-gradient(0deg, rgba(255, 255, 255, 0.175) 0%, rgba(255, 255, 255, 0) 100%)',
              y: bottomSidebarY,
              opacity: sidebarOpacity
            }}
          >
            <Tooltip
              placement="right"
              hasArrow={false}
              offset={[0, 20]}
              bg="transparent"
              p={0}
              label={<GlassTooltipLabel text="Music" />}
            >
              <Link href="/music"><MusicalNoteIcon className="w-6 h-6 text-white/70 hover:text-white transition-colors cursor-pointer" /></Link>
            </Tooltip>
            <Tooltip
              placement="right"
              hasArrow={false}
              offset={[0, 20]}
              bg="transparent"
              p={0}
              label={<GlassTooltipLabel text="Projects" />}
            >
              <Link href="/projects"><CodeBracketIcon className="w-6 h-6 text-white/70 hover:text-white transition-colors cursor-pointer" /></Link>
            </Tooltip>
            <Tooltip
              placement="right"
              hasArrow={false}
              offset={[0, 20]}
              bg="transparent"
              p={0}
              label={<GlassTooltipLabel text="Shop" />}
            >
              <Link href="/shop"><ShoppingBagIcon className="w-6 h-6 text-white/70 hover:text-white transition-colors cursor-pointer" /></Link>
            </Tooltip>
          </motion.div>
        </motion.div>
      </div>

      <div ref={splashRef} className="relative h-screen w-full overflow-hidden pointer-events-none">
        {/* Background Image */}
        <div
          className="absolute inset-0 z-0 pointer-events-none"
          style={{
            opacity: fadeOut,
            transition: 'opacity 0.4s ease-out',
            willChange: 'opacity'
          }}
        >
          <div className="absolute inset-0 bg-black" />
          {slide && (
            <motion.div
              key={slide.url}
              className="absolute inset-0 pointer-events-auto"
              initial={{ opacity: 0 }}
              animate={{ opacity: loadedUrl === slide.url ? 1 : 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            >
              {slide.link ? (
                <Link href={slide.link} className="block relative w-full h-full cursor-pointer">{image}</Link>
              ) : image}
            </motion.div>
          )}

          {/* Gradient Overlay for better text readability */}
          <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/60 pointer-events-none" />

          {/* Left gradient so the sidebar, date and title read over bright images */}
          <div className="absolute inset-y-0 left-0 w-3/5 md:w-2/5 bg-gradient-to-r from-black/50 via-black/20 to-transparent pointer-events-none" />

          {/* Bottom fade-out gradient for smooth transition */}
          <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-t from-black via-black/50 to-transparent pointer-events-none" />
        </div>

        {/* Content Overlay - Title positioned to break the sidebar */}
        <div className="absolute left-0 top-1/2 transform -translate-y-1/2 z-50 px-4 pointer-events-auto">
          <div
            className="max-w-4xl"
            style={{
              opacity: titleOpacity,
              transition: 'opacity 0.4s ease-out',
              willChange: 'opacity'
            }}
          >
            {slide?.link ? (
              <Link href={slide.link} className="block group">{heading}</Link>
            ) : heading}
          </div>
        </div>

        {/* Scroll Indicator - jumps past the splash. Hidden once faded out, so
            it can't catch clicks meant for the feed underneath. */}
        <motion.button
          type="button"
          aria-label="Scroll down"
          onClick={scrollPastSplash}
          className="fixed bottom-16 left-1/2 transform -translate-x-1/2 z-20 flex flex-col items-center pointer-events-auto cursor-pointer"
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: scrollIndicatorOpacity, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          style={{ willChange: 'opacity', visibility: scrollIndicatorOpacity > 0 ? 'visible' : 'hidden' }}
        >
          <span className="text-white text-sm font-medium mb-2 select-none">scroll</span>
          <motion.div
            animate={{ y: [0, 10, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
            className="flex flex-col items-center"
          >
            <ChevronDownIcon className="w-6 h-6 text-white" />
            <ChevronDownIcon className="w-6 h-6 text-white -mt-4" />
          </motion.div>
        </motion.button>
      </div >
    </>
  );
}

