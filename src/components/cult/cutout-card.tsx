// Adapted from Cult UI "CutoutCard" (https://www.cult-ui.com, MIT): a card with a pin cut into its top-right corner,
// joined by inverted-radius corners. Our tokens; no image slot (we have no shop art).
import type { ReactNode } from "react";

export function CutoutCard({ pin, label, children, dim }: { pin: ReactNode; label?: ReactNode; children: ReactNode; dim?: boolean }) {
  return (
    <article className="cc" data-dim={dim || undefined}>
      <span className="cc-pin">{pin}<i className="cc-corner cc-c1" aria-hidden /><i className="cc-corner cc-c2" aria-hidden /></span>
      {label && <span className="cc-label">{label}</span>}
      {children}
    </article>
  );
}
