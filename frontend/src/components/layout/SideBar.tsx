'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Tooltip } from '@chakra-ui/react';
import {
  HomeIcon,
  PaintBrushIcon,
  CameraIcon,
  MusicalNoteIcon,
  CodeBracketIcon,
  ShoppingBagIcon,
} from '@heroicons/react/24/outline';

import GlassTooltipLabel from '../ui/GlassTooltipLabel';

interface NavigationItem {
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
}

const items: NavigationItem[] = [
  { name: 'Home', icon: HomeIcon, href: '/' },
  { name: 'Art', icon: PaintBrushIcon, href: '/art' },
  { name: 'Photography', icon: CameraIcon, href: '/photo' },
  { name: 'Music', icon: MusicalNoteIcon, href: '/music' },
  { name: 'Projects', icon: CodeBracketIcon, href: '/projects' },
  { name: 'Shop', icon: ShoppingBagIcon, href: '/shop' },
];

const FADES = [
  'inset-x-0 bottom-0 h-40 bg-gradient-to-t from-black/80 via-black/40 to-transparent',
  'hidden md:block left-0 top-1/2 -translate-y-1/2 h-[32rem] max-h-[calc(100dvh-16rem)] w-48 bg-gradient-to-r from-black/70 via-black/30 to-transparent [mask-image:linear-gradient(to_bottom,transparent,black_25%,black_75%,transparent)]',
];

/**
 * The site's navigation, floating over the page: a bar along the bottom on
 * mobile, a column at the left edge on desktop. It takes no layout space. The
 * glass is dark so the icons stay readable over bright photos.
 */
export default function SideBar({ fade = true }: { fade?: boolean }) {
  return (
    <>
      {/* Shadows between the page and the bar: up from the bottom edge, and on
          desktop also in from the left, where it stays clear of the page title. */}
      {fade && FADES.map((className) => (
        <motion.div
          key={className}
          aria-hidden
          className={`fixed z-30 pointer-events-none ${className}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: 'easeOut' }}
        />
      ))}
      <motion.nav
        aria-label="Main"
        className="fixed z-40 inset-x-4 bottom-4 md:right-auto md:bottom-auto md:top-1/2 md:-translate-y-1/2 md:w-16 md:max-h-[calc(100dvh-2rem)] md:overflow-y-auto [&::-webkit-scrollbar]:hidden [scrollbar-width:none] rounded-2xl floating-glass"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4, ease: 'easeOut' }}
      >
        <ul className="flex md:flex-col p-2">
          {items.map((item) => (
            <li key={item.href} className="flex-1 md:flex-none">
              <Tooltip
                placement="right"
                hasArrow={false}
                offset={[0, 20]}
                bg="transparent"
                p={0}
                label={<GlassTooltipLabel text={item.name} />}
              >
                <Link
                  href={item.href}
                  aria-label={item.name}
                  className="flex items-center justify-center py-3 rounded-lg text-white/70 hover:text-white transition-colors"
                >
                  <item.icon className="w-6 h-6 flex-shrink-0" />
                </Link>
              </Tooltip>
            </li>
          ))}
        </ul>
      </motion.nav>
    </>
  );
}
