import { AppGateClient } from '@/components/layout/AppGateClient';
export const dynamic = 'force-dynamic';
export default function AppLayout({ children }) {
    return <AppGateClient>{children}</AppGateClient>;
}
