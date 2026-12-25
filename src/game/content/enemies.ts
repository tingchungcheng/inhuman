import type { EnemyDef } from "./types";

/**
 * Placeholder enemies are drawn as text. Swap `label` for real art later
 * through the asset manifest; behaviour stays the same.
 */
export const ENEMIES: EnemyDef[] = [
  { id: "basic", label: "咖啡店阿伯", color: "#ff5a5a", behavior: "chase", hp: 14, speed: 2.2, damage: 5, radius: 0.45, xp: 1, fromMinute: 0, weight: 10 },
  { id: "mosquito", label: "Tikus 老鼠", color: "#9aa0a6", behavior: "swarm", hp: 6, speed: 3.6, damage: 3, radius: 0.3, xp: 1, fromMinute: 0.5, weight: 6 },
  { id: "aunty", label: "菜市场安娣", color: "#ff9fd0", behavior: "tank", hp: 70, speed: 1.4, damage: 8, radius: 0.7, xp: 4, fromMinute: 1.5, weight: 3 },
  { id: "rempit", label: "飙车仔", color: "#ffd166", behavior: "charger", hp: 30, speed: 2, damage: 8, radius: 0.5, xp: 3, fromMinute: 2, weight: 3 },
  { id: "matchmaker", label: "催婚三姑", color: "#ff7b54", behavior: "shooter", hp: 28, speed: 1.8, damage: 6, radius: 0.5, xp: 3, bulletGlyph: "结婚?", fromMinute: 2.5, weight: 2.5 },
  { id: "groupchat", label: "家族群", color: "#5cd65c", behavior: "splitter", hp: 40, speed: 1.9, damage: 7, radius: 0.6, xp: 2, splitInto: "seen", fromMinute: 3, weight: 2 },
  { id: "seen", label: "已读不回", color: "#7ee08a", behavior: "swarm", hp: 10, speed: 3, damage: 4, radius: 0.35, xp: 1, fromMinute: 99, weight: 0 },
  { id: "tutor", label: "补习狂魔", color: "#80d0ff", behavior: "caster", hp: 45, speed: 1.5, damage: 7, radius: 0.55, xp: 4, bulletGlyph: "作业", fromMinute: 4, weight: 2 },
  { id: "ahlong", label: "追债的", color: "#c0392b", behavior: "charger", hp: 120, speed: 1.8, damage: 16, radius: 0.75, xp: 8, fromMinute: 5, weight: 1.5 },
  // Flying mobs (cat stage): one rams, two keep their distance.
  { id: "helicat", label: "直升机猫", color: "#ff9f43", behavior: "bomber", hp: 26, speed: 2.7, damage: 9, radius: 0.55, xp: 4, bulletGlyph: "毛球", fromMinute: 1.5, weight: 1.6, hover: 2.3, catOnly: true },
  { id: "rocketcat", label: "火箭猫", color: "#ff6b3d", behavior: "diver", hp: 24, speed: 3, damage: 10, radius: 0.5, xp: 4, fromMinute: 2, weight: 1.8, hover: 1.9, catOnly: true },
  { id: "pilotcat", label: "机长猫", color: "#4aa8ff", behavior: "strafer", hp: 34, speed: 4, damage: 7, radius: 0.6, xp: 5, bulletGlyph: "小鱼干", fromMinute: 3, weight: 1.4, hover: 2.4, catOnly: true },
  // Event-only enemies (weight 0). Event files can also give any enemy a custom label.
  { id: "sister", label: "姐姐", color: "#ff4fa3", behavior: "charger", hp: 60, speed: 2.6, damage: 12, radius: 0.6, xp: 10, fromMinute: 99, weight: 0 },
  { id: "headteacher", label: "补习班主任", color: "#4fc3f7", behavior: "caster", hp: 80, speed: 1.7, damage: 10, radius: 0.65, xp: 10, bulletGlyph: "罚抄", fromMinute: 99, weight: 0 },
  // Campaign mobs (weight 0: they only come where stages.ts sends them).
  // Stage 2, the rainforest
  { id: "human", label: "人类", color: "#7fb2e5", behavior: "chase", hp: 14, speed: 2.2, damage: 5, radius: 0.45, xp: 1, fromMinute: 99, weight: 0, catOnly: true },
  { id: "leech", label: "水蛭", color: "#7a3b52", behavior: "swarm", hp: 7, speed: 3.3, damage: 4, radius: 0.3, xp: 1, fromMinute: 99, weight: 0, catOnly: true },
  { id: "monkey", label: "长鼻猴", color: "#c9783c", behavior: "shooter", hp: 30, speed: 2.3, damage: 6, radius: 0.5, xp: 3, bulletGlyph: "香蕉皮", fromMinute: 99, weight: 0, catOnly: true },
  { id: "boar", label: "野猪", color: "#6d5140", behavior: "charger", hp: 55, speed: 2, damage: 11, radius: 0.65, xp: 5, fromMinute: 99, weight: 0, catOnly: true },
  { id: "hornbill", label: "犀鸟", color: "#ffb02e", behavior: "strafer", hp: 32, speed: 3.8, damage: 7, radius: 0.55, xp: 5, bulletGlyph: "果核", fromMinute: 99, weight: 0, hover: 2.3, catOnly: true },
  // Stage 4, the office
  { id: "ox", label: "打工牛", color: "#8d6e5a", behavior: "chase", hp: 14, speed: 1.9, damage: 5, radius: 0.5, xp: 1, fromMinute: 99, weight: 0, catOnly: true },
  { id: "clock", label: "闹钟", color: "#ff5252", behavior: "swarm", hp: 6, speed: 3.6, damage: 3, radius: 0.32, xp: 1, fromMinute: 99, weight: 0, catOnly: true },
  { id: "horse", label: "赶工马", color: "#b5713c", behavior: "charger", hp: 38, speed: 2.4, damage: 9, radius: 0.55, xp: 4, fromMinute: 99, weight: 0, catOnly: true },
  { id: "email", label: "未读邮件", color: "#f5f0e1", behavior: "bomber", hp: 24, speed: 2.9, damage: 8, radius: 0.5, xp: 4, bulletGlyph: "附件", fromMinute: 99, weight: 0, hover: 2.2, catOnly: true },
  { id: "laptop", label: "蓝屏电脑", color: "#2f7df6", behavior: "caster", hp: 48, speed: 1.6, damage: 7, radius: 0.55, xp: 5, bulletGlyph: "错误", fromMinute: 99, weight: 0, catOnly: true },
  { id: "printer", label: "打印机", color: "#cfd6de", behavior: "shooter", hp: 75, speed: 1.4, damage: 8, radius: 0.65, xp: 6, bulletGlyph: "卡纸", fromMinute: 99, weight: 0, catOnly: true },
  {
    id: "boss",
    label: "大老板",
    color: "#ffd700",
    behavior: "boss",
    hp: 9000,
    speed: 1.6,
    damage: 25,
    radius: 1.4,
    xp: 0,
    bulletGlyph: "KPI",
    fromMinute: 99,
    weight: 0,
  },
  // Campaign bosses. HP is set per level in stages.ts; attacks and lines in BOSS_KITS there.
  { id: "b_cucumber", label: "黄瓜大王", color: "#3fae49", behavior: "boss", hp: 9000, speed: 1.5, damage: 18, radius: 1.25, xp: 0, bulletGlyph: "黄瓜片", fromMinute: 99, weight: 0, catOnly: true },
  { id: "b_shiba", label: "肌肉柴犬", color: "#e0a050", behavior: "boss", hp: 9000, speed: 1.8, damage: 20, radius: 1.3, xp: 0, bulletGlyph: "蛋白粉", fromMinute: 99, weight: 0, catOnly: true },
  { id: "b_owner", label: "终极铲屎官", color: "#4fc3f7", behavior: "boss", hp: 9000, speed: 1.6, damage: 20, radius: 1.3, xp: 0, bulletGlyph: "猫砂", fromMinute: 99, weight: 0, catOnly: true },
  { id: "b_boar", label: "野猪王", color: "#5a4133", behavior: "boss", hp: 9000, speed: 1.9, damage: 22, radius: 1.4, xp: 0, bulletGlyph: "泥巴", fromMinute: 99, weight: 0, catOnly: true },
  { id: "b_croc", label: "鳄鱼大哥", color: "#4f8a3c", behavior: "boss", hp: 9000, speed: 1.7, damage: 24, radius: 1.5, xp: 0, bulletGlyph: "牙齿", fromMinute: 99, weight: 0, catOnly: true },
  { id: "b_printer", label: "卡纸打印机", color: "#d5dbe3", behavior: "boss", hp: 9000, speed: 1.4, damage: 20, radius: 1.35, xp: 0, bulletGlyph: "A4 纸", fromMinute: 99, weight: 0, catOnly: true },
  { id: "b_manager", label: "主管", color: "#5b6b8c", behavior: "boss", hp: 9000, speed: 1.6, damage: 22, radius: 1.35, xp: 0, bulletGlyph: "需求", fromMinute: 99, weight: 0, catOnly: true },
  { id: "b_ceo", label: "大老板", color: "#d4a72c", behavior: "boss", hp: 9000, speed: 1.6, damage: 25, radius: 1.45, xp: 0, bulletGlyph: "KPI", fromMinute: 99, weight: 0, catOnly: true },
  // Only in the tutorial (simulation/tutorial.ts)
  { id: "b_tutor", label: "纸箱教官", color: "#c8945a", behavior: "boss", hp: 350, speed: 1.6, damage: 14, radius: 1.2, xp: 0, bulletGlyph: "纸箱", fromMinute: 99, weight: 0, catOnly: true },
];

export const ENEMY_BY_ID: Record<string, EnemyDef> = Object.fromEntries(
  ENEMIES.map((e) => [e.id, e]),
);

export const BOSS_ID = "boss";
