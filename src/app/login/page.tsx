import Image from "next/image";
import { redirect } from "next/navigation";
import { login } from "@/actions/auth";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import { demoLogins } from "@/data/seed";
import { currentUser } from "@/server/auth";
import { usingDemoData } from "@/server/data/users";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="login">
      <div className="cd login-card">
        <Image src="/logo.png" alt="Furnace & AC Experts" width={460} height={97} priority />
        <ActionForm action={login} submit="Log in">
          <Field label="Username" wide><input name="username" required autoComplete="username" autoCapitalize="none" autoFocus /></Field>
          <Field label="Password" wide><input name="password" type="password" required autoComplete="current-password" /></Field>
        </ActionForm>
        {usingDemoData && (
          <p className="sub small">Demo data · logins: {demoLogins.map((d) => `${d.username} / ${d.password}`).join(" · ")}</p>
        )}
      </div>
    </main>
  );
}
