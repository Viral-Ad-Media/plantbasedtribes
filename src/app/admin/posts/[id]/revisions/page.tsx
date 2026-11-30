import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db, schema } from "@/db";
import { requireStaff } from "@/lib/auth";
import type { PostPayload } from "../../actions";
import { restoreRevision } from "../../actions";
import { Heading, fmtDateTime } from "../../../_components/ui";

export const metadata = { title: "Revisions" };

/** Line diff (LCS); fine for post-sized text. */
function diff(a: string, b: string) {
  const x = a.split("\n");
  const y = b.split("\n");
  const n = x.length;
  const m = y.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: { t: "same" | "del" | "add"; s: string }[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) {
      out.push({ t: "same", s: x[i] });
      i++;
      j++;
    }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ t: "del", s: x[i++] });
    else out.push({ t: "add", s: y[j++] });
  }
  while (i < n) out.push({ t: "del", s: x[i++] });
  while (j < m) out.push({ t: "add", s: y[j++] });
  return out;
}

const FIELDS: [keyof PostPayload, string][] = [
  ["title", "Title"],
  ["excerpt", "Excerpt"],
  ["focusKeyword", "Focus keyword"],
  ["secondaryKeywords", "Secondary keywords"],
  ["seoTitle", "SEO title"],
  ["metaDescription", "Meta description"],
  ["content", "Content"],
];

export default async function Revisions({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ rev?: string }> }) {
  if (!(await requireStaff())) notFound();
  const id = Number((await params).id);
  const [post] = await db.select().from(schema.post).where(eq(schema.post.id, id)).limit(1);
  if (!post) notFound();
  const revs = await db
    .select({ r: schema.revision, author: schema.user.name })
    .from(schema.revision)
    .leftJoin(schema.user, eq(schema.user.id, schema.revision.authorId))
    .where(eq(schema.revision.postId, id))
    .orderBy(desc(schema.revision.createdAt))
    .limit(100);
  const { rev } = await searchParams;
  const sel = revs.find((x) => String(x.r.id) === rev) ?? revs[1] ?? revs[0];
  const current: Record<string, unknown> = { ...post };
  const old = (sel?.r.data ?? {}) as Record<string, unknown>;

  return (
    <div>
      <Heading title={`Compare Revisions of “${post.title}”`} />
      <p>
        <Link href={`/admin/posts/${id}`}>← Go to editor</Link>
      </p>
      {!revs.length ? (
        <p className="mt-4">No revisions yet. A revision is saved every time you save the post.</p>
      ) : (
        <div className="mt-4 grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="wp-postbox !mb-0 self-start">
            <h2>Revisions</h2>
            <ul className="max-h-[60vh] overflow-y-auto">
              {revs.map(({ r, author }) => (
                <li key={r.id} className={`border-b border-[#f0f0f1] px-3 py-2 ${sel?.r.id === r.id ? "bg-[#f0f6fc]" : ""}`}>
                  <Link href={`?rev=${r.id}`} className="font-semibold no-underline">
                    {fmtDateTime(r.createdAt)}
                  </Link>
                  <div className="text-[12px] text-[#646970]">
                    {author ?? "Unknown"} {r.autosave && <span className="seo-badge ok ml-1">Autosave</span>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          {sel && (
            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border border-[#c3c4c7] bg-white px-3 py-2">
                <span>
                  Comparing <strong>{fmtDateTime(sel.r.createdAt)}</strong> (left, removed lines in red) with the <strong>current version</strong> (added lines in green).
                </span>
                <form action={async () => { "use server"; await restoreRevision(sel.r.id); }}>
                  <button className="wp-btn wp-btn-primary">Restore This Revision</button>
                </form>
              </div>
              {FIELDS.map(([k, label]) => {
                const a = String(old[k] ?? "");
                const b = String(current[k] ?? "");
                if (a === b) return null;
                return (
                  <div key={k} className="wp-postbox">
                    <h2>{label}</h2>
                    <pre className="overflow-x-auto p-0 text-[13px] leading-relaxed whitespace-pre-wrap">
                      {diff(a, b).map((d, i) => (
                        <div key={i} className={d.t === "del" ? "bg-[#fcf0f1] text-[#8a2424]" : d.t === "add" ? "bg-[#edfaef] text-[#0a6b2b]" : "text-[#50575e]"}>
                          <span className="inline-block w-5 select-none pl-1">{d.t === "del" ? "−" : d.t === "add" ? "+" : " "}</span>
                          {d.s || " "}
                        </div>
                      ))}
                    </pre>
                  </div>
                );
              })}
              {FIELDS.every(([k]) => String(old[k] ?? "") === String(current[k] ?? "")) && <p>This revision matches the current version.</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
