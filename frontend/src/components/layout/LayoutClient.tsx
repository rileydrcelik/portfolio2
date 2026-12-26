'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { AnimatePresence } from 'framer-motion';
import SideBar from './SideBar';
import ContentWrapper from './ContentWrapper';

interface LayoutClientProps {
  children: React.ReactNode;
}

export default function LayoutClient({ children }: LayoutClientProps) {
  const pathname = usePathname();
  const isHomePage = pathname === '/';

  // Feeds run underneath the floating sidebar. These pages are forms and text,
  // so they keep clear of it.
  const clearSidebar = ['/login', '/admin', '/shop/success'].includes(pathname);

  // Initialize based on page type - hide on home page initially
  const [showSidebar, setShowSidebar] = useState(!isHomePage);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      frame = 0;
      // On the home page, wait until the splash is 80% gone.
      setShowSidebar(!isHomePage || window.scrollY >= window.innerHeight * 0.8);
    };
    const handleScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.cancelAnimationFrame(frame);
    };
  }, [isHomePage]);

  return (
    <div className="min-h-screen bg-black">
      <AnimatePresence>{showSidebar && <SideBar fade={!clearSidebar} />}</AnimatePresence>

      {/* Content */}
      <ContentWrapper>
        <div className={`pb-24 md:pb-0 ${clearSidebar ? 'md:pl-24' : ''}`}>
          {children}
        </div>
      </ContentWrapper>
    </div>
  );
}

