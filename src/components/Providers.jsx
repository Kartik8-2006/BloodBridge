'use client';
import { ClerkProvider, useAuth } from '@clerk/nextjs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { ErrorBoundary } from './ErrorBoundary.jsx';
import { ThemeProvider } from './ThemeProvider.jsx';
import { ApiError, setTokenGetter } from '@/lib/api';
import { LanguageProvider } from '@/lib/language';
function ApiBridge({ children }) {
    const { getToken } = useAuth();
    setTokenGetter(() => getToken());
    return <>{children}</>;
}
export function Providers({ children }) {
    const [queryClient] = useState(() => new QueryClient({
        defaultOptions: {
            queries: {
                refetchOnWindowFocus: false,
                retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
            },
        },
    }));
    return (<ErrorBoundary>
      <ThemeProvider>
        <ClerkProvider afterSignOutUrl="/">
          <ApiBridge>
            <QueryClientProvider client={queryClient}>
              <LanguageProvider>{children}</LanguageProvider>
            </QueryClientProvider>
          </ApiBridge>
        </ClerkProvider>
      </ThemeProvider>
    </ErrorBoundary>);
}
