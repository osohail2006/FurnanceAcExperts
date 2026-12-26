import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { can, type Permission } from "@/lib/permissions";
import { createSession, findSessionUser } from "@/server/data/users";
import type { SessionUser } from "@/types";

const COOKIE = "session";
const DAYS = 7;

export const currentUser = cache(async (): Promise<SessionUser | null> => {
  const token = cookies().get(COOKIE)?.value;
  return token ? findSessionUser(token) : null;
});

/** Every page calls this first. Hiding a menu link is not protection; this is. */
export async function requirePage(permission: Permission): Promise<SessionUser> {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (!can(user.role, permission)) redirect("/");
  return user;
}

/** Signs the user in on this browser (also used after a password change, which ends older sessions). */
export async function startSession(userId: string) {
  const expiresAt = Date.now() + DAYS * 86400000;
  cookies().set(COOKIE, await createSession(userId, expiresAt), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", expires: new Date(expiresAt),
  });
}
export function endSession() {
  cookies().delete(COOKIE);
}
