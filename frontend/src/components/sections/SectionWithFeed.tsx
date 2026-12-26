'use client';

import { useState, useEffect, useCallback, useRef, useSyncExternalStore } from 'react';
import SectionHeader from './SectionHeader';
import Feed from './Feed';
import { getAlbumOrder, getPosts, saveAlbumOrder } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';

interface Album {
  id: string;
  name: string;
  count: number;
}

/** Albums in the saved order; ones it doesn't mention keep their place after it. */
const applyOrder = (albums: Album[], order: string[]) => {
  const rank = (album: Album) => {
    const index = order.indexOf(album.id);
    return index === -1 ? order.length : index;
  };
  return [...albums].sort((a, b) => rank(a) - rank(b));
};

const FAVORITES = 'favorites';
const orderOf = (albums: Album[]) => albums.map(a => a.id).filter(id => id !== FAVORITES);

// Dragging is for a mouse. On a touch screen it would take over the swipe that
// scrolls the row.
const noSubscription = () => () => {};
const hasMouse = () => window.matchMedia('(pointer: fine)').matches;

interface SectionWithFeedProps {
  title: string;
  directory: string;
  albums?: Album[];
  category?: string;
  useDatabase?: boolean;
  initialAlbum?: string;
  categorySlug?: string;
}

export default function SectionWithFeed({ title, directory, albums: initialAlbums = [], category, useDatabase = false, initialAlbum = 'all', categorySlug }: SectionWithFeedProps) {
  const [activeAlbum, setActiveAlbum] = useState(initialAlbum);
  const [albums, setAlbums] = useState<Album[]>(initialAlbums);
  const [totalCount, setTotalCount] = useState(0);
  const { token: authToken } = useAuth();
  const finePointer = useSyncExternalStore(noSubscription, hasMouse, () => false);
  const albumsRef = useRef<Album[]>([]); // The row as last dragged or loaded
  const savedAlbumsRef = useRef<Album[]>([]); // The row as last saved, to go back to
  const [orderMissing, setOrderMissing] = useState(false); // Loaded, and none is saved

  useEffect(() => {
    setActiveAlbum(initialAlbum);
  }, [initialAlbum]);

  // Fetch albums and post counts from database when using database
  useEffect(() => {
    if (useDatabase && category) {
      let cancelled = false;
      const fetchData = async () => {
        try {
          // Fetch all posts for this category
          const [allPosts, savedOrder] = await Promise.all([
            getPosts({ category, limit: 1000 }),
            getAlbumOrder(category).catch((error) => {
              console.error('[SectionWithFeed] Error fetching album order:', error);
              return undefined;
            }),
          ]);
          if (cancelled) return;

          // Calculate counts and latest date per album
          const albumCounts = new Map<string, number>();
          const albumLatestDates = new Map<string, number>();

          allPosts.forEach(post => {
            const postDate = new Date(post.updated_at || post.created_at || post.date).getTime();

            // Count in primary album
            albumCounts.set(post.album, (albumCounts.get(post.album) || 0) + 1);
            const primaryLatest = albumLatestDates.get(post.album) || 0;
            if (postDate > primaryLatest) albumLatestDates.set(post.album, postDate);

            // Count cross-posted albums (same subject, plain album slugs)
            if (post.cross_post_albums) {
              post.cross_post_albums.forEach(cpAlbum => {
                albumCounts.set(cpAlbum, (albumCounts.get(cpAlbum) || 0) + 1);
                const cpLatest = albumLatestDates.get(cpAlbum) || 0;
                if (postDate > cpLatest) albumLatestDates.set(cpAlbum, postDate);
              });
            }
          });

          // Create dynamic albums from unique album values in posts
          let dynamicAlbums: Album[] = Array.from(albumCounts.entries()).map(([albumSlug, count]) => ({
            id: albumSlug,
            name: albumSlug,
            count: count,
          })).sort((a, b) => {
            const dateA = albumLatestDates.get(a.id) || 0;
            const dateB = albumLatestDates.get(b.id) || 0;
            return dateB - dateA; // Descending order (newest first)
          });

          // The admin's order, when there is one
          if (savedOrder) dynamicAlbums = applyOrder(dynamicAlbums, savedOrder);

          // Check for favorites
          const favoritesCount = allPosts.filter(post => post.is_favorite).length;
          if (favoritesCount > 0) {
            // Find latest favorite date
            const latestFavDate = allPosts
              .filter(p => p.is_favorite)
              .reduce((max, p) => {
                const d = new Date(p.updated_at || p.created_at || p.date).getTime();
                return d > max ? d : max;
              }, 0);

            // We want favorites to be first usually, or sorted by its own date? 
            // Usually "Favorites" is a special category at the top. 
            // The existing code unshifted it to the front. 
            // Let's keep it at the front as per existing logic, or arguably it should also be sorted?
            // "Favorites" is a meta-album. The previous code unshifted it *after* sort. 
            // So it was always first. I will keep it always first for consistency.

            dynamicAlbums.unshift({
              id: 'favorites',
              name: 'favorites',
              count: favoritesCount,
            });
          }

          albumsRef.current = savedAlbumsRef.current = dynamicAlbums;
          setOrderMissing(savedOrder === null);
          setAlbums(dynamicAlbums);

          // Total count = unique posts in this category (not sum of album counts)
          setTotalCount(allPosts.length);
        } catch (error) {
          if (cancelled) return;
          console.error('[SectionWithFeed] Error fetching data:', error);
          // On error, show empty state
          setAlbums([]);
          setTotalCount(0);
        }
      };

      fetchData();
      return () => { cancelled = true; };
    } else if (initialAlbums.length > 0) {
      // Use static albums when not using database
      const total = initialAlbums.reduce((sum, album) => sum + album.count, 0);
      setAlbums(initialAlbums);
      setTotalCount(total);
    }
  }, [useDatabase, category]);

  // While dragging: only what is on screen changes.
  const handleAlbumsReorder = useCallback((newAlbums: Album[]) => {
    albumsRef.current = newAlbums;
    setAlbums(newAlbums);
  }, []);

  const saveOrder = useCallback(async (newAlbums: Album[]) => {
    if (!category || !authToken) return;
    const previous = savedAlbumsRef.current;
    savedAlbumsRef.current = newAlbums;
    let saved = false;
    try {
      saved = await saveAlbumOrder(category, orderOf(newAlbums), authToken);
    } catch (error) {
      console.error('[SectionWithFeed] Album order not saved:', error);
    }
    if (saved) {
      localStorage.removeItem(`albumOrder:${category}`);
      setOrderMissing(false);
    } else if (savedAlbumsRef.current === newAlbums) { // Unless a later drag took over
      // Not the admin, or the save failed: quietly put the row back.
      albumsRef.current = savedAlbumsRef.current = previous;
      setAlbums(previous);
    }
  }, [category, authToken]);

  // On drop: save it for everyone.
  const handleAlbumsReorderEnd = useCallback(() => {
    const current = albumsRef.current;
    if (orderOf(current).join('\n') !== orderOf(savedAlbumsRef.current).join('\n')) saveOrder(current);
  }, [saveOrder]);

  // The order used to live in the admin's browser only. If this browser has one
  // and the server doesn't, carry it over.
  useEffect(() => {
    if (!orderMissing || !authToken || !category) return;
    try {
      const local = JSON.parse(localStorage.getItem(`albumOrder:${category}`) || 'null');
      if (!Array.isArray(local)) return;
      const favorites = albumsRef.current.filter(a => a.id === FAVORITES);
      const rest = albumsRef.current.filter(a => a.id !== FAVORITES);
      const ordered = [...favorites, ...applyOrder(rest, local)];
      handleAlbumsReorder(ordered);
      saveOrder(ordered);
    } catch { /* ignore an invalid saved order */ }
  }, [orderMissing, authToken, category, handleAlbumsReorder, saveOrder]);

  return (
    <div className="min-h-screen bg-black">
      {/* Section Header with Album Filtering */}
      <SectionHeader
        title={title}
        totalCount={totalCount}
        albums={albums}
        activeAlbum={activeAlbum}
        onAlbumChange={setActiveAlbum}
        onAlbumsReorder={handleAlbumsReorder}
        onAlbumsReorderEnd={handleAlbumsReorderEnd}
        canReorder={!!authToken && finePointer}
        categorySlug={categorySlug ?? category}
      />

      {/* Feed with Filtering */}
      <Feed
        directory={directory}
        activeAlbum={activeAlbum}
        category={category}
        useDatabase={useDatabase}
      />
    </div>
  );
}
