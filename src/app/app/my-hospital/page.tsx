import { Suspense } from 'react';
import { RoleGate } from '@/components/layout/RoleGate';
import MyHospital from '@/views/hospital/MyHospital';
export default function Page() { return <RoleGate roles={['HOSPITAL']}><Suspense><MyHospital /></Suspense></RoleGate>; }
