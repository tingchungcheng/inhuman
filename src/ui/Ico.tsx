import { useSyncExternalStore, type CSSProperties } from "react";
import { getLook, iconSrcSet, iconUrl, onLook, splitIcons } from "../game/render/icons";
import { decoPhoto } from "./avatarPhoto";

export const useLook = () => useSyncExternalStore(onLook, getLook);

/**
 * One size for each place: 20 small marks and pictures inside text, 30 the HUD and headings,
 * 48 menus, abilities and numbers, 60 things you own or pick (40 only where 48 has no room).
 */
export type IcoSize = 20 | 30 | 40 | 48 | 60;

/** One of the game's own pictures (scripts/icons.py), or a decoration such as "hat:banana". Used instead of emoji. */
export function Ico({ n, s = 20, className = "", style }: { n: string; s?: IcoSize; className?: string; style?: CSSProperties }) {
  const src = iconUrl(n) ?? (n.includes(":") ? decoPhoto(n) : undefined);
  if (!src) return null;
  return <img className={`gi ${s > 20 ? `s${s}` : ""} ${className}`} style={style} src={src} srcSet={iconSrcSet(n)} alt="" draggable={false} />;
}

/** Game text in which {name} stands for a picture. */
export function Rich({ text }: { text: string }) {
  return splitIcons(text).map((p, i) => (typeof p === "string" ? p : <Ico key={i} n={p.icon} />));
}
