'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/providers/AuthProvider';

/**
 * Shows its children to someone signed in and sends everyone else home. This
 * only tidies the UI: the posts API is public, and edits are authorized there.
 */
export default function AdminOnly({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace('/');
  }, [loading, user, router]);

  return user ? <>{children}</> : <div className="min-h-screen bg-black" />;
}
