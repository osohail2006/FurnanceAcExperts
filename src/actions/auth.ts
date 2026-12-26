"use server";
import { redirect } from "next/navigation";
import { endSession, startSession } from "@/server/auth";
import { checkLogin } from "@/server/data/users";
import type { FormState } from "@/types";

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const result = await checkLogin(String(fd.get("username") ?? ""), String(fd.get("password") ?? ""));
  if ("error" in result) return { error: result.error };
  await startSession(result.user.id);
  redirect("/");
}
export async function logout() {
  endSession();
  redirect("/login");
}
