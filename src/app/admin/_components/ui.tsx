import Link from "next/link";
import { scoreTone } from "@/lib/seo/analyze";

export function Heading({ title, action, children }: { title: string; action?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <>
      <div className="wp-heading">
        <h1>{title}</h1>
        {action && (
          <Link href={action.href} className="wp-btn wp-page-title-action">
            {action.label}
          </Link>
        )}
        {children}
      </div>
      <hr className="wp-hr" />
    </>
  );
}

export function Notice({ type = "success", children }: { type?: "success" | "error" | "warning" | "info"; children: React.ReactNode }) {
  return (
    <div className={`wp-notice wp-notice-${type}`} role={type === "error" ? "alert" : "status"}>
      <p>{children}</p>
    </div>
  );
}

export function SeoBadge({ score, threshold, keyword }: { score: number | null; threshold?: number; keyword?: string | null }) {
  const tone = scoreTone(score, threshold);
  return (
    <span className="inline-flex flex-col gap-0.5">
      <span className={`seo-badge ${tone}`} title={tone === "none" ? "Not analysed yet" : `SEO score ${score}/100`}>
        {score == null ? "N/A" : `${score} / 100`}
      </span>
      {keyword !== undefined && <span className="text-[12px] text-[#646970]">{keyword || <em>No focus keyword</em>}</span>}
    </span>
  );
}

export function Pagination({ page, pages, total, href }: { page: number; pages: number; total: number; href: (p: number) => string }) {
  return (
    <div className="pages">
      <span className="mr-1">{total} item{total === 1 ? "" : "s"}</span>
      {pages > 1 && (
        <>
          {page > 1 ? <Link href={href(1)}>«</Link> : <span className="btn">«</span>}
          {page > 1 ? <Link href={href(page - 1)}>‹</Link> : <span className="btn">‹</span>}
          <span className="px-1">
            {page} of {pages}
          </span>
          {page < pages ? <Link href={href(page + 1)}>›</Link> : <span className="btn">›</span>}
          {page < pages ? <Link href={href(pages)}>»</Link> : <span className="btn">»</span>}
        </>
      )}
    </div>
  );
}

export function fmtDate(d: Date | null | undefined) {
  if (!d) return "";
  return d.toISOString().slice(0, 10).replace(/-/g, "/");
}

export function fmtDateTime(d: Date) {
  return `${fmtDate(d)} at ${d.toISOString().slice(11, 16)}`;
}
