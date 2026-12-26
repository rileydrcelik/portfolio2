import AdminOnly from '@/components/admin/AdminOnly';
import SectionWithFeed from '@/components/sections/SectionWithFeed';

export const revalidate = 0;

// Not a public section: visitors only meet its notes and now-playing card, in
// the home feed. This page is where the admin manages them.
export const metadata = { robots: { index: false } };

export default function BioPage() {
  return (
    <AdminOnly>
      <SectionWithFeed
        title="Bio"
        directory="pinterest_placeholders"
        category="bio"
        categorySlug="bio"
        useDatabase={true}
      />
    </AdminOnly>
  );
}
