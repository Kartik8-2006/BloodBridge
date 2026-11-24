import { RoleGate } from '@/components/layout/RoleGate';
import ManageCamps from '@/views/hospital/ManageCamps';
export default function Page() { return <RoleGate roles={['HOSPITAL']}><ManageCamps /></RoleGate>; }
