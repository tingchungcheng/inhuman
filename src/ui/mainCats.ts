/** The four headline meme cats (GIFs from Tenor, portraits made for this game; see CREDITS.md). */
import happy from "../assets/main/happy.gif";
import banana from "../assets/main/banana.gif";
import bananaCry from "../assets/main/banana_cry.gif";
import handshake from "../assets/main/handshake.webp";
import sigma from "../assets/main/sigma.gif";
import pHappy from "../assets/portraits/happy.webp";
import pBanana from "../assets/portraits/banana.webp";
import pHandshake from "../assets/portraits/handshake.webp";
import pSigma from "../assets/portraits/sigma.webp";
import type { CatId } from "../game/meta";

export interface MainCat {
  id: CatId;
  name: string;
  zh: string;
  src: string;
  portrait: string;
  color: string;
  /** One-line personality for the bond screen. */
  tagZh: string;
  tagEn: string;
}

export const MAIN_CATS: MainCat[] = [
  { id: "happy", name: "Happy Cat", zh: "Happy Cat", src: happy, portrait: pHappy, color: "#ffcf33", tagZh: "永远在跳舞的开心果", tagEn: "Always dancing, always happy" },
  { id: "banana", name: "Banana Cat", zh: "香蕉猫", src: banana, portrait: pBanana, color: "#ffe135", tagZh: "很容易哭的香蕉", tagEn: "A banana that cries easily" },
  { id: "handshake", name: "Handshake Cat", zh: "握手猫", src: handshake, portrait: pHandshake, color: "#9ad1ff", tagZh: "站着跟你握手的黑猫，嘴很碎", tagEn: "A black cat that stands up to shake your hand, and talks a lot" },
  { id: "sigma", name: "Sigma Cat", zh: "Sigma 猫", src: sigma, portrait: pSigma, color: "#c7cdd6", tagZh: "不需要朋友（其实需要）", tagEn: "Needs no friends (secretly does)" },
];
export const CAT_BY_ID = Object.fromEntries(MAIN_CATS.map((c) => [c.id, c])) as Record<CatId, MainCat>;
export const CAT_GIF = { happy, banana, bananaCry, handshake, sigma };
