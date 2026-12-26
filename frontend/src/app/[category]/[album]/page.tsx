import AdminOnly from '@/components/admin/AdminOnly';
import SectionWithFeed from '@/components/sections/SectionWithFeed';
import { dbCategory, getCategoryConfig } from '@/lib/categories';
import { notFound } from 'next/navigation';

export const revalidate = 0;

interface AlbumPageProps {
  params: Promise<{
    category: string;
    album: string;
  }>;
}

export default async function AlbumPage({ params }: AlbumPageProps) {
  const { category, album } = await params;
  const config = getCategoryConfig(category);

  if (!config) {
    notFound();
  }

  const albumSlug = decodeURIComponent(album);

  const section = (
    <SectionWithFeed
      title={config.title}
      directory={config.directory}
      category={dbCategory(config)}
      categorySlug={config.slug}
      useDatabase={true}
      initialAlbum={albumSlug}
    />
  );

  return config.slug === 'bio' ? <AdminOnly>{section}</AdminOnly> : section;
}
