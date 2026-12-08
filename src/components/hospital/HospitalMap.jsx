'use client';
import dynamic from 'next/dynamic';
const HospitalMapInner = dynamic(() => import('./HospitalMapInner.jsx').then((m) => m.HospitalMap), { ssr: false, loading: () => <div className="h-[420px] animate-pulse rounded-[1.25rem] bg-ink-100"/> });
export function HospitalMap(props) {
    return <HospitalMapInner {...props}/>;
}
