import { RoleGate } from '@/components/layout/RoleGate';
import DonorInbox from '@/views/donor/Inbox';
export default function Page() { return <RoleGate roles={['DONOR']}><DonorInbox /></RoleGate>; }
