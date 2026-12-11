// Light haptics on phones that support them. Off when the browser can't vibrate or motion is reduced
// (system setting or GrindPal's Settings → Reduce motion).
const PATTERN = { tap: 8, snap: 6, success: [12, 40, 18] } satisfies Record<string, number | number[]>;

export function haptic(kind: keyof typeof PATTERN) {
  if (typeof navigator === "undefined" || !navigator.vibrate) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("gp-reduce")) return;
  navigator.vibrate(PATTERN[kind]);
}
