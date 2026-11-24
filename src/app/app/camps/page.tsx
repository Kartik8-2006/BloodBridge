import { RoleGate } from '@/components/layout/RoleGate';
import Camps from '@/views/camps/Camps';
export default function Page() { return <RoleGate roles={['DONOR']}><Camps /></RoleGate>; }
