"use server";
import { run } from "@/server/action";
import { startSession } from "@/server/auth";
import { changeOwnPassword, createUser, removeUser, resetPassword, setUserRole } from "@/server/data/users";
import { UserError } from "@/server/errors";
import { oneOf, text } from "@/server/form";
import { ROLES, type FormState } from "@/types";

export async function addUser(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't add the user", async () => {
    const username = text(fd, "username", "Username", { max: 40 });
    await createUser({ name: text(fd, "name", "Name"), username, role: oneOf(fd, "role", "Role", ROLES), password: text(fd, "password", "Password", { max: 200 }) });
    return { toast: "User added", detail: `${username} can sign in now`, notice: "User added. Give them their username and password." };
  });
}
export async function changeRole(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't change the role", async (user) => {
    const role = oneOf(fd, "role", "Role", ROLES);
    await setUserRole(text(fd, "id", "User"), role, user.id);
    return { toast: "Role changed", detail: role === "admin" ? "Now an administrator" : "Now data entry" };
  });
}
export async function setNewPassword(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't reset the password", async () => {
    await resetPassword(text(fd, "id", "User"), text(fd, "password", "New password", { max: 200 }));
    return { toast: "Password reset", detail: "They've been signed out everywhere", notice: "Password changed. They have been signed out everywhere." };
  });
}
export async function deleteUser(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", "Couldn't remove the user", async (user) => {
    await removeUser(text(fd, "id", "User"), user.id);
    return { toast: "User removed", detail: "They can no longer sign in" };
  });
}

/** Any signed-in user can change their own password. Other browsers they are signed in on are signed out. */
export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", "Couldn't change your password", async (user) => {
    const password = text(fd, "password", "New password", { max: 200 });
    if (password !== String(fd.get("confirm") ?? "")) throw new UserError("The two new passwords don't match.", "Type the same new password in both boxes.");
    await changeOwnPassword(user.id, String(fd.get("current") ?? ""), password);
    await startSession(user.id);
    return { toast: "Password changed", detail: "Other devices have been signed out", notice: "Your password has been changed. Other devices have been signed out." };
  });
}
