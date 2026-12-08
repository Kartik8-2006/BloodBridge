'use client';
import { useAuth } from '@clerk/nextjs';
import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api.js';
/** The signed-in user's profile from our own database (role, donor profile, hospital link, settings). */
export function useMe() {
    const { isSignedIn, isLoaded } = useAuth();
    return useQuery({
        queryKey: ['me'],
        queryFn: () => api.get('/users/me'),
        enabled: isLoaded && !!isSignedIn,
        staleTime: 60_000,
    });
}
