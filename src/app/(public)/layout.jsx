import { PublicLayout } from '@/components/layout/PublicLayout';
export const dynamic = 'force-dynamic';
export default function Layout({ children }) {
    return <PublicLayout>{children}</PublicLayout>;
}
