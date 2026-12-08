'use client';
import { createContext, useContext } from 'react';
export const MeContext = createContext(null);
export function useMeContext() {
    const me = useContext(MeContext);
    if (!me)
        throw new Error('useMeContext must be used inside AppShell');
    return me;
}
