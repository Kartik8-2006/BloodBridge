import type { ReactNode } from 'react';
import { PublicLayout } from '@/components/layout/PublicLayout';

export const dynamic = 'force-dynamic';

export default function Layout({ children }: { children: ReactNode }) {
  return <PublicLayout>{children}</PublicLayout>;
}

