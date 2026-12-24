import type { EnemyDef, EventDef, EventOption, ItemDef, StatKey, WeaponDef } from "../game/content/types";
import { STAT_LABELS } from "../game/content/types";
import { getLang, tr } from "./lang";
import { getTheme } from "../game/content/theme";
import { CAT_ENEMIES, CAT_ITEMS, CAT_WEAPONS } from "../game/content/catSkin";

/**
 * English text for game content, keyed by id. Chinese stays in the content
 * files themselves; anything missing here falls back to Chinese.
 * Events get their English inside content/events.txt (英文名称 / 英文问题 / 英文选项).
 */

interface WeaponEn {
  name: string;
  desc: string;
  glyph: string;
  awaken: string;
}

export const WEAPON_EN: Record<string, WeaponEn> = {
  rotan: { name: "Teacher's Rotan Cane", desc: "Whips a wide arc in the direction you face.", glyph: "Cane", awaken: "Awakened: hits front and back" },
  belt: { name: "Dad's Belt", desc: "Belts spin around you. Touching them hurts.", glyph: "Belt", awaken: "Awakened: +2 belts, lasts longer" },
  pua: { name: "Boss's PUA", desc: "Empty-promise aura: damages and slows nearby enemies.", glyph: "Promises", awaken: "Awakened: aura damage doubled" },
  slipper: { name: "Mum's Slipper", desc: "Homes in on the nearest enemy, then bounces to the next.", glyph: "Slipper", awaken: "Awakened: +3 bounces" },
  hanger: { name: "Clothes-Hanger Boomerang", desc: "Flies out and back, piercing everything.", glyph: "Hanger", awaken: "Awakened: +2 hangers" },
  relatives: { name: "Relatives' Interrogation", desc: "Randomly grills nearby enemies: \"When are you getting married?\"", glyph: "Married yet?", awaken: "Awakened: twice the questions" },
  tehtarik: { name: "Mamak Teh Tarik", desc: "Pulls a long stream of tea through a whole line of enemies.", glyph: "Teh Tarik", awaken: "Awakened: three-way pour" },
  durian: { name: "Durian Bomb", desc: "Lobs a durian that explodes and leaves spikes.", glyph: "Durian", awaken: "Awakened: throws two" },
  sambal: { name: "Sambal Splash", desc: "Splashes sambal nearby; enemies standing in it catch fire.", glyph: "Sambal", awaken: "Awakened: much bigger puddles" },
  grab: { name: "Grab Motorbike", desc: "A bike rushes in from afar and runs everyone over.", glyph: "Grab", awaken: "Awakened: +2 bikes" },
  aircond: { name: "Aircond Remote 16°C", desc: "Blasts cold air forward and slows enemies hard.", glyph: "16°C", awaken: "Awakened: freezes enemies" },
  lottery: { name: "4D Lottery Tickets", desc: "Throws tickets in random directions. Damage is luck (1–4×).", glyph: "4D", awaken: "Awakened: jackpot pays 8×" },
  boleh: { name: "Malaysia Boleh! Shockwave", desc: "A shockwave all around you that knocks enemies back.", glyph: "Boleh!", awaken: "Awakened: two waves" },
  chair: { name: "Kopitiam Plastic Chair", desc: "Red plastic chairs orbit you: heavy and slow.", glyph: "Chair", awaken: "Awakened: +2 chairs" },
  karaoke: { name: "Karaoke Mic", desc: "Sings a sound wave forward that slowly pushes through.", glyph: "♪La-la", awaken: "Awakened: duet front and back" },
  horn: { name: "Traffic-Jam Horn", desc: "HOOONK! Pushes enemies in front far away.", glyph: "Honk!", awaken: "Awakened: horns all round" },
  goodmorning: { name: "Aunty's Good-Morning Pics", desc: "Broadcasts good-morning pictures in eight directions.", glyph: "Morning!", awaken: "Awakened: each pic pierces 2" },
  homework: { name: "Tuition Homework Rain", desc: "Homework drops from the sky and flattens an area.", glyph: "Homework", awaken: "Awakened: double the homework" },
  walao: { name: "Walao Eh Rocket", desc: "Fires at the nearest enemy and explodes on hit.", glyph: "Walao", awaken: "Awakened: much bigger blast" },
  chalk: { name: "Teacher's Chalk", desc: "Fast and accurate. Always hits the nearest enemy.", glyph: "Chalk", awaken: "Awakened: chalk pierces" },
  nurse: { name: "First-Aid Squad", desc: "Deals no damage. Heals you every few seconds, and waits while you are at full HP.", glyph: "Heal", awaken: "Awakened: heals twice as much below half HP" },
};

export const ITEM_EN: Record<string, { name: string; desc: string }> = {
  nasi_lemak: { name: "Nasi Lemak", desc: "Too full to move" },
  milo_ice: { name: "UTAR Milo Ice", desc: "Ice cold, run faster" },
  milo_hot: { name: "UTAR Milo Hot", desc: "Warms you up and heals" },
  milo_dino: { name: "Milo Dinosaur", desc: "A mountain of powder. Sugar spike!" },
  kopi_o: { name: "Kopi O Kau", desc: "Lightning hands, but no sleep" },
  roti_canai: { name: "Roti Canai", desc: "The more you flip, the bigger it gets" },
  sister_key: { name: "Sister's Car Key", desc: "Drive fast: dash cooldown −30%, but if she catches you…" },
  sambal_jar: { name: "Jar of Sambal", desc: "All attacks set enemies on fire" },
  aircond: { name: "Aircond at 16°C", desc: "All attacks slow enemies. You're shivering too" },
  firecracker: { name: "CNY Firecrackers", desc: "Enemies explode when they die" },
  durian_shell: { name: "Durian-Shell Armour", desc: "Enemies that touch you get spiked. It's heavy" },
  ang_pao: { name: "Big Ang Pao", desc: "Luck overflowing, but the relatives are watching" },
  double_sugar: { name: "Kurang Manis? No, Double Sugar", desc: "+1 projectile for every weapon, less damage" },
  chicken_rice: { name: "Hainanese Chicken Rice", desc: "Heal a little on every kill" },
  ai_filter: { name: "AI Food Filter", desc: "Everything looks great: all stats +2, VIT −4" },
  food_poison: { name: "Food Poisoning", desc: "The AI photo lied. Running to the toilet (AGI +4), body very weak" },
  tuition_book: { name: "Tuition Textbook", desc: "+30% XP, but heavy to carry" },
  shopee_magnet: { name: "Shopee Magnet", desc: "Much bigger pickup range" },
  "4d_ticket": { name: "Winning 4D Ticket", desc: "Critical hits explode" },
  grab_helmet: { name: "Grab Helmet", desc: "Dashing releases a shockwave" },
  teh_tarik: { name: "Cup of Teh Tarik", desc: "Stronger arms" },
  spring_paws: { name: "Spring Shoes", desc: "One more jump in the air, but shaky aim" },
  cat_tree: { name: "Trampoline", desc: "Jump much higher" },
  box_wings: { name: "Cardboard Wings", desc: "Two more jumps in the air. Not very sturdy" },
  turbo_slide: { name: "Freshly Mopped Floor", desc: "Dashes slide much further, but it takes a while to get up" },
  nine_landing: { name: "Heavy Landing", desc: "Landing from a height releases a shockwave. The higher, the harder" },
  sun_nap: { name: "Sunbathing", desc: "So warm. Slowly heals all the time" },
  lick_wounds: { name: "Deep Breath", desc: "After 5 s without being hit, restore 2% of max HP every second" },
  first_aid: { name: "First-Aid Kit", desc: "Dropping below 30% HP restores 40% at once (60 s cooldown)" },
  auto_feeder: { name: "Cash-on-Delivery Snacks", desc: "Enemies drop healing snacks twice as often, but it's heavy to carry" },
};

export const ENEMY_EN: Record<string, string> = {
  basic: "Kopitiam Uncle",
  mosquito: "Tikus",
  aunty: "Pasar Aunty",
  rempit: "Street Racer",
  matchmaker: "Matchmaking Auntie",
  groupchat: "Family WhatsApp",
  seen: "Seen-Zoned",
  tutor: "Tuition Monster",
  ahlong: "Debt Collector",
  sister: "Sister",
  headteacher: "Head Tutor",
  boss: "Big Boss",
  rocketcat: "To-The-Moon Cat",
  pilotcat: "Captain No-Licence",
  helicat: "Helicopter Wunkus",
  human: "Human",
  leech: "Clingy Leech",
  monkey: "Big-Nose Monkey",
  boar: "Reckless Boar",
  hornbill: "Helmet Hornbill",
  ox: "Overtime Ox",
  clock: "Monday Alarm",
  horse: "Deadline Horse",
  email: "99+ Unread Emails",
  laptop: "Blue-Screen Laptop",
  printer: "Paper-Jam Printer",
  b_cucumber: "Cucumber King",
  b_shiba: "Swole Shiba",
  b_owner: "Ultimate Human",
  b_boar: "Boar King",
  b_croc: "Big Croc",
  b_printer: "The Great Paper Jam",
  b_manager: "The Manager",
  b_ceo: "The Big Boss",
};

export const STAT_LABELS_EN: Record<StatKey, string> = {
  str: "STR Attack",
  agi: "AGI Speed",
  dex: "DEX Fire rate",
  int: "INT Area",
  vit: "VIT Health",
  luk: "LUK Luck",
  def: "DEF Defence",
  magnet: "Pickup range",
  amount: "Projectiles",
  xpGain: "XP %",
  dashCd: "Dash cooldown %",
  dashLen: "Dash distance %",
  jumps: "Air jumps",
  jumpH: "Jump height %",
  regen: "Regen per second",
};

const en = () => getLang() === "en";

const cat = () => getTheme() === "cat";
const pick = (x: { zh: string; en: string }) => (en() ? x.en : x.zh);

export const weaponName = (d: WeaponDef) => (cat() && CAT_WEAPONS[d.id] ? pick(CAT_WEAPONS[d.id]!.name) : en() ? (WEAPON_EN[d.id]?.name ?? d.name) : d.name);
export const weaponDesc = (d: WeaponDef) => (cat() && CAT_WEAPONS[d.id] ? pick(CAT_WEAPONS[d.id]!.desc) : en() ? (WEAPON_EN[d.id]?.desc ?? d.desc) : d.desc);
export const weaponGlyph = (d: WeaponDef) => (cat() && CAT_WEAPONS[d.id] ? pick(CAT_WEAPONS[d.id]!.glyph) : en() ? (WEAPON_EN[d.id]?.glyph ?? d.glyph) : d.glyph);
export const weaponAwaken = (d: WeaponDef) => (cat() && CAT_WEAPONS[d.id] ? pick(CAT_WEAPONS[d.id]!.awaken) : en() ? (WEAPON_EN[d.id]?.awaken ?? d.awakenDesc) : d.awakenDesc);
export const weaponColor = (d: WeaponDef) => (cat() ? (CAT_WEAPONS[d.id]?.color ?? d.color) : d.color);
export const itemName = (d: ItemDef) => (cat() && CAT_ITEMS[d.id] ? pick(CAT_ITEMS[d.id]!.name) : en() ? (ITEM_EN[d.id]?.name ?? d.name) : d.name);
export const itemDesc = (d: ItemDef) => (cat() && CAT_ITEMS[d.id] ? pick(CAT_ITEMS[d.id]!.desc) : en() ? (ITEM_EN[d.id]?.desc ?? d.desc) : d.desc);
export const enemyName = (d: EnemyDef) => (cat() && CAT_ENEMIES[d.id] ? pick(CAT_ENEMIES[d.id]!.name) : en() ? (ENEMY_EN[d.id] ?? d.label) : d.label);
export const enemyColor = (d: EnemyDef) => (cat() ? (CAT_ENEMIES[d.id]?.color ?? d.color) : d.color);
export const enemyBullet = (d: EnemyDef) => {
  const c = cat() ? CAT_ENEMIES[d.id]?.bullet : undefined;
  if (c) return pick(c);
  return en() ? (BULLET_EN[d.id] ?? d.bulletGlyph) : d.bulletGlyph;
};
const BULLET_EN: Record<string, string> = { matchmaker: "Married?", tutor: "Homework", headteacher: "Lines", boss: "KPI" };
export const statLabel = (k: StatKey) => (en() ? STAT_LABELS_EN[k] : STAT_LABELS[k]);
export const eventName = (d: EventDef) => (en() ? (d.nameEn ?? d.name) : d.name);
export const eventMapLabel = (d: EventDef) => (en() ? (d.mapLabelEn ?? d.nameEn ?? d.mapLabel) : d.mapLabel);
export const eventQuestion = (d: EventDef) => (en() ? (d.questionEn ?? d.question) : d.question);
export const optionLabel = (o: EventOption) => (en() ? (o.labelEn ?? o.label) : o.label);

const pct = (x: number) => `${x > 0 ? "+" : ""}${Math.round(x)}%`;
const num = (x: number) => `${x > 0 ? "+" : ""}${Math.round(x * 100) / 100}`;

/** A stat change in plain words, e.g. str +2 → "伤害 +20%". */
export function statEffectText(k: StatKey, v: number): string {
  switch (k) {
    case "str":
      return tr(`伤害 ${pct(v * 10)}`, `Damage ${pct(v * 10)}`);
    case "agi":
      return tr(`移动速度 ${pct((v * 0.17 * 100) / 5.5)}`, `Move speed ${pct((v * 0.17 * 100) / 5.5)}`);
    case "dex":
      return tr(`攻击速度 ${pct(v * 4)}`, `Attack speed ${pct(v * 4)}`);
    case "int":
      return tr(`攻击范围 ${pct(v * 4)}`, `Attack area ${pct(v * 4)}`);
    case "vit":
      return tr(`最大生命 ${num(v * 2)}，每秒回血 ${num(v * 0.08)}`, `Max HP ${num(v * 2)}, regen ${num(v * 0.08)}/s`);
    case "luk":
      return tr(`暴击率 ${pct(v)}`, `Crit chance ${pct(v)}`);
    case "def":
      return v >= 0 ? tr(`每次受伤少扣 ${v}`, `Take ${v} less damage per hit`) : tr(`每次受伤多扣 ${-v}`, `Take ${-v} more damage per hit`);
    case "magnet":
      return tr(`拾取范围 ${num(v)}`, `Pickup range ${num(v)}`);
    case "amount":
      return tr(`投射物 ${num(v)}`, `Projectiles ${num(v)}`);
    case "xpGain":
      return tr(`经验获得 ${pct(v)}`, `XP gain ${pct(v)}`);
    case "dashCd":
      return tr(`冲刺冷却 ${pct(v)}`, `Dash cooldown ${pct(v)}`);
    case "dashLen":
      return tr(`冲刺距离 ${pct(v)}`, `Dash distance ${pct(v)}`);
    case "jumps":
      return tr(`空中可以多跳 ${v} 次`, v === 1 ? "1 extra jump in the air" : `${v} extra jumps in the air`);
    case "jumpH":
      return tr(`跳跃高度 ${pct(v)}`, `Jump height ${pct(v)}`);
    case "regen":
      return tr(`每秒回血 ${num(v)}`, `Regen ${num(v)}/s`);
    default:
      return `${statLabel(k)} ${num(v)}`;
  }
}

/** Several stat changes joined, for item cards. */
export const statsText = (stats: Partial<Record<StatKey, number>>, sep = tr("，", ", ")): string =>
  (Object.entries(stats) as [StatKey, number][]).filter(([, v]) => v).map(([k, v]) => statEffectText(k, v)).join(sep);
