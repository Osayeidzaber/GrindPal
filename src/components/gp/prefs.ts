export type Prefs = { large_text: boolean; high_contrast: boolean; reduce_motion: boolean };

const KEY = "gp_prefs";
const CLASSES: [string, keyof Prefs][] = [["gp-large", "large_text"], ["gp-contrast", "high_contrast"], ["gp-reduce", "reduce_motion"]];

/** The same classes the inline boot script reads from localStorage; keep both in sync. */
export function applyPrefs(p: Prefs) {
  const c = document.documentElement.classList;
  CLASSES.forEach(([cls, key]) => c.toggle(cls, p[key]));
  try {
    localStorage.setItem(KEY, JSON.stringify([p.large_text, p.high_contrast, p.reduce_motion]));
  } catch {
    /* private mode: prefs still apply for this page load */
  }
}

/** Clear cached prefs so a logged-out page (e.g. /login) isn't left zoomed after logout. */
export function clearPrefs() {
  const c = document.documentElement.classList;
  CLASSES.forEach(([cls]) => c.remove(cls));
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing cached */
  }
}
