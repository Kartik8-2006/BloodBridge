'use client';

import { RedirectToSignIn, SignedIn, SignedOut } from '@clerk/nextjs';
import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { Button } from '@/components/ui/Button';
import { ErrorNote, PageLoader } from '@/components/ui/Misc';
import { useMe } from '@/hooks/useMe';

function AppGate({ children }: { children: ReactNode }) {
  const { data: me, isLoading, error, refetch } = useMe();
  const router = useRouter();

  useEffect(() => {
    if (me && !me.user.onboarded) {
      router.replace('/onboarding');
    }
  }, [me, router]);

  if (isLoading) return <PageLoader />;
  if (error || !me) {
    return (
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center gap-4 px-6">
        <ErrorNote>{error instanceof Error ? error.message : 'We could not load your account.'}</ErrorNote>
        <Button onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }
  if (!me.user.onboarded) return null;
  return <AppShell>{children}</AppShell>;
}

export function AppGateClient({ children }: { children: ReactNode }) {
  return (
    <>
      <SignedIn>
        <AppGate>{children}</AppGate>
      </SignedIn>
      <SignedOut>
        <RedirectToSignIn />
      </SignedOut>
    </>
  );
}

