/**
 * Current UI/game language. Simulation code calls `tr()` when it creates a
 * message, so text follows the language that was active at that moment; the
 * HUD and menus re-render on every change.
 */
export type Lang = "zh" | "en";

let current: Lang = "zh";
const listeners = new Set<(l: Lang) => void>();

export function getLang(): Lang {
  return current;
}

export function setLang(l: Lang): void {
  if (l === current) return;
  current = l;
  if (typeof document !== "undefined") document.documentElement.lang = l === "zh" ? "zh-CN" : "en";
  for (const fn of listeners) fn(l);
}

export function onLang(fn: (l: Lang) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Pick the string for the current language. */
export function tr(zh: string, en: string): string {
  return current === "en" ? en : zh;
}

/** Guess a default from the browser: Chinese locales get 中文, everything else English. */
export function detectLang(): Lang {
  if (typeof navigator === "undefined") return "zh";
  return /^zh/i.test(navigator.language || "") ? "zh" : "en";
}
