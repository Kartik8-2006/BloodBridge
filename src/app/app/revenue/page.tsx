import { RoleGate } from '@/components/layout/RoleGate';
import Revenue from '@/views/admin/Revenue';
export default function Page() { return <RoleGate roles={['ADMIN']}><Revenue /></RoleGate>; }
