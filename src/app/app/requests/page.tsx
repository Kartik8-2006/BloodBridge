import { RoleGate } from '@/components/layout/RoleGate';
import Requests from '@/views/requests/Requests';
export default function Page() { return <RoleGate roles={['REQUESTER', 'HOSPITAL', 'ADMIN']}><Requests /></RoleGate>; }
