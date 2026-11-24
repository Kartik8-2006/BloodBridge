import { RoleGate } from '@/components/layout/RoleGate';
import { Certificates } from '@/views/donor/Certificates';
export default function Page() { return <RoleGate roles={['DONOR']}><Certificates /></RoleGate>; }
