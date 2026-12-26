'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence, Reorder } from 'framer-motion';
import Link from 'next/link';

interface Album {
  id: string;
  name: string;
  count: number;
}

// Every entry in the album row, "all" and "favorites" included. The underline is
// always there, just transparent when inactive, so selecting one moves nothing.
const albumLinkClass = (isActive: boolean) =>
  `block shrink-0 whitespace-nowrap text-white hover:text-gray-300 transition-colors pb-1 border-b-2 ${isActive ? 'border-white' : 'border-transparent'}`;

interface SectionHeaderProps {
  title: string;
  totalCount: number;
  albums: Album[];
  activeAlbum: string;
  onAlbumChange: (albumId: string) => void;
  onAlbumsReorder?: (albums: Album[]) => void;
  /** The drag ended: the order last given to onAlbumsReorder is final. */
  onAlbumsReorderEnd?: () => void;
  canReorder?: boolean;
  categorySlug?: string;
}

export default function SectionHeader({
  title,
  totalCount,
  albums,
  activeAlbum,
  onAlbumChange,
  onAlbumsReorder,
  onAlbumsReorderEnd,
  canReorder = false,
  categorySlug,
}: SectionHeaderProps) {
  const isDragging = useRef(false);
  const router = useRouter();

  // Which ends of the album row have more to scroll to; those ends fade out.
  const albumRowRef = useRef<HTMLDivElement | null>(null);
  const [moreLeft, setMoreLeft] = useState(false);
  const [moreRight, setMoreRight] = useState(false);

  useEffect(() => {
    const row = albumRowRef.current;
    if (!row) return;
    const update = () => {
      setMoreLeft(row.scrollLeft > 1);
      setMoreRight(row.scrollLeft + row.clientWidth < row.scrollWidth - 1);
    };
    // The row resizes with the window, its children as the albums load.
    const observer = new ResizeObserver(update);
    observer.observe(row);
    Array.from(row.children).forEach((child) => observer.observe(child));
    row.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener('scroll', update);
    };
  }, [albums]);

  const albumRowMask = `linear-gradient(to right, ${moreLeft ? 'transparent' : 'black'}, black 5rem, black calc(100% - 5rem), ${moreRight ? 'transparent' : 'black'})`;

  // Separate favorites from draggable albums
  const favoritesAlbum = albums.find(a => a.id === 'favorites');
  const draggableAlbums = albums.filter(a => a.id !== 'favorites');

  const handleReorder = (newOrder: Album[]) => {
    if (onAlbumsReorder) {
      onAlbumsReorder(favoritesAlbum ? [favoritesAlbum, ...newOrder] : newOrder);
    }
  };

  // Get the active album info
  const activeAlbumInfo = albums.find(album => album.id === activeAlbum);
  const formatName = (value?: string | null) => {
    if (!value) return '';
    const trimmed = value.trim();
    if (!trimmed || trimmed.toLowerCase() === 'undefined') return '';
    if (trimmed === 'all') return 'all';
    return trimmed.replace(/[-_]/g, ' ');
  };
  const formattedAlbumName = formatName(activeAlbumInfo?.name || activeAlbumInfo?.id || activeAlbum);
  const formattedAlbumCount = activeAlbumInfo?.count ?? 0;

  return (
    <div className="pl-4 pr-4 py-8 bg-black">
      <div>
        {/* Main Title */}
        <div className="flex items-center gap-4 mb-4">
          <h1 className="text-4xl text-white">
            <span className="font-bold">{title}</span>
            <AnimatePresence mode="wait">
              <motion.span
                key={activeAlbum}
                className="font-normal text-2xl"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
              >
                {activeAlbum === 'all'
                  ? ` - ${totalCount} posts`
                  : formattedAlbumName
                    ? ` - ${formattedAlbumName} - ${formattedAlbumCount} posts`
                    : ` - ${formattedAlbumCount} posts`}
              </motion.span>
            </AnimatePresence>
          </h1>
        </div>

        {/* Album Filter Links - runs to both edges of the page */}
        <motion.div
          ref={albumRowRef}
          style={{ maskImage: albumRowMask, WebkitMaskImage: albumRowMask }}
          className="-mx-4 px-4 flex items-center gap-4 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
        >
          {/* "all" - always first, not draggable */}
          {categorySlug ? (
            <Link
              href={`/${categorySlug}`}
              onClick={() => onAlbumChange('all')}
              draggable={false}
              className={albumLinkClass(activeAlbum === 'all')}
            >
              all
            </Link>
          ) : (
            <button
              onClick={() => onAlbumChange('all')}
              className={albumLinkClass(activeAlbum === 'all')}
            >
              all
            </button>
          )}

          {/* "favorites" - not draggable */}
          {favoritesAlbum && (() => {
            const isActive = activeAlbum === 'favorites';
            const cls = albumLinkClass(isActive);
            return categorySlug ? (
              <Link
                href={`/${categorySlug}/favorites`}
                onClick={() => onAlbumChange('favorites')}
                draggable={false}
                className={cls}
              >
                favorites
              </Link>
            ) : (
              <button onClick={() => onAlbumChange('favorites')} className={cls}>
                favorites
              </button>
            );
          })()}

          {/* Albums - draggable when authenticated */}
          <Reorder.Group
            axis="x"
            values={draggableAlbums}
            onReorder={handleReorder}
            as="div"
            className="flex gap-4"
          >
            {draggableAlbums.map((album) => {
              const displayName = formatName(album.name) || formatName(album.id) || album.id || '';
              const isActive = activeAlbum === album.id;
              const commonClass = albumLinkClass(isActive);
              return (
                <Reorder.Item
                  key={album.id}
                  value={album}
                  as="div"
                  dragListener={canReorder}
                  style={canReorder ? { touchAction: 'none', userSelect: 'none' } : undefined}
                  whileDrag={{ scale: 1.1, opacity: 0.8 }}
                  onDragStart={() => { isDragging.current = true; }}
                  onDragEnd={() => { onAlbumsReorderEnd?.(); requestAnimationFrame(() => { isDragging.current = false; }); }}
                  className={canReorder ? 'cursor-grab active:cursor-grabbing' : ''}
                >
                  {canReorder ? (
                    <span
                      onClick={() => {
                        if (!isDragging.current) {
                          onAlbumChange(album.id);
                          if (categorySlug) router.push(`/${categorySlug}/${album.id}`);
                        }
                      }}
                      className={commonClass + ' cursor-pointer'}
                    >
                      {displayName}
                    </span>
                  ) : categorySlug ? (
                    <Link
                      href={`/${categorySlug}/${album.id}`}
                      onClick={() => onAlbumChange(album.id)}
                      draggable={false}
                      className={commonClass}
                    >
                      {displayName}
                    </Link>
                  ) : (
                    <button
                      onClick={() => onAlbumChange(album.id)}
                      className={commonClass}
                    >
                      {displayName}
                    </button>
                  )}
                </Reorder.Item>
              );
            })}
          </Reorder.Group>
        </motion.div>
      </div>
    </div>
  );
}
