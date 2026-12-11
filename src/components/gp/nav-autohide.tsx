"use client";
import { useEffect } from "react";

/** Landing nav: slides away while you scroll down (so it never sits on content), comes back when you scroll up. */
export function NavAutoHide() {
  useEffect(() => {
    let last = window.scrollY;
    const html = document.documentElement;
    const on = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) < 6) return;
      html.toggleAttribute("data-nav-hidden", y > last && y > 160);
      last = y;
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => (window.removeEventListener("scroll", on), html.removeAttribute("data-nav-hidden"));
  }, []);
  return null;
}
