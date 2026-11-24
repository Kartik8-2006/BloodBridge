'use client';

import { ClerkProvider, useAuth } from '@clerk/nextjs';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ErrorBoundary } from './ErrorBoundary';
import { ApiError, setTokenGetter } from '@/lib/api';
import { LanguageProvider } from '@/lib/language';

function ApiBridge({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  setTokenGetter(() => getToken());
  return <>{children}</>;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: (count, err) =>
              !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
          },
        },
      }),
  );

  return (
    <ErrorBoundary>
      <ClerkProvider afterSignOutUrl="/">
        <ApiBridge>
          <QueryClientProvider client={queryClient}>
            <LanguageProvider>{children}</LanguageProvider>
          </QueryClientProvider>
        </ApiBridge>
      </ClerkProvider>
    </ErrorBoundary>
  );
}

