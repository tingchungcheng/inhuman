import type { Lang } from "../../i18n/lang";
import { HUMAN_JOINTS, humanoid, type Model, type Part, type Role } from "./characters";
import { catFolk } from "./catModels";

/**
 * Player avatar built from the profile the player makes in the character
 * creator. Everything is voxel boxes on the humanoid rig, so the game's
 * animations work for every species.
 */
export type Species = "human" | "cat" | "dog" | "croc" | "monkey";
export interface Profile {
  id: string;
  name: string;
  species: Species;
  color: number;
  hat: string;
  eyes: string;
  outfit: string;
  extra: string;
}

type V3 = [number, number, number];
const P = (role: Role, s: V3, p: V3, c: string): Part => ({ role, s, p, c });

export const SPECIES: { id: Species; zh: string; en: string }[] = [
  { id: "human", zh: "人类（大概）", en: "Human (probably)" },
  { id: "cat", zh: "猫", en: "Cat" },
  { id: "dog", zh: "狗", en: "Dog" },
  { id: "croc", zh: "砂拉越鳄鱼", en: "Sarawak Croc" },
  { id: "monkey", zh: "猴子", en: "Monkey" },
];

export const COLORS: Record<Species, { c: string; zh: string; en: string }[]> = {
  human: [
    { c: "#f6d2b8", zh: "浅色", en: "Light" }, { c: "#eebf98", zh: "暖米色", en: "Warm beige" }, { c: "#d39a6a", zh: "焦糖", en: "Caramel" },
    { c: "#a86b45", zh: "棕色", en: "Brown" }, { c: "#6e4429", zh: "深棕", en: "Deep brown" }, { c: "#8fd16a", zh: "绿巨人", en: "Hulk green" },
    { c: "#7ab8ff", zh: "阿凡达", en: "Avatar blue" }, { c: "#c9a6ff", zh: "外星人", en: "Alien" },
  ],
  cat: [
    { c: "#ff9b42", zh: "胖橘", en: "Chonky orange" }, { c: "#3a3a40", zh: "黑猫警长", en: "Black" }, { c: "#f2f2f2", zh: "雪白", en: "Snow" },
    { c: "#9aa3ad", zh: "蓝灰", en: "Grey" }, { c: "#c9a27a", zh: "奶茶", en: "Milk tea" }, { c: "#7b5a43", zh: "狸花", en: "Tabby" },
    { c: "#ff7ac0", zh: "芭比粉", en: "Barbie pink" }, { c: "#62d2a2", zh: "薄荷", en: "Mint" },
  ],
  dog: [
    { c: "#e0a050", zh: "柴犬黄", en: "Shiba" }, { c: "#f5ead8", zh: "萨摩耶白", en: "Samoyed" }, { c: "#5b4636", zh: "巧克力", en: "Chocolate" },
    { c: "#2f2f35", zh: "黑", en: "Black" }, { c: "#d9b98c", zh: "金毛", en: "Golden" }, { c: "#a3a8b0", zh: "雪纳瑞灰", en: "Schnauzer" },
    { c: "#ff9f9f", zh: "粉红", en: "Pink" }, { c: "#7ec8ff", zh: "天蓝", en: "Sky" },
  ],
  croc: [
    { c: "#4f8a3c", zh: "沼泽绿", en: "Swamp" }, { c: "#6b7f3a", zh: "橄榄", en: "Olive" }, { c: "#3e5f4a", zh: "深林", en: "Forest" },
    { c: "#8a8f5a", zh: "泥巴", en: "Mud" }, { c: "#2f4f3f", zh: "老鳄鱼", en: "Old croc" }, { c: "#c9d65a", zh: "荧光", en: "Neon" },
    { c: "#ff8a3d", zh: "橙色", en: "Orange" }, { c: "#9a7cff", zh: "紫鳄", en: "Purple" },
  ],
  monkey: [
    { c: "#8a5a3a", zh: "长鼻猴棕", en: "Proboscis" }, { c: "#b07a4a", zh: "猕猴", en: "Macaque" }, { c: "#4a3a32", zh: "黑叶猴", en: "Langur" },
    { c: "#d08a3a", zh: "红毛猩猩", en: "Orangutan" }, { c: "#c8c0b0", zh: "银背", en: "Silverback" }, { c: "#6a5a4a", zh: "可可", en: "Cocoa" },
    { c: "#ffd23f", zh: "香蕉黄", en: "Banana" }, { c: "#4fc3f7", zh: "蓝屁股", en: "Blue butt" },
  ],
};

export interface Choice {
  id: string;
  zh: string;
  en: string;
}
const ch = (id: string, zh: string, en: string): Choice => ({ id, zh, en });

export const HATS: Choice[] = [
  ch("none", "不戴", "None"), ch("crown", "皇冠", "Crown"), ch("party", "派对帽", "Party hat"),
  ch("cone", "交通锥", "Traffic cone"), ch("propeller", "竹蜻蜓", "Propeller cap"), ch("chef", "厨师帽", "Chef hat"),
  ch("durian", "榴莲头盔", "Durian helmet"), ch("bucket", "水桶", "Bucket"),
  ch("catears", "猫耳发箍", "Cat-ear headband"), ch("halo", "天使光环", "Halo"), ch("viking", "维京头盔", "Viking helmet"),
  ch("banana", "香蕉皮头套", "Banana peel hood"), ch("tiara", "公主皇冠", "Tiara"), ch("godcrown", "神之皇冠", "Crown of the Gods"),
  ch("manager", "主管油头", "Manager slick-back"),
];
export const EYES: Choice[] = [
  ch("normal", "正常", "Normal"), ch("shades", "墨镜", "Shades"), ch("heart", "爱心眼", "Heart eyes"),
  ch("googly", "大眼仔", "Googly eyes"), ch("laser", "激光眼", "Laser eyes"), ch("monocle", "单片眼镜", "Monocle"),
  ch("sleepy", "没睡醒", "Sleepy"), ch("dizzy", "转圈圈", "Dizzy"),
  ch("starry", "星星眼", "Starry eyes"), ch("happy", "Happy 眯眯眼", "Happy squint"), ch("sigma", "Sigma 挑眉", "Sigma brow"),
  ch("anime", "少女漫画眼", "Anime sparkle"), ch("galaxy", "宇宙之眼", "Galaxy eyes"),
  ch("manager", "主管黑框眼镜", "Manager glasses"),
];
export const OUTFITS: Choice[] = [
  ch("none", "什么都不穿", "Nothing"), ch("batik", "蜡染衫", "Batik shirt"), ch("suit", "西装领带", "Suit and tie"),
  ch("cape", "超人披风", "Hero cape"), ch("singlet", "白背心", "White singlet"), ch("hawaii", "夏威夷衫", "Hawaiian shirt"),
  ch("rider", "外卖骑手", "Delivery rider"), ch("tutu", "芭蕾舞裙", "Tutu"),
  ch("hoodie", "宅宅卫衣", "Cosy hoodie"), ch("bananasuit", "香蕉全身装", "Banana suit"), ch("tux", "燕尾服", "Tuxedo"),
  ch("jacket", "Sigma 皮衣", "Sigma leather jacket"), ch("kimono", "和服", "Kimono"), ch("astronaut", "宇航服", "Space suit"),
  ch("manager", "主管西装", "Manager suit"),
];
export const EXTRAS: Choice[] = [
  ch("none", "没有", "None"), ch("moustache", "八字胡", "Moustache"), ch("fish", "叼一条鱼", "Fish in mouth"),
  ch("pacifier", "奶嘴", "Pacifier"), ch("bobba", "珍珠奶茶", "Bubble tea"), ch("gum", "吹泡泡糖", "Bubble gum"),
  ch("rose", "咬玫瑰", "Rose"), ch("slipper", "手拿拖鞋", "Slipper in hand"),
  ch("chain", "大金链子", "Gold chain"), ch("paw", "捂嘴", "Paw over mouth"), ch("heart", "头顶爱心", "Floating heart"),
  ch("aura", "霸气光环", "Power aura"), ch("manager", "主管的咖啡和报表", "Manager coffee and report"),
];

export const NAME_IDEAS: Record<Lang, string[]> = {
  zh: ["喵大侠", "Captain Nap", "鳄鱼哥", "Kopi Peng", "不是人", "Sir Meow", "铲屎官", "Tikus Hunter"],
  en: ["Sir Meow", "Captain Nap", "Professor Croc", "Kopi Peng", "Not A Human", "Meowzart", "Litter Boss", "Tikus Hunter"],
};

export const newProfileId = (): string => `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
export const defaultProfile = (): Profile => ({ id: newProfileId(), name: "", species: "cat", color: 0, hat: "none", eyes: "normal", outfit: "none", extra: "none" });

const OLD_KEY = "inhuman.profile.v1";
const KEY = "inhuman.profiles.v1";

/** Several saved characters; one is active. */
export interface ProfileStore {
  active: string;
  list: Profile[];
}

/** Saved characters may wear a hat that no longer exists. */
const dropRemoved = (p: Profile): Profile => (HATS.some((h) => h.id === p.hat) ? p : { ...p, hat: "none" });

export function loadProfiles(): ProfileStore {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const st = JSON.parse(raw) as ProfileStore;
      const list = (st.list ?? []).map((p) => dropRemoved({ ...defaultProfile(), ...p }));
      return { active: list.some((p) => p.id === st.active) ? st.active : (list[0]?.id ?? ""), list };
    }
    const old = localStorage.getItem(OLD_KEY);
    if (old) {
      const p = dropRemoved({ ...defaultProfile(), ...(JSON.parse(old) as Partial<Profile>) });
      return { active: p.id, list: [p] };
    }
  } catch {
    /* corrupted: start fresh */
  }
  return { active: "", list: [] };
}

export function saveProfiles(st: ProfileStore): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(st));
  } catch {
    /* private mode */
  }
  const a = activeProfile(st);
  setPlayerAvatar(a ? buildAvatar(a) : null);
}

export const activeProfile = (st: ProfileStore): Profile | null => st.list.find((p) => p.id === st.active) ?? null;

export function upsertProfile(st: ProfileStore, p: Profile): ProfileStore {
  const i = st.list.findIndex((x) => x.id === p.id);
  const list = i >= 0 ? st.list.map((x) => (x.id === p.id ? p : x)) : [...st.list, p];
  return { active: p.id, list };
}

export function removeProfile(st: ProfileStore, id: string): ProfileStore {
  const list = st.list.filter((p) => p.id !== id);
  return { active: st.active === id ? (list[0]?.id ?? "") : st.active, list };
}

let playerAvatar: Model | null = null;
export const getPlayerAvatar = (): Model | null => playerAvatar;
export const setPlayerAvatar = (m: Model | null): void => {
  playerAvatar = m;
};

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

/** Head-space anchors: where the mouth sits (snouts push it forward). */
interface Face {
  mouthZ: number;
  mouthY: number;
}

function base(species: Species, fur: string): { model: Model; face: Face } {
  const light = shade(fur, 0.55);
  const dark = shade(fur, -0.3);
  switch (species) {
    case "cat":
      return { model: catFolk({ fur, belly: light, stripe: dark, top: fur }), face: { mouthZ: 0.235, mouthY: 0.1 } };
    case "dog": {
      const m = humanoid({ skin: fur, hair: fur, hairStyle: "bald", top: fur, bottom: fur, shoes: light });
      m.parts.push(
        P("head", [0.26, 0.16, 0.14], [0, 0.11, 0.27], light), // snout
        P("head", [0.1, 0.07, 0.04], [0, 0.17, 0.35], "#1b1b1f"), // nose
        P("head", [0.1, 0.3, 0.16], [0.27, 0.22, -0.02], dark), // floppy ears
        P("head", [0.1, 0.3, 0.16], [-0.27, 0.22, -0.02], dark),
        P("head", [0.08, 0.04, 0.02], [0, 0.04, 0.345], "#ff7a9a"), // tongue
        P("body", [0.28, 0.3, 0.02], [0, 0.24, 0.16], light),
        P("body", [0.1, 0.1, 0.3], [0, 0.1, -0.3], fur), // tail
        P("body", [0.1, 0.24, 0.1], [0, 0.26, -0.44], fur),
      );
      return { model: m, face: { mouthZ: 0.35, mouthY: 0.07 } };
    }
    case "croc": {
      const m = humanoid({ skin: fur, hair: fur, hairStyle: "bald", top: fur, bottom: fur, shoes: dark });
      m.parts.push(
        P("head", [0.4, 0.14, 0.36], [0, 0.07, 0.36], fur), // long snout
        P("head", [0.38, 0.03, 0.34], [0, 0.0, 0.36], light),
        P("head", [0.04, 0.04, 0.03], [0.12, 0.15, 0.53], dark), // nostrils
        P("head", [0.04, 0.04, 0.03], [-0.12, 0.15, 0.53], dark),
        P("head", [0.12, 0.1, 0.12], [0.12, 0.47, 0.12], fur), // eye bumps
        P("head", [0.12, 0.1, 0.12], [-0.12, 0.47, 0.12], fur),
      );
      for (const z of [0.24, 0.34, 0.44]) for (const x of [0.18, -0.18]) m.parts.push(P("head", [0.03, 0.05, 0.03], [x, 0.03, z], "#ffffff")); // teeth
      for (let i = 0; i < 4; i++) m.parts.push(P("body", [0.1, 0.07, 0.08], [0, 0.48 - i * 0.12, -0.17], dark)); // back ridges
      m.parts.push(
        P("body", [0.3, 0.32, 0.02], [0, 0.25, 0.16], light),
        P("body", [0.2, 0.16, 0.36], [0, 0.04, -0.32], fur), // thick tail
        P("body", [0.12, 0.1, 0.32], [0, -0.02, -0.64], fur),
        P("body", [0.06, 0.05, 0.3], [0, 0.04, -0.4], dark),
      );
      return { model: m, face: { mouthZ: 0.55, mouthY: 0.04 } };
    }
    case "monkey": {
      const m = humanoid({ skin: fur, hair: fur, hairStyle: "bald", top: fur, bottom: fur, shoes: dark });
      m.parts.push(
        P("head", [0.36, 0.3, 0.02], [0, 0.17, 0.215], "#f0c9a0"), // face patch
        P("head", [0.22, 0.12, 0.06], [0, 0.08, 0.23], "#e3b08a"), // muzzle
        P("head", [0.12, 0.16, 0.06], [0.28, 0.24, 0], "#e3b08a"), // ears
        P("head", [0.12, 0.16, 0.06], [-0.28, 0.24, 0], "#e3b08a"),
        P("head", [0.3, 0.06, 0.1], [0, 0.46, 0.12], dark), // brow tuft
        P("body", [0.08, 0.08, 0.3], [0, 0.04, -0.3], fur), // curly tail
        P("body", [0.08, 0.3, 0.08], [0, 0.18, -0.46], fur),
        P("body", [0.08, 0.08, 0.2], [0, 0.34, -0.38], fur),
      );
      // re-colour eyes/mouth in front of the patch
      m.parts.push(P("head", [0.07, 0.08, 0.02], [0.1, 0.22, 0.228], "#1b1b1f"), P("head", [0.07, 0.08, 0.02], [-0.1, 0.22, 0.228], "#1b1b1f"));
      return { model: m, face: { mouthZ: 0.27, mouthY: 0.07 } };
    }
    default: {
      const m = humanoid({ skin: fur, hair: "#1b1b1f", hairStyle: "short", top: "#e5e7eb", bottom: "#26324a", shoes: "#f1f5f9" });
      return { model: m, face: { mouthZ: 0.23, mouthY: 0.1 } };
    }
  }
}

function hatParts(id: string): Part[] {
  const H = (s: V3, p: V3, c: string) => P("head", s, p, c);
  switch (id) {
    case "crown":
      return [H([0.4, 0.1, 0.4], [0, 0.5, 0], "#ffd23f"), ...[[0.15, 0.15], [-0.15, 0.15], [0.15, -0.15], [-0.15, -0.15], [0, 0.18]].map(([x, z]) => H([0.08, 0.14, 0.08], [x!, 0.6, z!], "#ffd23f")), H([0.07, 0.07, 0.02], [0, 0.52, 0.21], "#ff3b3b")];
    case "party":
      return [H([0.3, 0.1, 0.3], [0, 0.5, 0], "#ff4fa3"), H([0.22, 0.12, 0.22], [0, 0.61, 0], "#22e3ff"), H([0.14, 0.12, 0.14], [0, 0.72, 0], "#ffd23f"), H([0.07, 0.1, 0.07], [0, 0.82, 0], "#ff4fa3"), H([0.1, 0.08, 0.1], [0, 0.9, 0], "#ffffff")];
    case "cone":
      return [H([0.5, 0.05, 0.5], [0, 0.46, 0], "#f97316"), H([0.34, 0.14, 0.34], [0, 0.55, 0], "#f97316"), H([0.27, 0.08, 0.27], [0, 0.66, 0], "#ffffff"), H([0.2, 0.14, 0.2], [0, 0.77, 0], "#f97316"), H([0.12, 0.1, 0.12], [0, 0.89, 0], "#f97316")];
    case "propeller":
      return [H([0.48, 0.1, 0.46], [0, 0.48, 0], "#2f7de1"), H([0.24, 0.04, 0.2], [0, 0.48, 0.28], "#ffd23f"), H([0.03, 0.14, 0.03], [0, 0.6, 0], "#111111"), H([0.7, 0.03, 0.08], [0, 0.68, 0], "#ff3b3b"), H([0.08, 0.03, 0.7], [0, 0.685, 0], "#22c55e")];
    case "chef":
      return [H([0.48, 0.1, 0.46], [0, 0.48, 0], "#ffffff"), H([0.4, 0.3, 0.4], [0, 0.66, 0], "#f8fafc"), H([0.5, 0.14, 0.5], [0, 0.84, 0], "#ffffff")];
    case "durian": {
      const out = [H([0.54, 0.24, 0.5], [0, 0.52, 0], "#8bbf3a")];
      for (const [x, y, z] of [[0, 0.68, 0], [0.18, 0.64, 0.14], [-0.18, 0.64, 0.14], [0.18, 0.64, -0.14], [-0.18, 0.64, -0.14], [0.28, 0.52, 0], [-0.28, 0.52, 0], [0, 0.52, 0.26], [0, 0.6, -0.26]] as const) out.push(H([0.07, 0.09, 0.07], [x, y, z], "#5f8f25"));
      return out;
    }
    case "bucket":
      return [H([0.5, 0.34, 0.5], [0, 0.48, 0], "#3b82f6"), H([0.52, 0.04, 0.52], [0, 0.31, 0], "#1d4ed8"), H([0.04, 0.2, 0.04], [0.27, 0.4, 0], "#d1d5db")];
    case "catears":
      return [H([0.5, 0.04, 0.08], [0, 0.47, 0.02], "#ff4fa3"), H([0.12, 0.16, 0.06], [0.16, 0.56, 0.02], "#ff4fa3"), H([0.12, 0.16, 0.06], [-0.16, 0.56, 0.02], "#ff4fa3"), H([0.06, 0.09, 0.02], [0.16, 0.55, 0.06], "#ffd1e8"), H([0.06, 0.09, 0.02], [-0.16, 0.55, 0.06], "#ffd1e8")];
    case "halo":
      return [H([0.4, 0.03, 0.08], [0, 0.72, 0.16], "#fff59d"), H([0.4, 0.03, 0.08], [0, 0.72, -0.16], "#fff59d"), H([0.08, 0.03, 0.32], [0.16, 0.72, 0], "#fff59d"), H([0.08, 0.03, 0.32], [-0.16, 0.72, 0], "#fff59d")];
    case "viking":
      return [H([0.5, 0.18, 0.48], [0, 0.52, 0], "#9ca3af"), H([0.52, 0.04, 0.5], [0, 0.44, 0], "#b45309"), H([0.1, 0.1, 0.1], [0.3, 0.58, 0], "#f5f5dc"), H([0.08, 0.16, 0.08], [0.36, 0.7, 0], "#f5f5dc"), H([0.1, 0.1, 0.1], [-0.3, 0.58, 0], "#f5f5dc"), H([0.08, 0.16, 0.08], [-0.36, 0.7, 0], "#f5f5dc")];
    case "banana":
      return [H([0.54, 0.3, 0.52], [0, 0.5, -0.02], "#ffe135"), H([0.3, 0.16, 0.3], [0, 0.7, -0.02], "#ffe135"), H([0.1, 0.12, 0.1], [0, 0.84, -0.02], "#6b4f1d"), H([0.12, 0.4, 0.06], [0.27, 0.24, -0.02], "#ffe135"), H([0.12, 0.4, 0.06], [-0.27, 0.24, -0.02], "#ffe135"), H([0.4, 0.1, 0.06], [0, 0.5, -0.27], "#f2c200")];
    case "tiara":
      return [H([0.36, 0.05, 0.06], [0, 0.48, 0.14], "#e5e7eb"), H([0.06, 0.12, 0.04], [0, 0.56, 0.16], "#e5e7eb"), H([0.05, 0.05, 0.03], [0, 0.6, 0.18], "#ff4fa3"), H([0.05, 0.08, 0.04], [0.12, 0.53, 0.15], "#e5e7eb"), H([0.05, 0.08, 0.04], [-0.12, 0.53, 0.15], "#e5e7eb")];
    case "godcrown": {
      const out = [H([0.46, 0.12, 0.46], [0, 0.52, 0], "#ffd700"), H([0.5, 0.03, 0.5], [0, 0.46, 0], "#fff3a0")];
      for (const [x, z] of [[0.18, 0.18], [-0.18, 0.18], [0.18, -0.18], [-0.18, -0.18], [0, 0.2], [0, -0.2], [0.2, 0], [-0.2, 0]] as const) out.push(H([0.07, 0.2, 0.07], [x, 0.66, z], "#ffd700"));
      out.push(H([0.1, 0.1, 0.03], [0, 0.55, 0.235], "#22e3ff"), H([0.06, 0.06, 0.03], [0.14, 0.55, 0.235], "#ff3b3b"), H([0.06, 0.06, 0.03], [-0.14, 0.55, 0.235], "#7CFC00"), H([0.5, 0.02, 0.1], [0, 0.95, 0], "#fff59d"), H([0.1, 0.02, 0.5], [0, 0.95, 0], "#fff59d"));
      return out;
    }
    case "manager":
      return [H([0.52, 0.12, 0.48], [0, 0.48, -0.01], "#3b2a20"), H([0.5, 0.26, 0.08], [0, 0.32, -0.21], "#3b2a20"), H([0.4, 0.06, 0.1], [0.05, 0.5, 0.2], "#4d382b"), H([0.08, 0.03, 0.44], [0.12, 0.55, 0], "#7a5b48"), H([0.05, 0.03, 0.42], [-0.04, 0.55, 0], "#5b4334")];
    default:
      return [];
  }
}

function eyeParts(id: string, skin: string): Part[] {
  const H = (s: V3, p: V3, c: string) => P("head", s, p, c);
  const L = 0.1, R = -0.1, Y = 0.22, Z = 0.232;
  switch (id) {
    case "shades":
      return [H([0.42, 0.05, 0.02], [0, 0.26, Z], "#111111"), H([0.16, 0.1, 0.03], [L, 0.22, Z], "#111111"), H([0.16, 0.1, 0.03], [R, 0.22, Z], "#111111"), H([0.04, 0.03, 0.01], [0.06, 0.24, Z + 0.016], "#ffffff"), H([0.04, 0.03, 0.01], [-0.14, 0.24, Z + 0.016], "#ffffff")];
    case "heart":
      return [L, R].flatMap((x) => [H([0.05, 0.06, 0.02], [x - 0.03, 0.24, Z], "#ff2d55"), H([0.05, 0.06, 0.02], [x + 0.03, 0.24, Z], "#ff2d55"), H([0.08, 0.05, 0.02], [x, 0.2, Z], "#ff2d55"), H([0.04, 0.03, 0.02], [x, 0.17, Z], "#ff2d55")]);
    case "googly":
      return [H([0.16, 0.16, 0.04], [0.11, 0.24, Z], "#ffffff"), H([0.12, 0.12, 0.04], [-0.1, 0.23, Z], "#ffffff"), H([0.07, 0.07, 0.02], [0.13, 0.21, Z + 0.03], "#111111"), H([0.05, 0.05, 0.02], [-0.07, 0.26, Z + 0.03], "#111111")];
    case "laser":
      return [H([0.08, 0.08, 0.02], [L, Y, Z], "#ff2020"), H([0.08, 0.08, 0.02], [R, Y, Z], "#ff2020"), H([0.03, 0.03, 0.9], [L, Y, Z + 0.46], "#ff4040"), H([0.03, 0.03, 0.9], [R, Y, Z + 0.46], "#ff4040")];
    case "monocle":
      return [H([0.16, 0.03, 0.02], [L, 0.3, Z], "#d4a017"), H([0.16, 0.03, 0.02], [L, 0.14, Z], "#d4a017"), H([0.03, 0.16, 0.02], [L + 0.07, 0.22, Z], "#d4a017"), H([0.03, 0.16, 0.02], [L - 0.07, 0.22, Z], "#d4a017"), H([0.02, 0.3, 0.02], [L + 0.08, 0.02, Z], "#d4a017")];
    case "sleepy":
      return [H([0.1, 0.06, 0.02], [L, 0.25, Z], skin), H([0.1, 0.06, 0.02], [R, 0.25, Z], skin), H([0.1, 0.02, 0.02], [L, 0.215, Z + 0.005], "#1b1b1f"), H([0.1, 0.02, 0.02], [R, 0.215, Z + 0.005], "#1b1b1f"), H([0.06, 0.1, 0.02], [0.05, 0.06, Z], "#9fd8ff")];
    case "starry":
      return [L, R].flatMap((x) => [H([0.1, 0.04, 0.02], [x, Y, Z], "#ffd23f"), H([0.04, 0.1, 0.02], [x, Y, Z], "#ffd23f"), H([0.03, 0.03, 0.02], [x, Y, Z + 0.01], "#ffffff")]);
    case "happy":
      return [L, R].flatMap((x) => [H([0.1, 0.06, 0.02], [x, 0.23, Z], skin), H([0.04, 0.025, 0.02], [x - 0.035, 0.215, Z + 0.005], "#1b1b1f"), H([0.04, 0.025, 0.02], [x + 0.035, 0.215, Z + 0.005], "#1b1b1f"), H([0.03, 0.025, 0.02], [x, 0.235, Z + 0.005], "#1b1b1f")]);
    case "sigma":
      return [H([0.12, 0.03, 0.02], [L, 0.31, Z], "#1b1b1f"), H([0.12, 0.03, 0.02], [R, 0.28, Z], "#1b1b1f"), H([0.09, 0.05, 0.02], [L, 0.22, Z], "#fff7c2"), H([0.09, 0.05, 0.02], [R, 0.22, Z], "#fff7c2"), H([0.03, 0.05, 0.02], [L, 0.22, Z + 0.005], "#1b1b1f"), H([0.03, 0.05, 0.02], [R, 0.22, Z + 0.005], "#1b1b1f")];
    case "anime":
      return [L, R].flatMap((x) => [H([0.12, 0.15, 0.02], [x, 0.22, Z], "#1b1b1f"), H([0.08, 0.1, 0.02], [x, 0.21, Z + 0.004], "#3b82f6"), H([0.04, 0.04, 0.02], [x + 0.02, 0.25, Z + 0.008], "#ffffff"), H([0.02, 0.02, 0.02], [x - 0.025, 0.19, Z + 0.008], "#ffffff")]);
    case "galaxy":
      return [L, R].flatMap((x) => [H([0.12, 0.12, 0.02], [x, Y, Z], "#4c1d95"), H([0.06, 0.06, 0.02], [x, Y, Z + 0.004], "#ec4899"), H([0.02, 0.02, 0.02], [x + 0.03, Y + 0.03, Z + 0.008], "#ffffff"), H([0.02, 0.02, 0.02], [x - 0.03, Y - 0.02, Z + 0.008], "#a5f3fc")]);
    case "dizzy":
      return [L, R].flatMap((x) => [H([0.1, 0.1, 0.02], [x, Y, Z], "#ffffff"), H([0.1, 0.02, 0.02], [x, Y, Z + 0.01], "#1b1b1f"), H([0.02, 0.1, 0.02], [x, Y, Z + 0.01], "#1b1b1f")]);
    case "manager":
      return [...[L, R].flatMap((x) => [H([0.17, 0.03, 0.03], [x, 0.29, Z], "#111827"), H([0.17, 0.03, 0.03], [x, 0.16, Z], "#111827"), H([0.03, 0.14, 0.03], [x + 0.075, 0.225, Z], "#111827"), H([0.03, 0.14, 0.03], [x - 0.075, 0.225, Z], "#111827"), H([0.05, 0.03, 0.01], [x + 0.03, 0.26, Z + 0.008], "#ffffff")]), H([0.06, 0.03, 0.03], [0, 0.26, Z], "#111827")];
    default:
      return [];
  }
}

function outfitParts(id: string): Part[] {
  const B = (s: V3, p: V3, c: string) => P("body", s, p, c);
  const shirt = (c: string, dots?: string): Part[] => {
    const out = [B([0.54, 0.46, 0.37], [0, 0.27, 0], c), P("armL", [0.17, 0.18, 0.19], [0, -0.06, 0], c), P("armR", [0.17, 0.18, 0.19], [0, -0.06, 0], c)];
    if (dots) for (const [x, y] of [[0.14, 0.4], [-0.12, 0.3], [0.05, 0.16], [-0.16, 0.12], [0.18, 0.22]] as const) out.push(B([0.08, 0.08, 0.02], [x, y, 0.19], dots));
    return out;
  };
  switch (id) {
    case "batik":
      return [...shirt("#7c3aed", "#ffd23f"), B([0.08, 0.06, 0.02], [0, 0.46, 0.19], "#f8fafc")];
    case "suit":
      return [...shirt("#1f2937"), B([0.14, 0.3, 0.02], [0, 0.32, 0.19], "#f8fafc"), B([0.07, 0.26, 0.02], [0, 0.3, 0.2], "#dc2626"), P("legL", [0.18, 0.3, 0.2], [0, -0.15, 0], "#1f2937"), P("legR", [0.18, 0.3, 0.2], [0, -0.15, 0], "#1f2937")];
    case "cape":
      return [B([0.56, 0.62, 0.04], [0, 0.18, -0.2], "#dc2626"), B([0.5, 0.06, 0.34], [0, 0.48, 0], "#dc2626"), B([0.14, 0.14, 0.02], [0, 0.3, 0.17], "#ffd23f")];
    case "singlet":
      return [B([0.52, 0.42, 0.36], [0, 0.23, 0], "#f8fafc"), B([0.06, 0.1, 0.33], [0.17, 0.46, 0], "#f8fafc"), B([0.06, 0.1, 0.33], [-0.17, 0.46, 0], "#f8fafc"), P("legL", [0.18, 0.18, 0.2], [0, -0.09, 0], "#2563eb"), P("legR", [0.18, 0.18, 0.2], [0, -0.09, 0], "#2563eb")];
    case "hawaii":
      return [...shirt("#22d3ee", "#ff4fa3"), B([0.1, 0.1, 0.02], [0.1, 0.36, 0.195], "#ffd23f")];
    case "rider":
      return [...shirt("#16a34a"), B([0.4, 0.4, 0.26], [0, 0.32, -0.3], "#16a34a"), B([0.3, 0.06, 0.02], [0, 0.4, -0.44], "#f8fafc")];
    case "hoodie":
      return [...shirt("#8b5cf6"), B([0.5, 0.2, 0.2], [0, 0.48, -0.22], "#7c3aed"), B([0.24, 0.1, 0.02], [0, 0.16, 0.19], "#6d28d9"), B([0.02, 0.14, 0.02], [0.06, 0.38, 0.19], "#f8fafc"), B([0.02, 0.14, 0.02], [-0.06, 0.38, 0.19], "#f8fafc")];
    case "bananasuit":
      return [...shirt("#ffe135"), B([0.18, 0.5, 0.08], [0.24, 0.1, 0.17], "#f2c200"), B([0.18, 0.5, 0.08], [-0.24, 0.1, 0.17], "#f2c200"), P("legL", [0.18, 0.3, 0.2], [0, -0.15, 0], "#ffe135"), P("legR", [0.18, 0.3, 0.2], [0, -0.15, 0], "#ffe135")];
    case "tux":
      return [...shirt("#111111"), B([0.18, 0.36, 0.02], [0, 0.3, 0.19], "#f8fafc"), B([0.14, 0.06, 0.03], [0, 0.46, 0.2], "#111111"), B([0.4, 0.3, 0.06], [0, -0.02, -0.2], "#111111"), P("legL", [0.18, 0.3, 0.2], [0, -0.15, 0], "#111111"), P("legR", [0.18, 0.3, 0.2], [0, -0.15, 0], "#111111")];
    case "jacket":
      return [...shirt("#18181b"), B([0.16, 0.4, 0.02], [0, 0.28, 0.19], "#e5e7eb"), B([0.04, 0.36, 0.03], [0.1, 0.28, 0.2], "#9ca3af"), B([0.56, 0.1, 0.4], [0, 0.48, 0], "#27272a")];
    case "kimono":
      return [...shirt("#e11d48", "#fde68a"), B([0.56, 0.1, 0.39], [0, 0.18, 0], "#1e3a8a"), B([0.18, 0.14, 0.06], [0, 0.18, -0.22], "#1e3a8a"), B([0.2, 0.04, 0.02], [0.05, 0.42, 0.195], "#f8fafc")];
    case "astronaut":
      return [...shirt("#f1f5f9"), B([0.4, 0.46, 0.24], [0, 0.3, -0.3], "#cbd5e1"), B([0.16, 0.12, 0.02], [0, 0.34, 0.19], "#3b82f6"), B([0.06, 0.06, 0.02], [0.13, 0.2, 0.19], "#ef4444"), P("legL", [0.19, 0.3, 0.21], [0, -0.15, 0], "#f1f5f9"), P("legR", [0.19, 0.3, 0.21], [0, -0.15, 0], "#f1f5f9")];
    case "tutu":
      return [B([0.52, 0.4, 0.36], [0, 0.28, 0], "#ff9fd0"), B([0.8, 0.08, 0.7], [0, 0.02, 0], "#ffc6e0"), B([0.7, 0.06, 0.6], [0, -0.04, 0], "#ff9fd0")];
    case "manager":
      return [...shirt("#5b6b8c"), B([0.16, 0.36, 0.02], [0, 0.3, 0.19], "#f8fafc"), B([0.07, 0.28, 0.02], [0, 0.29, 0.202], "#ef4444"), B([0.09, 0.06, 0.02], [0, 0.45, 0.204], "#dc2626"), B([0.05, 0.3, 0.03], [0.11, 0.32, 0.195], "#46546f"), B([0.05, 0.3, 0.03], [-0.11, 0.32, 0.195], "#46546f"), B([0.1, 0.13, 0.02], [0.19, 0.22, 0.2], "#f8fafc"), B([0.06, 0.05, 0.02], [0.19, 0.24, 0.212], "#3b82f6"), P("legL", [0.18, 0.3, 0.2], [0, -0.15, 0], "#334155"), P("legR", [0.18, 0.3, 0.2], [0, -0.15, 0], "#334155")];
    default:
      return [];
  }
}

function extraParts(id: string, f: Face): Part[] {
  const H = (s: V3, p: V3, c: string) => P("head", s, p, c);
  const z = f.mouthZ, y = f.mouthY;
  switch (id) {
    case "moustache":
      return [H([0.12, 0.05, 0.03], [0.07, y + 0.04, z], "#2a1a12"), H([0.12, 0.05, 0.03], [-0.07, y + 0.04, z], "#2a1a12"), H([0.05, 0.08, 0.03], [0.15, y + 0.01, z], "#2a1a12"), H([0.05, 0.08, 0.03], [-0.15, y + 0.01, z], "#2a1a12")];
    case "fish":
      return [H([0.08, 0.09, 0.32], [0.18, y, z + 0.02], "#7fb6d9"), H([0.04, 0.16, 0.1], [0.18, y, z - 0.16], "#5b93b8"), H([0.03, 0.03, 0.02], [0.22, y + 0.02, z + 0.15], "#111111")];
    case "pacifier":
      return [H([0.16, 0.12, 0.03], [0, y, z + 0.01], "#7dd3fc"), H([0.06, 0.06, 0.05], [0, y, z + 0.05], "#ffd23f")];
    case "bobba":
      return [P("armR", [0.16, 0.24, 0.16], [0, -0.48, 0.08], "#e7c9a0"), P("armR", [0.12, 0.08, 0.12], [0, -0.45, 0.08], "#3b2a1f"), P("armR", [0.03, 0.18, 0.03], [0.03, -0.3, 0.08], "#ff4fa3")];
    case "gum":
      return [H([0.24, 0.24, 0.2], [0, y, z + 0.11], "#ff9fd0")];
    case "rose":
      return [H([0.3, 0.03, 0.03], [0.05, y, z + 0.01], "#16a34a"), H([0.09, 0.09, 0.09], [0.22, y + 0.02, z + 0.01], "#e11d48")];
    case "chain":
      return [P("body", [0.4, 0.04, 0.04], [0, 0.44, 0.19], "#ffd700"), P("body", [0.04, 0.16, 0.04], [0.16, 0.36, 0.19], "#ffd700"), P("body", [0.04, 0.16, 0.04], [-0.16, 0.36, 0.19], "#ffd700"), P("body", [0.12, 0.12, 0.04], [0, 0.28, 0.2], "#ffd700")];
    case "paw":
      return [P("armR", [0.16, 0.16, 0.16], [0.02, -0.02, 0.3], "#f8fafc"), H([0.18, 0.12, 0.04], [0, y + 0.02, z + 0.03], "#f8fafc")];
    case "heart":
      return [H([0.08, 0.08, 0.06], [-0.05, 0.86, 0], "#ff2d55"), H([0.08, 0.08, 0.06], [0.05, 0.86, 0], "#ff2d55"), H([0.12, 0.06, 0.06], [0, 0.8, 0], "#ff2d55"), H([0.05, 0.05, 0.06], [0, 0.75, 0], "#ff2d55")];
    case "aura":
      return [P("body", [0.7, 0.04, 0.7], [0, -0.32, 0], "#ff6b3d"), P("body", [0.06, 0.4, 0.06], [0.34, 0, 0.34], "#ffb02e"), P("body", [0.06, 0.5, 0.06], [-0.34, 0.05, 0.34], "#ff6b3d"), P("body", [0.06, 0.45, 0.06], [0.34, 0.02, -0.34], "#ff6b3d"), P("body", [0.06, 0.4, 0.06], [-0.34, 0, -0.34], "#ffb02e")];
    case "manager":
      return [P("armL", [0.15, 0.22, 0.15], [0, -0.48, 0.07], "#ffffff"), P("armL", [0.16, 0.06, 0.16], [0, -0.45, 0.07], "#7a4a2a"), P("armL", [0.17, 0.04, 0.17], [0, -0.36, 0.07], "#334155"), P("armR", [0.3, 0.38, 0.04], [0, -0.48, 0.12], "#8a5a34"), P("armR", [0.25, 0.32, 0.02], [0, -0.49, 0.145], "#ffffff"), P("armR", [0.18, 0.03, 0.01], [0, -0.42, 0.158], "#ef4444"), P("armR", [0.18, 0.03, 0.01], [0, -0.5, 0.158], "#94a3b8"), P("armR", [0.18, 0.03, 0.01], [0, -0.58, 0.158], "#94a3b8")];
    case "slipper":
      return [P("armR", [0.14, 0.04, 0.3], [0, -0.44, 0.12], "#2563eb"), P("armR", [0.04, 0.04, 0.1], [0, -0.41, 0.16], "#f8fafc")];
    default:
      return [];
  }
}

export function avatarColor(p: Profile): string {
  const list = COLORS[p.species];
  return (list[p.color] ?? list[0]!).c;
}

export function buildAvatar(p: Profile): Model {
  const fur = avatarColor(p);
  const { model, face } = base(p.species, fur);
  const parts = [...model.parts, ...outfitParts(p.outfit), ...hatParts(p.hat), ...eyeParts(p.eyes, fur), ...extraParts(p.extra, face)];
  return { ...model, parts, joints: model.joints ?? HUMAN_JOINTS };
}
