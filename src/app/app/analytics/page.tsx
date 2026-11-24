import { RoleGate } from '@/components/layout/RoleGate';
import Analytics from '@/views/hospital/Analytics';
export default function Page() { return <RoleGate roles={['HOSPITAL']}><Analytics /></RoleGate>; }
