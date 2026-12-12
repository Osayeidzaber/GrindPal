"use client";

/** The preloader itself: hidden unless html[data-intro]. Pure CSS, never blocks clicks. */
export function Intro() {
  return (
    <div className="lp2-intro" aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/pal/png/grind-256.png" alt="" width={76} height={76} />
    </div>
  );
}
