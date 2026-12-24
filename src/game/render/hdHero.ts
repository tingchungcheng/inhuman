import { avatarColor, shade, type Profile } from "./avatar";
import type { FurColors } from "./hdCat";

/** Fur colours for the sculpted cat, matching what the voxel cat derives from the same swatch. */
export const catFur = (fur: string): FurColors => ({ fur, stripe: fur === "#ff9b42" ? "#d9661f" : shade(fur, -0.3), belly: fur === "#ff9b42" ? "#fff3e0" : shade(fur, 0.55) });

/**
 * The sample covers the plain cat only. Clothes, hats and other species are
 * still box parts made for the voxel body, so those players keep the voxel model.
 */
export function hdFurFor(p: Profile | null, theme: "cat" | "kl"): FurColors | null {
  if (!p) return theme === "cat" ? catFur("#ff9b42") : null;
  const plain = p.species === "cat" && p.outfit === "none" && p.hat === "none" && p.eyes === "normal" && p.extra === "none";
  return plain ? catFur(avatarColor(p)) : null;
}
