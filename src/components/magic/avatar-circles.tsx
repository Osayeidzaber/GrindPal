// Adapted from Magic UI "AvatarCircles" (https://magicui.design, MIT): initials instead of photos, no outside links.
const HUES = ["var(--mint)", "var(--pink)", "oklch(0.78 0.14 250)", "oklch(0.82 0.15 85)", "oklch(0.75 0.15 300)"];

export function AvatarCircles({ names, max = 5 }: { names: string[]; max?: number }) {
  const extra = names.length - max;
  return (
    <div className="av-row" aria-label={`${names.length} friend${names.length === 1 ? "" : "s"}`}>
      {names.slice(0, max).map((n, i) => (
        <span key={n + i} className="av" title={n} style={{ background: HUES[i % HUES.length] }} aria-hidden>{n.trim().charAt(0).toUpperCase() || "?"}</span>
      ))}
      {extra > 0 && <span className="av av-more" aria-hidden>+{extra}</span>}
    </div>
  );
}
