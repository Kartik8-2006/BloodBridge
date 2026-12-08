import { RoleGate } from '@/components/layout/RoleGate';
import Fraud from '@/views/admin/Fraud';
export default function Page() { return <RoleGate roles={['ADMIN']}><Fraud /></RoleGate>; }
