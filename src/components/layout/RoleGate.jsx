'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useMeContext } from './MeContext.jsx';
export function RoleGate({ roles, children }) {
    const me = useMeContext();
    const router = useRouter();
    const allowed = !!me.user.role && roles.includes(me.user.role);
    useEffect(() => {
        if (!allowed)
            router.replace('/app/dashboard');
    }, [allowed, router]);
    if (!allowed)
        return null;
    return <>{children}</>;
}
