"use client";

import { useEffect, useMemo, useState } from "react";

export type TocEntry = { id: string; text: string; level: 2 | 3 };

/** Tracks which heading is currently in view. */
function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string | null>(ids[0] ?? null);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const onScroll = () => {
      const line = 140;
      let current = els[0].id;
      for (const el of els) {
        if (el.getBoundingClientRect().top - line <= 0) current = el.id;
        else break;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ids]);
  return active;
}

function List({ items, active, onPick }: { items: TocEntry[]; active: string | null; onPick?: () => void }) {
  let n = 0;
  return (
    <ol className="toc-list">
      {items.map((t) => {
        if (t.level === 2) n++;
        return (
          <li key={t.id} className={t.level === 3 ? "toc-sub" : undefined}>
            <a href={`#${t.id}`} aria-current={active === t.id ? "location" : undefined} onClick={onPick}>
              {t.level === 2 && <span className="toc-num">{String(n).padStart(2, "0")}</span>}
              <span>{t.text}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

/** Sticky sidebar version, desktop only. */
export function TocSidebar({ items }: { items: TocEntry[] }) {
  const ids = useMemo(() => items.map((i) => i.id), [items]);
  const active = useActiveHeading(ids);
  return (
    <nav aria-label="Table of contents" className="toc">
      <p className="eyebrow">On this page</p>
      <List items={items} active={active} />
    </nav>
  );
}

/** Collapsible version shown above the article on smaller screens. */
export function TocInline({ items }: { items: TocEntry[] }) {
  const [open, setOpen] = useState(false);
  const sections = items.filter((i) => i.level === 2).length;
  return (
    <details className="toc-inline" open={open} onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}>
      <summary>
        <span className="font-semibold text-ink">Table of contents</span>
        <span className="text-[13px] text-muted">{sections} sections</span>
      </summary>
      <List items={items} active={null} onPick={() => setOpen(false)} />
    </details>
  );
}

/** Thin bar under the header that fills as you read. */
export function ReadingProgress() {
  const [p, setP] = useState(0);
  useEffect(() => {
    const onScroll = () => {
      const el = document.getElementById("article-body");
      if (!el) return;
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight * 0.6;
      setP(Math.min(1, Math.max(0, (-r.top + window.innerHeight * 0.2) / Math.max(1, total))));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  return <div aria-hidden="true" className="reading-progress" style={{ transform: `scaleX(${p})` }} />;
}
