import type { ItemDef } from "./types";

export const MAX_ITEMS = 10;

/**
 * Items change how the game plays; numbers that grow (damage, speed, HP, healing)
 * belong to level-ups. The 10 slots are the trade-off, so items have no downside.
 * Every effect has to grow with each extra copy.
 */
export const ITEMS: ItemDef[] = [
  { id: "nasi_lemak", name: "椰浆饭 Nasi Lemak", desc: "每 20 秒长出一层护盾，挡掉下一次伤害", flags: ["shield"] },
  { id: "milo_ice", name: "UTAR Milo 冰", desc: "每击败 60 个敌人，暴走 6 秒：武器快 50%，跑得快 30%", flags: ["zoomies"] },
  { id: "milo_hot", name: "UTAR Milo 热", desc: "站着不动时，武器快 40%", flags: ["standFire"] },
  { id: "milo_dino", name: "Milo Dinosaur", desc: "武器开火后，有 12% 机会马上再来一次", flags: ["doubleCast"] },
  { id: "kopi_o", name: "Kopi O 加浓", desc: "冲刺可以多连冲一次", gear: { dashes: 1 } },
  { id: "roti_canai", name: "飞饼 Roti Canai", desc: "跳到敌人头上不会受伤，还会踩痛它，再弹起来", flags: ["stomp"] },
  { id: "sister_key", name: "姐姐的车钥匙", desc: "冲刺完还有 0.4 秒碰不到你", flags: ["slip"] },
  { id: "sambal_jar", name: "一罐参巴酱", desc: "所有攻击附带燃烧", flags: ["burn"] },
  { id: "aircond", name: "冷气开到16度", desc: "所有攻击附带减速", flags: ["chill"] },
  { id: "firecracker", name: "新年鞭炮", desc: "敌人死亡时爆炸", flags: ["explodeOnKill"] },
  { id: "durian_shell", name: "榴莲壳盔甲", desc: "敌人碰你会被刺", flags: ["thorns"] },
  { id: "ang_pao", name: "大红包", desc: "升级和宝箱多一张牌可以选（最多 5 张）", flags: ["moreChoice"] },
  { id: "double_sugar", name: "Kurang Manis? 不，双倍糖", desc: "会射、会丢、会转的武器都多一发。从第二个起，每发伤害 -8%", gear: { amount: 1 } },
  { id: "chicken_rice", name: "海南鸡饭", desc: "满血时回血不会浪费，最多可以超出 30%", flags: ["overheal"] },
  { id: "ai_filter", name: "AI 美食滤镜", desc: "每 8 秒，附近 5 个敌人看呆 2 秒", flags: ["charm"] },
  { id: "food_poison", name: "食物中毒", desc: "边跑边拉。敌人踩到会受伤，你踩到也会", flags: ["puddle"], cursed: true },
  { id: "tuition_book", name: "补习课本", desc: "每 15 秒，把全场的经验聚到屏幕内，走过去就能捡", flags: ["gemPull"] },
  { id: "shopee_magnet", name: "Shopee 磁铁", desc: "每捡 25 颗经验，放出一圈冲击波", flags: ["gemNova"] },
  { id: "4d_ticket", name: "中奖的 4D 票", desc: "暴击会爆炸", flags: ["critExplode"] },
  { id: "grab_helmet", name: "Grab 安全帽", desc: "冲刺时放出冲击波", flags: ["dashNova"] },
  { id: "teh_tarik", name: "一杯拉茶", desc: "冲刺撞到的敌人会受伤，还会被撞飞", flags: ["ram"] },
  { id: "liquid_cat", name: "缩水的 T-shirt", desc: "身体变小 20%，更难被打到", flags: ["tiny"] },
  // movement
  { id: "spring_paws", name: "弹簧鞋", desc: "空中能再跳一次", gear: { jumps: 1 } },
  { id: "cat_tree", name: "蹦床", desc: "跳得高 45%", gear: { jumpH: 45 } },
  { id: "box_wings", name: "纸箱翅膀", desc: "在空中按住跳跃，可以飞 1 秒", gear: { fly: 1 } },
  { id: "turbo_slide", name: "刚拖好的地板", desc: "冲刺滑得远 60%", gear: { dashLen: 60 } },
  { id: "nine_landing", name: "重重落地", desc: "从高处落地时放出冲击波，越高越痛", flags: ["landNova"] },
  // healing
  { id: "sun_nap", name: "晒太阳", desc: "站着不动时，每秒回复 2.5% 最大生命", flags: ["standHeal"] },
  { id: "lick_wounds", name: "深呼吸", desc: "5 秒没受伤，就开始每秒回复 2% 最大生命", flags: ["calmHeal"] },
  { id: "first_aid", name: "急救箱", desc: "生命低于 30% 时，马上回复 40%（冷却 60 秒）", flags: ["firstAid"] },
  { id: "auto_feeder", name: "外卖到付", desc: "敌人掉回血点心的机会翻倍", flags: ["snackDrops"] },
];

export const ITEM_BY_ID: Record<string, ItemDef> = Object.fromEntries(
  ITEMS.map((i) => [i.id, i]),
);

/** Items that can drop from chests (cursed ones only come from events). */
export const CHEST_ITEMS = ITEMS.filter((i) => !i.cursed).map((i) => i.id);
