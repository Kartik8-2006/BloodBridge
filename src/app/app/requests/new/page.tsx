import { Suspense } from 'react';
import { RoleGate } from '@/components/layout/RoleGate';
import Requests from '@/views/requests/Requests';
import NewRequest from '@/views/requests/NewRequest';
export default function Page() { return <RoleGate roles={['REQUESTER', 'HOSPITAL']}><Requests /><Suspense><NewRequest /></Suspense></RoleGate>; }
