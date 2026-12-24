/** Rough text width in ems, so big lettering can be sized to fit its place. `latin`: average width of a letter. */
export const textEms = (s: string, latin = 0.72) => [...s].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 1.1 : latin), 0);
