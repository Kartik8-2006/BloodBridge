import { RoleGate } from '@/components/layout/RoleGate';
import AdminVerifications from '@/views/admin/Verifications';
export default function Page() { return <RoleGate roles={['ADMIN']}><AdminVerifications /></RoleGate>; }
