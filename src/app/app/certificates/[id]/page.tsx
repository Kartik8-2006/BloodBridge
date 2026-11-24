import { RoleGate } from '@/components/layout/RoleGate';
import { CertificateView } from '@/views/donor/Certificates';
export default function Page() { return <RoleGate roles={['DONOR']}><CertificateView /></RoleGate>; }
