"use server";
import { run } from "@/server/action";
import { startSession } from "@/server/auth";
import { changeOwnPassword, createUser, removeUser, resetPassword, setUserRole } from "@/server/data/users";
import { UserError } from "@/server/errors";
import { oneOf, text } from "@/server/form";
import { ROLES, type FormState } from "@/types";

export async function addUser(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", async () => {
    await createUser({
      name: text(fd, "name", "Name"),
      username: text(fd, "username", "Username", { max: 40 }),
      role: oneOf(fd, "role", "Role", ROLES),
      password: text(fd, "password", "Password", { max: 200 }),
    });
    return { notice: "User added. Give them their username and password." };
  });
}
export async function changeRole(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", (user) => setUserRole(text(fd, "id", "User"), oneOf(fd, "role", "Role", ROLES), user.id));
}
export async function setNewPassword(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", async () => {
    await resetPassword(text(fd, "id", "User"), text(fd, "password", "New password", { max: 200 }));
    return { notice: "Password changed. They have been signed out everywhere." };
  });
}
export async function deleteUser(_: FormState, fd: FormData): Promise<FormState> {
  return run("manage", (user) => removeUser(text(fd, "id", "User"), user.id));
}

/** Any signed-in user can change their own password. Other browsers they are signed in on are signed out. */
export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  return run("records", async (user) => {
    const password = text(fd, "password", "New password", { max: 200 });
    if (password !== String(fd.get("confirm") ?? "")) throw new UserError("The two new passwords don't match.");
    await changeOwnPassword(user.id, String(fd.get("current") ?? ""), password);
    await startSession(user.id);
    return { notice: "Your password has been changed. Other devices have been signed out." };
  });
}
