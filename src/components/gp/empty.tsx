import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

type Mood = "sleepy" | "thinking" | "done" | "grind" | "focus" | "panic";
const ALT: Record<Mood, string> = { sleepy: "Pal, sleepy", thinking: "Pal, thinking", done: "Pal, happy", grind: "Pal, ready to work", focus: "Pal, focused", panic: "Pal, worried" };

/**
 * Empty list: a Pal mood, one sentence and one way forward. Animates in where the last item was
 * (`gp-nothing` rises softly; off under reduced motion).
 */
export function Empty({ mood = "sleepy", text, cta, href, onClick, small }: { mood?: Mood; text: ReactNode; cta?: string; href?: string; onClick?: () => void; small?: boolean }) {
  const size = small ? 64 : 96;
  return (
    <div className="gp-nothing" data-small={small || undefined}>
      <Image src={`/pal/png/${mood}-256.png`} alt={ALT[mood]} width={size} height={size} className="gp-nothing-pal" />
      <p>{text}</p>
      {cta && href && <Link href={href} className="btn">{cta}</Link>}
      {cta && !href && onClick && <button type="button" className="btn" onClick={onClick}>{cta}</button>}
    </div>
  );
}
