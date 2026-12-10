type Prefs = { large_text: boolean; high_contrast: boolean; reduce_motion: boolean };

/** Apply display preferences to <html> right away (the shell does the same on every load). */
export function applyPrefs(p: Prefs) {
  const c = document.documentElement.classList;
  c.toggle("gp-large", p.large_text);
  c.toggle("gp-contrast", p.high_contrast);
  c.toggle("gp-reduce", p.reduce_motion);
}
