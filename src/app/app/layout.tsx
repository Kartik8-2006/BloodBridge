import type { ReactNode } from 'react';
import { AppGateClient } from '@/components/layout/AppGateClient';

export const dynamic = 'force-dynamic';

export default function AppLayout({ children }: { children: ReactNode }) {
  return <AppGateClient>{children}</AppGateClient>;
}
