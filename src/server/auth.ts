import { auth, clerkClient, verifyToken } from '@clerk/nextjs/server';
import type { Env } from './config/env';
import { ApiError } from './lib/errors';
import type { Db } from './lib/prisma';
import type { Role, User } from '../generated/prisma/client';

export interface ProfileInfo {
  email: string;
  emailVerified: boolean;
  name: string;
  imageUrl: string | null;
}

export interface AuthProvider {
  identify(): Promise<string | null>;
  verifyToken(token: string): Promise<string | null>;
  fetchProfile(clerkId: string): Promise<ProfileInfo>;
}

export function createClerkAuth(env: Env): AuthProvider {
  return {
    async identify() {
      const { userId } = await auth();
      return userId ?? null;
    },
    async verifyToken(token: string) {
      try {
        const claims = await verifyToken(token, { secretKey: env.CLERK_SECRET_KEY });
        return claims.sub ?? null;
      } catch {
        return null;
      }
    },
    async fetchProfile(clerkId: string) {
      const client = await clerkClient();
      const u = await client.users.getUser(clerkId);
      const primary = u.emailAddresses.find((e) => e.id === u.primaryEmailAddressId) ?? u.emailAddresses[0];
      if (!primary) throw ApiError.badRequest('Your account has no email address.');
      const name = [u.firstName, u.lastName].filter(Boolean).join(' ') || u.username || primary.emailAddress.split('@')[0]!;
      return {
        email: primary.emailAddress.toLowerCase(),
        emailVerified: primary.verification?.status === 'verified',
        name,
        imageUrl: u.imageUrl ?? null,
      };
    },
  };
}

export async function loadUser(db: Db, authProvider: AuthProvider, env: Env): Promise<User> {
  const clerkId = await authProvider.identify();
  if (!clerkId) throw ApiError.unauthorized();

  let user = await db.user.findUnique({ where: { clerkId } });
  if (!user) {
    const profile = await authProvider.fetchProfile(clerkId);
    const isAdmin = profile.emailVerified && env.ADMIN_EMAILS.includes(profile.email);
    user = await db.user.upsert({
      where: { clerkId },
      update: {},
      create: {
        clerkId,
        email: profile.email,
        name: profile.name,
        imageUrl: profile.imageUrl,
        role: isAdmin ? 'ADMIN' : null,
        onboardedAt: isAdmin ? new Date() : null,
      },
    });
  } else if (user.role !== 'ADMIN' && env.ADMIN_EMAILS.includes(user.email.toLowerCase())) {
    const profile = await authProvider.fetchProfile(clerkId);
    if (profile.emailVerified && profile.email === user.email.toLowerCase()) {
      user = await db.user.update({
        where: { id: user.id },
        data: { role: 'ADMIN', onboardedAt: user.onboardedAt ?? new Date() },
      });
    }
  }

  if (user.status === 'SUSPENDED') {
    throw new ApiError(403, 'account_suspended', 'This account has been suspended. Contact support to appeal.');
  }
  return user;
}

export function requireRole(user: User | null | undefined, ...roles: Role[]): User {
  if (!user) throw ApiError.unauthorized();
  const role = user.role;
  if (!role) throw new ApiError(403, 'onboarding_required', 'Finish setting up your account first.');
  if (!roles.includes(role)) throw ApiError.forbidden();
  return user;
}

