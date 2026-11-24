import type { ReactNode } from 'react';
import { ContentLayout } from '@/components/layout/PublicLayout';

export default function Layout({ children }: { children: ReactNode }) {
  return <ContentLayout>{children}</ContentLayout>;
}

