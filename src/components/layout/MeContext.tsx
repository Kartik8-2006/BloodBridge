'use client';

import { createContext, useContext } from 'react';
import type { Me } from '@/lib/types';

export const MeContext = createContext<Me | null>(null);

export function useMeContext(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error('useMeContext must be used inside AppShell');
  return me;
}

