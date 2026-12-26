import "server-only";
import { createHmac, timingSafeEqual } from "crypto";
import { UserError } from "@/server/errors";
import { hashPassword, verifyPassword } from "@/server/password";
import { nextId, read, transaction, usingDemoData, type Db } from "@/server/store";
import type { Role, SessionUser, User } from "@/types";

export { usingDemoData };

const toSessionUser = ({ passwordHash: _, sessionVersion: __, ...user }: User): SessionUser => user;

/* ---------- Login and the attempt limit ---------- */

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
/** Compared against when the username doesn't exist, so a wrong username takes as long as a wrong password. */
const DUMMY_HASH = hashPassword("not-a-real-password");

export async function checkLogin(username: string, password: string): Promise<{ user: SessionUser } | { error: string }> {
  const name = username.trim().toLowerCase();
  const db = await read();
  const user = db.users.find((u) => u.username === name);
  const lock = user && db.loginAttempts[user.id];
  if (lock && lock.lockedUntil > Date.now()) {
    return { error: `Too many failed attempts. Try again in ${Math.ceil((lock.lockedUntil - Date.now()) / 60000)} minutes.` };
  }
  const ok = verifyPassword(password, user?.passwordHash ?? DUMMY_HASH) && !!user;
  if (!user) return { error: "Wrong username or password." };
  if (ok) {
    if (db.loginAttempts[user.id]) await transaction((d) => { delete d.loginAttempts[user.id]; });
    return { user: toSessionUser(user) };
  }
  const locked = await transaction((d) => {
    const entry = d.loginAttempts[user.id] ?? { failures: 0, lockedUntil: 0 };
    entry.failures += 1;
    if (entry.failures >= MAX_FAILURES) {
      entry.failures = 0;
      entry.lockedUntil = Date.now() + LOCK_MINUTES * 60000;
    }
    d.loginAttempts[user.id] = entry;
    return entry.lockedUntil > Date.now();
  });
  return { error: locked ? `Too many failed attempts. Login is locked for ${LOCK_MINUTES} minutes.` : "Wrong username or password." };
}

/* ---------- Sessions: signed cookies, no server records ---------- */

const DEV_SECRET = "development-only-session-secret";
function sessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (secret && secret.length >= 32) return secret;
  // With a real database the secret is what protects real data, so production refuses to run without one.
  // On demo data the logins are shown on the login page anyway, so a fixed secret protects nothing less.
  if (process.env.NODE_ENV === "production" && !usingDemoData) throw new Error("SESSION_SECRET must be set to a random value of at least 32 characters.");
  return secret || DEV_SECRET;
}
const sign = (value: string) => createHmac("sha256", sessionSecret()).update(value).digest("base64url");

/** The token carries the user's sessionVersion, so changing the password or removing the user signs out old sessions. */
export async function createSession(userId: string, expiresAt: number) {
  const user = (await read()).users.find((u) => u.id === userId);
  const payload = Buffer.from(JSON.stringify({ userId, expiresAt, v: user?.sessionVersion ?? 0 })).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export async function findSessionUser(token: string): Promise<SessionUser | null> {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(signature);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { userId?: string; expiresAt?: number; v?: number };
    if (!data.userId || !data.expiresAt || data.expiresAt <= Date.now()) return null;
    const user = (await read()).users.find((u) => u.id === data.userId);
    return user && (data.v ?? 0) === user.sessionVersion ? toSessionUser(user) : null;
  } catch {
    return null;
  }
}

/* ---------- User management ---------- */

export const listUsers = async () => (await read()).users.map(toSessionUser);

const USERNAME = /^[a-z0-9._-]{3,40}$/;
export function checkPasswordStrength(password: string) {
  if (password.length < 10) throw new UserError("The password must be at least 10 characters.");
  if (password.length > 200) throw new UserError("The password is too long.");
}
function findUser(db: Db, id: string) {
  const user = db.users.find((u) => u.id === id);
  if (!user) throw new UserError("This user no longer exists.");
  return user;
}
const admins = (db: Db) => db.users.filter((u) => u.role === "admin");

export const createUser = async (input: { name: string; username: string; role: Role; password: string }) => {
  const username = input.username.trim().toLowerCase();
  if (!USERNAME.test(username)) throw new UserError("The username can use 3–40 letters, numbers, dots, dashes or underscores.");
  checkPasswordStrength(input.password);
  const passwordHash = hashPassword(input.password);
  return transaction((db) => {
    if (db.users.some((u) => u.username === username)) throw new UserError(`The username ${username} is already taken.`);
    db.users.push({ id: nextId(db, "U"), name: input.name, username, role: input.role, passwordHash, sessionVersion: 0 });
  });
};

export const setUserRole = (id: string, role: Role, actingUserId: string) =>
  transaction((db) => {
    const user = findUser(db, id);
    if (user.id === actingUserId && role !== "admin") throw new UserError("You can't remove your own administrator access.");
    if (user.role === "admin" && role !== "admin" && admins(db).length === 1) throw new UserError("There must be at least one administrator.");
    user.role = role;
  });

/** An administrator sets a new password for someone. Their open sessions end. */
export const resetPassword = async (id: string, password: string) => {
  checkPasswordStrength(password);
  const passwordHash = hashPassword(password);
  return transaction((db) => {
    const user = findUser(db, id);
    user.passwordHash = passwordHash;
    user.sessionVersion += 1;
    delete db.loginAttempts[id];
  });
};

/** The signed-in user changes their own password. Their other sessions end. */
export async function changeOwnPassword(id: string, current: string, password: string) {
  const user = (await read()).users.find((u) => u.id === id);
  if (!user || !verifyPassword(current, user.passwordHash)) throw new UserError("Your current password is not right.");
  if (current === password) throw new UserError("Choose a password different from the current one.");
  await resetPassword(id, password);
}

export const removeUser = (id: string, actingUserId: string) =>
  transaction((db) => {
    const user = findUser(db, id);
    if (user.id === actingUserId) throw new UserError("You can't remove yourself.");
    if (user.role === "admin" && admins(db).length === 1) throw new UserError("There must be at least one administrator.");
    db.users = db.users.filter((u) => u.id !== id);
    delete db.loginAttempts[id];
  });
