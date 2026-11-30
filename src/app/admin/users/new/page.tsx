import { redirect } from "next/navigation";
import { requireAdmin, ROLES } from "@/lib/auth";
import { createUser } from "../actions";
import { Heading, Notice } from "../../_components/ui";

export const metadata = { title: "Add New User" };

export default async function NewUser({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!(await requireAdmin())) redirect("/admin");
  const { error } = await searchParams;
  return (
    <div>
      <Heading title="Add New User" />
      <p>Create a brand new user and add them to this site.</p>
      {error && <Notice type="error">{error}</Notice>}
      <form action={createUser}>
        <table className="wp-form-table"><tbody>
          <tr><th><label htmlFor="email">Email (required)</label></th><td><input id="email" name="email" type="email" required className="regular-text" /></td></tr>
          <tr><th><label htmlFor="name">Name</label></th><td><input id="name" name="name" type="text" className="regular-text" /></td></tr>
          <tr><th><label htmlFor="password">Password (required)</label></th><td><input id="password" name="password" type="password" minLength={10} required className="regular-text" autoComplete="new-password" /><p className="description">At least 10 characters. Share it with the user securely; they can change it from their profile.</p></td></tr>
          <tr>
            <th><label htmlFor="role">Role</label></th>
            <td>
              <select id="role" name="role" defaultValue="author">
                {Object.entries(ROLES).map(([r, l]) => <option key={r} value={r}>{l}</option>)}
              </select>
            </td>
          </tr>
        </tbody></table>
        <p className="mt-4"><button className="wp-btn wp-btn-primary">Add New User</button></p>
      </form>
    </div>
  );
}
