import { changePassword } from "@/actions/users";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import PageHeader from "@/components/layout/PageHeader";
import { roleLabel } from "@/lib/permissions";
import { requirePage } from "@/server/auth";

export default async function AccountPage() {
  const user = await requirePage("records");
  return (
    <>
      <PageHeader eyebrow="ACCOUNT" title={user.name} subtitle={`Signed in as ${user.username} · ${roleLabel[user.role]}`} />
      <div className="cd narrow">
        <h3>Change your password</h3>
        <ActionForm action={changePassword} submit="Change password">
          <Field label="Current password" wide><input name="current" type="password" required autoComplete="current-password" /></Field>
          <Field label="New password" hint="At least 10 characters"><input name="password" type="password" minLength={10} required autoComplete="new-password" /></Field>
          <Field label="New password again"><input name="confirm" type="password" minLength={10} required autoComplete="new-password" /></Field>
        </ActionForm>
      </div>
    </>
  );
}
