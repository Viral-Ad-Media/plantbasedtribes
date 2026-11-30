import { ROLES } from "@/lib/auth";
import { updateUser } from "../users/actions";

export function UserForm({ user, canChangeRole, fromUsers }: { user: { id: string; name: string; email: string; role: string }; canChangeRole: boolean; fromUsers?: boolean }) {
  return (
    <form action={updateUser.bind(null, user.id)}>
      {fromUsers && <input type="hidden" name="from_users" value="1" />}
      <h2 className="wp-section">Name</h2>
      <table className="wp-form-table"><tbody>
        <tr><th>Email</th><td><input type="email" value={user.email} readOnly className="regular-text" /><p className="description">Email addresses can&apos;t be changed here.</p></td></tr>
        <tr><th><label htmlFor="name">Display name</label></th><td><input id="name" name="name" type="text" defaultValue={user.name} className="regular-text" /></td></tr>
        <tr>
          <th><label htmlFor="role">Role</label></th>
          <td>
            {canChangeRole ? (
              <select id="role" name="role" defaultValue={user.role}>
                {Object.entries(ROLES).map(([r, l]) => <option key={r} value={r}>{l}</option>)}
              </select>
            ) : (
              <span>{ROLES[user.role as keyof typeof ROLES] ?? user.role}</span>
            )}
          </td>
        </tr>
      </tbody></table>
      <h2 className="wp-section">Account Management</h2>
      <table className="wp-form-table"><tbody>
        <tr><th><label htmlFor="password">New Password</label></th><td><input id="password" name="password" type="password" minLength={10} className="regular-text" autoComplete="new-password" /><p className="description">Leave blank to keep the current password.</p></td></tr>
      </tbody></table>
      <p className="mt-4"><button className="wp-btn wp-btn-primary">Update {fromUsers ? "User" : "Profile"}</button></p>
    </form>
  );
}
