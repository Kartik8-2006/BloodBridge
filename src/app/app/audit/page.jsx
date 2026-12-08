import { RoleGate } from '@/components/layout/RoleGate';
import AuditLog from '@/views/admin/AuditLog';
export default function Page() { return <RoleGate roles={['ADMIN']}><AuditLog /></RoleGate>; }
