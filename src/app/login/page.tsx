import { redirect } from "next/navigation";
import { login } from "@/actions/auth";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import Climate from "@/components/welcome/Climate";
import Logo from "@/components/layout/Logo";
import { demoLogins } from "@/data/seed";
import { currentUser } from "@/server/auth";
import { usingDemoData } from "@/server/data/users";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  return (
    <main className="login">
      <Climate />
      <div className="cd login-card">
        <h1 className="login-logo" aria-label="Furnace & AC Experts"><Logo tone="light" size="lg" tagline /></h1>
        <p className="login-hi">Sign in to your workspace</p>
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
