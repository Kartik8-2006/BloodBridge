'use client';

import dynamic from 'next/dynamic';
import type { PublicHospital } from '../../lib/types';

const HospitalMapInner = dynamic(
  () => import('./HospitalMapInner').then((m) => m.HospitalMap),
  { ssr: false, loading: () => <div className="h-[420px] animate-pulse rounded-[1.25rem] bg-ink-100" /> },
);

export function HospitalMap(props: { items: PublicHospital[]; center?: [number, number]; detailBase: string; height?: number }) {
  return <HospitalMapInner {...props} />;
}

