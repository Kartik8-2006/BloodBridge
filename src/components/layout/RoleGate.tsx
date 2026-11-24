'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useMeContext } from './MeContext';
import type { Role } from '@/lib/types';

export function RoleGate({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const me = useMeContext();
  const router = useRouter();
  const allowed = !!me.user.role && roles.includes(me.user.role);

  useEffect(() => {
    if (!allowed) router.replace('/app/dashboard');
  }, [allowed, router]);

  if (!allowed) return null;
  return <>{children}</>;
}

