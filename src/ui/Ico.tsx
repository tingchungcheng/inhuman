import { useSyncExternalStore, type CSSProperties } from "react";
import { getLook, iconUrl, onLook, splitIcons } from "../game/render/icons";
import { decoPhoto } from "./avatarPhoto";

export const useLook = () => useSyncExternalStore(onLook, getLook);

/** 20 is the size inside text. */
export type IcoSize = 20 | 30 | 40 | 60;

/** One of the game's own pictures (scripts/icons.py), or a decoration such as "hat:banana". Used instead of emoji. */
export function Ico({ n, s = 20, className = "", style }: { n: string; s?: IcoSize; className?: string; style?: CSSProperties }) {
  const src = iconUrl(n) ?? (n.includes(":") ? decoPhoto(n) : undefined);
  if (!src) return null;
  return <img className={`gi ${s > 20 ? `s${s}` : ""} ${className}`} style={style} src={src} alt="" draggable={false} />;
}

/** Game text in which {name} stands for a picture. */
export function Rich({ text }: { text: string }) {
  return splitIcons(text).map((p, i) => (typeof p === "string" ? p : <Ico key={i} n={p.icon} />));
}
