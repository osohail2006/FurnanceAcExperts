import { addUser, changeRole, deleteUser, setNewPassword } from "@/actions/users";
import ActionForm from "@/components/forms/ActionForm";
import Field from "@/components/forms/Field";
import PageHeader from "@/components/layout/PageHeader";
import DataTable from "@/components/ui/DataTable";
import StatusPill from "@/components/ui/StatusPill";
import { roleLabel } from "@/lib/permissions";
import { requirePage } from "@/server/auth";
import { listUsers } from "@/server/data/users";
import { ROLES } from "@/types";

const RoleOptions = () => <>{ROLES.map((r) => <option key={r} value={r}>{roleLabel[r]}</option>)}</>;

export default async function UsersPage() {
  const me = await requirePage("manage");
  const users = await listUsers();
  return (
    <>
      <PageHeader eyebrow="TEAM" title="Users" subtitle="Who can sign in, and what they can see." />
      <div className="row2">
        <div className="stack">
          <div className="cd">
            <DataTable rows={users} columns={[
              { header: "Name", cell: (u) => <b>{u.name}{u.id === me.id && <span className="you">you</span>}</b> },
              { header: "Username", cell: (u) => <span className="mono">{u.username}</span> },
              { header: "Access", cell: (u) => <StatusPill status={roleLabel[u.role]} /> },
              {
                header: "Change access",
                cell: (u) => u.id === me.id ? <span className="none">—</span> : (
                  <ActionForm key={`${u.id}-${u.role}`} action={changeRole} submit="Set" className="inline-form" buttonClass="link-btn" hidden={{ id: u.id }}>
                    <select name="role" aria-label={`Access for ${u.name}`} defaultValue={u.role}><RoleOptions /></select>
                  </ActionForm>
                ),
              },
              {
                header: "Remove",
                cell: (u) => u.id === me.id ? <span className="none">—</span> : (
                  <ActionForm action={deleteUser} submit="Remove" className="inline" buttonClass="link-btn danger-link" hidden={{ id: u.id }} confirm={`Remove ${u.name}? They will be signed out and can't sign in again.`} />
                ),
              },
            ]} />
            <p className="sub small table-foot"><b>Administrator</b>: everything. <b>Data entry</b>: customers, jobs, appointments and stock counts; no money, prices or users.</p>
          </div>
          <div className="cd">
            <h3>Set a new password</h3>
            <p className="sub small">For someone who forgot theirs. They are signed out everywhere and use the new one next time.</p>
            <ActionForm action={setNewPassword} submit="Set password">
              <Field label="User">
                <select name="id" required defaultValue="">
                  <option value="" disabled>Choose a user</option>
                  {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.username})</option>)}
                </select>
              </Field>
              <Field label="New password" hint="At least 10 characters"><input name="password" type="password" minLength={10} required autoComplete="new-password" /></Field>
            </ActionForm>
          </div>
        </div>
        <div className="cd side">
          <h3>Add a user</h3>
          <ActionForm action={addUser} submit="Add user">
            <Field label="Name" wide><input name="name" required maxLength={200} autoComplete="off" /></Field>
            <Field label="Username" hint="Letters, numbers, . _ -"><input name="username" required minLength={3} maxLength={40} pattern="[A-Za-z0-9._\-]+" autoCapitalize="none" autoComplete="off" /></Field>
            <Field label="Access"><select name="role" defaultValue="data_entry"><RoleOptions /></select></Field>
            <Field label="Password" hint="At least 10 characters. Share it privately." wide><input name="password" type="password" minLength={10} required autoComplete="new-password" /></Field>
          </ActionForm>
        </div>
      </div>
    </>
  );
}
