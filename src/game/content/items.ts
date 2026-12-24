import type { ItemDef } from "./types";

export const MAX_ITEMS = 10;

/** Buff items. Most carry a downside so filling 10 slots is a real trade-off. */
export const ITEMS: ItemDef[] = [
  { id: "nasi_lemak", name: "椰浆饭 Nasi Lemak", desc: "饱到不想动", stats: { vit: 6, agi: -1 } },
  { id: "milo_ice", name: "UTAR Milo 冰", desc: "冰冰凉，跑更快", stats: { agi: 3, dex: 2 } },
  { id: "milo_hot", name: "UTAR Milo 热", desc: "暖胃又回血", stats: { vit: 4, def: 1 } },
  { id: "milo_dino", name: "Milo Dinosaur", desc: "粉堆成山，血糖爆表", stats: { str: 3, dex: 3, vit: -3 } },
  { id: "kopi_o", name: "Kopi O 加浓", desc: "手速飞起，但睡不着", stats: { dex: 6, vit: -3 } },
  { id: "roti_canai", name: "飞饼 Roti Canai", desc: "越甩越大张", stats: { int: 5, agi: -1 } },
  { id: "sister_key", name: "姐姐的车钥匙", desc: "开快车，冲刺冷却 -30%，但被抓到会很惨", stats: { agi: 6, dashCd: -30, def: -2 } },
  { id: "sambal_jar", name: "一罐参巴酱", desc: "所有攻击附带燃烧", stats: { str: -1 }, flags: ["burn"] },
  { id: "aircond", name: "冷气开到16度", desc: "所有攻击附带减速，自己也冷到抖", stats: { agi: -1 }, flags: ["chill"] },
  { id: "firecracker", name: "新年鞭炮", desc: "敌人死亡时爆炸", stats: { def: -1 }, flags: ["explodeOnKill"] },
  { id: "durian_shell", name: "榴莲壳盔甲", desc: "敌人碰你会被刺，但很重", stats: { def: 3, agi: -2 }, flags: ["thorns"] },
  { id: "ang_pao", name: "大红包", desc: "运气爆棚，但被亲戚盯上", stats: { luk: 10, vit: -2 } },
  { id: "double_sugar", name: "Kurang Manis? 不，双倍糖", desc: "所有武器弹数 +1，攻击力下降", stats: { amount: 1, str: -2 } },
  { id: "chicken_rice", name: "海南鸡饭", desc: "每击杀回一点血", stats: { int: -1 }, flags: ["lifesteal"] },
  { id: "ai_filter", name: "AI 美食滤镜", desc: "看起来什么都很好：全属性 +2，体质 -4", stats: { str: 2, agi: 2, dex: 2, int: 2, luk: 2, vit: -4 } },
  { id: "food_poison", name: "食物中毒", desc: "AI 照片骗了你。一直跑厕所（AGI +4），但身体很虚", stats: { agi: 4, vit: -6, str: -2 }, cursed: true },
  { id: "tuition_book", name: "补习课本", desc: "经验 +30%，但背着很重", stats: { xpGain: 30, agi: -1 } },
  { id: "shopee_magnet", name: "Shopee 磁铁", desc: "拾取范围大增", stats: { magnet: 3 } },
  { id: "4d_ticket", name: "中奖的 4D 票", desc: "暴击会爆炸", stats: { luk: 4 }, flags: ["critExplode"] },
  { id: "grab_helmet", name: "Grab 安全帽", desc: "冲刺时放出冲击波", stats: { def: 1, dex: -1 }, flags: ["dashNova"] },
  { id: "teh_tarik", name: "一杯拉茶", desc: "力气变大", stats: { str: 4, int: -1 } },
  // movement
  { id: "spring_paws", name: "弹簧鞋", desc: "空中能再跳一次，但手会抖", stats: { jumps: 1, str: -1 } },
  { id: "cat_tree", name: "蹦床", desc: "跳得高很多", stats: { jumpH: 45, dex: -1 } },
  { id: "box_wings", name: "纸箱翅膀", desc: "空中能再跳两次，但很不结实", stats: { jumps: 2, def: -2 } },
  { id: "turbo_slide", name: "刚拖好的地板", desc: "冲刺滑得更远，但要多花点时间站稳", stats: { dashLen: 60, dashCd: 15 } },
  { id: "nine_landing", name: "重重落地", desc: "从高处落地时放出冲击波，越高越痛", stats: { agi: -1 }, flags: ["landNova"] },
  // healing
  { id: "sun_nap", name: "晒太阳", desc: "暖洋洋的，一直慢慢回血", stats: { regen: 1.2, agi: -1 } },
  { id: "lick_wounds", name: "深呼吸", desc: "5 秒没受伤，就开始每秒回复 2% 最大生命", stats: { str: -1 }, flags: ["calmHeal"] },
  { id: "first_aid", name: "急救箱", desc: "生命低于 30% 时，马上回复 40%（冷却 60 秒）", stats: { dex: -1 }, flags: ["firstAid"] },
  { id: "auto_feeder", name: "外卖到付", desc: "敌人掉回血点心的机会翻倍，但背着很重", stats: { agi: -1 }, flags: ["snackDrops"] },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(
  ITEMS.map((i) => [i.id, i]),
);

/** Items that can drop from chests (cursed ones only come from events). */
export const CHEST_ITEMS = ITEMS.filter((i) => !i.cursed).map((i) => i.id);
