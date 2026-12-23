/**
 * Stage themes. Both themes share the same map and the same weapon/item/enemy
 * mechanics (keyed by id); a theme only swaps names, text, models and events.
 *   cat = cat memes (main stage)
 *   kl  = Kuala Lumpur memes (kept as its own stage)
 */
export type Theme = "cat" | "kl";

let theme: Theme = "cat";

export const getTheme = (): Theme => theme;
export const setTheme = (t: Theme): void => {
  theme = t;
};
