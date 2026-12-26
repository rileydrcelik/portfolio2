'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import { ChevronDownIcon, HomeIcon, PaintBrushIcon, CameraIcon, MusicalNoteIcon, CodeBracketIcon, ShoppingBagIcon } from '@heroicons/react/24/outline';
import Image from 'next/image';
import Link from 'next/link';
import { Tooltip } from '@chakra-ui/react';
import GlassTooltipLabel from '@/components/ui/GlassTooltipLabel';
import { getPosts, Post } from '@/lib/api';
import { HERO_TONE_STYLES } from '@/lib/useHeroTone';

export default function SplashSection() {
  const [scrollY, setScrollY] = useState(0);
  const [windowHeight, setWindowHeight] = useState(0);
  const [titleVisible, setTitleVisible] = useState(false);
  const [featuredPost, setFeaturedPost] = useState<Post | null>(null);
  const [isLoadingPost, setIsLoadingPost] = useState(true);
  const [imageLoaded, setImageLoaded] = useState(false);
  const splashRef = useRef<HTMLDivElement | null>(null);
  const titleBlockRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    const fetchFeatured = async () => {
      try {
        // 1. Check cache first for instant load
        const cached = localStorage.getItem('splash_featured_post');
        if (cached) {
          try {
            const parsed = JSON.parse(cached);
            setFeaturedPost(parsed);
            setIsLoadingPost(false); // Show cached content immediately
          } catch (e) {
            console.error('[SplashSection] Failed to parse cached post:', e);
          }
        }

        // 2. Fetch fresh data in background
        const posts = await getPosts({ is_major: true, limit: 1 });

        if (posts.length > 0) {
          const newPost = posts[0];
          setFeaturedPost(newPost);
          // Update cache
          localStorage.setItem('splash_featured_post', JSON.stringify(newPost));
        } else {
          // Nothing is featured any more; don't keep showing a stale cached post
          localStorage.removeItem('splash_featured_post');
          setFeaturedPost(null);
        }
      } catch (error) {
        console.error('[SplashSection] Failed to fetch featured post:', error);
        // Keep showing cached version if available, otherwise null
        if (!localStorage.getItem('splash_featured_post')) {
          setFeaturedPost(null);
        }
      } finally {
        setIsLoadingPost(false);
      }
    };

    fetchFeatured();
  }, []);

  const featuredImageUrl = useMemo(() => {
    if (!featuredPost) return null;
    const content = featuredPost.content_url?.trim() ?? '';
    const thumb = featuredPost.thumbnail_url?.trim() ?? '';
    const splash = featuredPost.splash_image_url?.trim() ?? '';

    const looksLikeMarkdown = content.includes('\n') || content.includes('#') || content.includes('![');
    const isValidUrl = (value: string) => {
      if (!value) return false;
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch (err) {
        return false;
      }
    };

    if (isValidUrl(splash)) {
      return splash;
    }

    if (!looksLikeMarkdown && isValidUrl(content)) {
      return content;
    }

    if (isValidUrl(thumb)) {
      return thumb;
    }

    return null;
  }, [featuredPost]);

  const postLink = useMemo(() => {
    if (!featuredPost?.slug || !featuredPost?.category || !featuredPost?.album) return null;
    return `/${encodeURIComponent(featuredPost.category)}/${encodeURIComponent(featuredPost.album)}/${encodeURIComponent(featuredPost.slug)}`;
  }, [featuredPost]);

  // No title while the featured post is loading; the site name if none is featured.
  const splashTitle = featuredPost?.title || (isLoadingPost ? '' : 'Riley Drcelik');
  const splashDescription = featuredPost?.description?.trim() ?? '';

  useEffect(() => {
    setImageLoaded(false);
  }, [featuredImageUrl]);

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

  // Fallback: If image url is set but loaded state is stuck false for too long, force it.
  // This handles cases where onLoadingComplete might have missed or race conditions.
  useEffect(() => {
    if (featuredImageUrl && !imageLoaded) {
      const timer = setTimeout(() => {
        setImageLoaded(true);
      }, 150); // Short timeout to prevent long blank screen
      return () => clearTimeout(timer);
    }
  }, [featuredImageUrl, imageLoaded]);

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
          {featuredImageUrl && (
            <motion.div
              className="absolute inset-0 pointer-events-auto"
              initial={{ opacity: 0 }}
              animate={{ opacity: imageLoaded ? 1 : 0 }}
              transition={{ duration: 0.6, ease: 'easeOut' }}
            >
              {postLink ? (
                <Link href={postLink} className="block relative w-full h-full cursor-pointer">
                  <Image
                    src={featuredImageUrl}
                    alt={featuredPost?.title ?? 'Splash'}
                    fill
                    className="object-cover select-none"
                    priority
                    quality={90}
                    draggable={false}
                    onLoadingComplete={() => {
                      setImageLoaded(true);
                    }}
                  />
                </Link>
              ) : (
                <Image
                  src={featuredImageUrl}
                  alt={featuredPost?.title ?? 'Splash'}
                  fill
                  className="object-cover select-none"
                  priority
                  quality={90}
                  draggable={false}
                  onLoadingComplete={() => {
                    setImageLoaded(true);
                  }}
                />
              )}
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
            ref={titleBlockRef}
            className="max-w-4xl"
            style={{
              opacity: titleOpacity,
              transition: 'opacity 0.4s ease-out',
              willChange: 'opacity'
            }}
          >
            {postLink ? (
              <Link href={postLink} className="block group">
                <h1 className={`text-5xl sm:text-6xl md:text-8xl font-serif mb-1 select-none leading-tight transition-all duration-300 ${toneStyles.title} ${toneStyles.titleHover}`}>
                  {splashTitle}
                </h1>
                {splashDescription && (
                  <p className={`text-xl md:text-2xl font-serif select-none transition-all duration-300 ${toneStyles.description} ${toneStyles.descriptionHover}`}>
                    {splashDescription}
                  </p>
                )}
              </Link>
            ) : (
              <>
                <h1 className={`text-5xl sm:text-6xl md:text-8xl font-serif mb-1 select-none leading-tight transition-all duration-300 ${toneStyles.title}`}>
                  {splashTitle}
                </h1>
                {splashDescription && (
                  <p className={`text-xl md:text-2xl font-serif select-none transition-all duration-300 ${toneStyles.description}`}>
                    {splashDescription}
                  </p>
                )}
              </>
            )}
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

