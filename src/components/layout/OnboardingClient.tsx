'use client';

import { RedirectToSignIn, SignedIn, SignedOut } from '@clerk/nextjs';
import { PublicHeader } from '@/components/site/PublicHeader';
import Landing from '@/views/Landing';
import Onboarding from '@/views/onboarding/Onboarding';

export function OnboardingClient() {
  return (
    <>
      <SignedIn>
        <PublicHeader />
        <Landing />
        <Onboarding />
      </SignedIn>
      <SignedOut>
        <RedirectToSignIn />
      </SignedOut>
    </>
  );
}

