import Link from "next/link";

/** Breadcrumbs for deep pages (study/[id], exam detail). The last crumb is the page you're on. */
export function Crumbs({ items }: { items: { href?: string; label: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="gp-crumbs">
      <ol>
        {items.map((c, i) => (
          <li key={i}>
            {c.href && i < items.length - 1 ? <Link href={c.href} transitionTypes={["gp-back"]}>{c.label}</Link> : <span aria-current="page" title={c.label}>{c.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}
