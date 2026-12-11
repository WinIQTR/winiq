import { createHash, randomBytes } from "node:crypto";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { isMembershipActive, type MembershipPlanName } from "@/lib/membership-access";

export const SESSION_COOKIE_NAME = "bet_session";
const SESSION_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

export type AuthenticatedUser = {
  id: string;
  email: string;
  name: string;
  role: "ADMIN" | "MEMBER";
  plan: MembershipPlanName;
  membershipEndsAt: Date | null;
};

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createUserSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);

  await prisma.userSession.create({
    data: { userId, tokenHash: hashSessionToken(token), expiresAt },
  });

  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroyCurrentSession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    const tokenHash = hashSessionToken(token);
    authCacheStore().delete(tokenHash);
    await prisma.userSession.deleteMany({
      where: { tokenHash },
    });
  }

  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(0),
  });
}

type CachedAuthUser = {
  expiresAtMs: number;
  user: AuthenticatedUser | null;
};

const AUTH_CACHE_TTL_MS = 30_000;
const globalAuthCache = globalThis as unknown as {
  betProjectAuthByToken?: Map<string, CachedAuthUser>;
};

function authCacheStore(): Map<string, CachedAuthUser> {
  if (!globalAuthCache.betProjectAuthByToken) {
    globalAuthCache.betProjectAuthByToken = new Map();
  }
  return globalAuthCache.betProjectAuthByToken;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;

  if (!token) return null;

  const tokenHash = hashSessionToken(token);
  const cache = authCacheStore();
  const cached = cache.get(tokenHash);
  if (cached && cached.expiresAtMs > Date.now()) {
    return cached.user;
  }

  const session = await prisma.userSession.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!session || session.expiresAt.getTime() <= Date.now()) {
    cache.set(tokenHash, { expiresAtMs: Date.now() + AUTH_CACHE_TTL_MS, user: null });
    return null;
  }

  const user = session.user;

  if (!isMembershipActive(user.status, user.membershipEndsAt)) {
    cache.set(tokenHash, { expiresAtMs: Date.now() + AUTH_CACHE_TTL_MS, user: null });
    return null;
  }

  const authenticated: AuthenticatedUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    plan: user.plan,
    membershipEndsAt: user.membershipEndsAt,
  };
  cache.set(tokenHash, {
    expiresAtMs: Date.now() + AUTH_CACHE_TTL_MS,
    user: authenticated,
  });
  return authenticated;
}

export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!user) redirect("/login");
  if (user.role !== "ADMIN") redirect("/member");

  return user;
}

export async function requireMember(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();

  if (!user) redirect("/login");
  return user;
}
