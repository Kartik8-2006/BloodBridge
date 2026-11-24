import { RoleGate } from '@/components/layout/RoleGate';
import AdminUsers from '@/views/admin/Users';
export default function Page() { return <RoleGate roles={['ADMIN']}><AdminUsers /></RoleGate>; }
