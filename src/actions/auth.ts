"use server";
import { redirect } from "next/navigation";
import { endSession, startSession } from "@/server/auth";
import { checkLogin } from "@/server/data/users";
import { flash } from "@/server/toast";
import type { FormState } from "@/types";

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const result = await checkLogin(String(fd.get("username") ?? ""), String(fd.get("password") ?? ""));
  if ("error" in result) {
    const locked = result.error.startsWith("Too many");
    flash({
      kind: "error",
      title: "Couldn't sign you in",
      detail: result.error,
      fix: locked ? "Wait, then try again. An administrator can reset your password on the Users page." : "Check the username and password. Passwords are case-sensitive, so check Caps Lock too.",
    });
    return { error: result.error };
  }
  await startSession(result.user.id);
  flash({ kind: "success", title: `Welcome back, ${result.user.name.split(" ")[0]}` });
  redirect("/");
}
export async function logout() {
  endSession();
  flash({ kind: "success", title: "You've signed out" });
  redirect("/login");
}
