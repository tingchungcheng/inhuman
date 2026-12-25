/**
 * Cat-meme skin. Keys are the mechanic ids from weapons.ts / items.ts / enemies.ts;
 * `alias` is the cat-themed id that content/events_cat.txt uses.
 */
interface Txt {
  zh: string;
  en: string;
}
export interface CatWeapon {
  name: Txt;
  desc: Txt;
  glyph: Txt;
  awaken: Txt;
  color?: string;
}
export interface CatItem {
  alias: string;
  name: Txt;
  desc: Txt;
}
export interface CatEnemy {
  alias: string;
  name: Txt;
  bullet?: Txt;
  color?: string;
}

const t = (zh: string, en: string): Txt => ({ zh, en });

export const CAT_WEAPONS: Record<string, CatWeapon> = {
  rotan: { name: t("喵喵拳", "Paw Swipe"), desc: t("朝面向方向挥爪，抓一大片。", "Swipes a wide arc of claws in the direction you face."), glyph: t("喵爪", "Paw"), awaken: t("觉醒：前后同时抓", "Awakened: swipes front and back"), color: "#ffb38a" },
  belt: { name: t("毛线球卫星", "Orbiting Yarn"), desc: t("毛线球绕身旋转，碰到就缠住。", "Yarn balls spin around you and tangle anything they touch."), glyph: t("毛线", "Yarn"), awaken: t("觉醒：毛线球 +2，转更久", "Awakened: +2 yarn balls, last longer"), color: "#ff6fa8" },
  pua: { name: t("呼噜光环", "Purr Aura"), desc: t("持续呼噜：伤害并减速附近敌人。", "Constant purring damages and slows nearby enemies."), glyph: t("呼噜", "Purr"), awaken: t("觉醒：呼噜伤害翻倍", "Awakened: purr damage doubled"), color: "#c58cff" },
  slipper: { name: t("弹跳玩具老鼠", "Bouncy Toy Mouse"), desc: t("追踪最近的敌人，打中后弹到下一个。", "Homes in on the nearest enemy, then bounces to the next."), glyph: t("老鼠", "Mouse"), awaken: t("觉醒：多弹 3 次", "Awakened: +3 bounces"), color: "#9aa7b8" },
  hanger: { name: t("回旋小鱼干", "Boomerang Fish"), desc: t("飞出去再飞回来，穿透所有敌人。", "Flies out and back, piercing everything."), glyph: t("鱼干", "Fish"), awaken: t("觉醒：小鱼干 +2", "Awakened: +2 fish"), color: "#7fd3ff" },
  relatives: { name: t("握手猫", "Handshake Cat"), desc: t("随机和附近的敌人握手，握到就痛。", "Shakes paws with random enemies nearby. Firmly. It hurts."), glyph: t("握手", "Shake"), awaken: t("觉醒：握两倍的手", "Awakened: twice the handshakes"), color: "#ffb38a" },
  tehtarik: { name: t("冷眼凝视", "Cold Stare"), desc: t("冷脸猫冷冷一瞪，射线贯穿一整排敌人。", "A stone-faced cat glares: a beam pierces a whole line of enemies."), glyph: t("凝视", "Stare"), awaken: t("觉醒：三道凝视", "Awakened: three stares"), color: "#e5e7eb" },
  durian: { name: t("香蕉猫炸弹", "Banana Cat Bomb"), desc: t("扔出香蕉猫，落地爆炸并留下一地委屈。", "Throws Banana Cat, which explodes on landing and leaves sad puddles."), glyph: t("香蕉猫", "Banana"), awaken: t("觉醒：一次扔两只", "Awakened: two at once"), color: "#ffd23f" },
  sambal: { name: t("猫砂盆", "Litter Box"), desc: t("在附近放下猫砂盆，站在上面的敌人会被熏到。", "Drops a litter box nearby; enemies standing in the stink get hurt."), glyph: t("猫砂", "Litter"), awaken: t("觉醒：味道范围大很多", "Awakened: much bigger stink"), color: "#9bc53d" },
  grab: { name: t("半夜暴冲", "Midnight Zoomies"), desc: t("一只猫从远处狂奔而过，撞飞路上所有人。", "A cat zooms in from afar and bowls over everyone in its path."), glyph: t("暴冲", "Zoom"), awaken: t("觉醒：多 2 只猫", "Awakened: +2 cats"), color: "#ff9f1c" },
  aircond: { name: t("哈气", "Hiss"), desc: t("向前哈气，大幅减速敌人。", "Hisses at whatever is in front, slowing it way down."), glyph: t("哈！", "HISS"), awaken: t("觉醒：把敌人吓僵", "Awakened: scares enemies stiff"), color: "#8fe3ff" },
  lottery: { name: t("推下桌子", "Knocked Off the Table"), desc: t("把桌上的东西随机推下去，伤害看运气（1~4 倍）。", "Knocks random things off the table. Damage depends on luck (1–4×)."), glyph: t("啪", "Oops"), awaken: t("觉醒：最贵的东西 8 倍伤害", "Awakened: the priciest thing hits 8×"), color: "#ffd23f" },
  boleh: { name: t("蹦跳猫冲击波", "Hopping Cat Shockwave"), desc: t("蹦跳猫原地蹦跳，“happy happy happy”的冲击波把四周敌人震开。", "A happy cat hops on the spot: a \"happy happy happy\" shockwave knocks enemies back."), glyph: t("Happy!", "Happy!"), awaken: t("觉醒：连跳两次", "Awakened: double hop"), color: "#ffe066" },
  chair: { name: t("我能塞进去的纸箱", "If-I-Fits Box"), desc: t("纸箱常驻绕身，又重又慢。", "Cardboard boxes orbit you: heavy and slow."), glyph: t("纸箱", "Box"), awaken: t("觉醒：纸箱 +2", "Awakened: +2 boxes"), color: "#c8945a" },
  karaoke: { name: t("凌晨三点嚎叫", "3 AM Yowl"), desc: t("向前嚎出音波，慢慢推进并穿透。", "Yowls a slow sound wave that rolls straight through enemies."), glyph: t("嗷呜", "Yowl"), awaken: t("觉醒：前后一起嚎", "Awakened: yowls front and back"), color: "#b388ff" },
  horn: { name: t("尾巴横扫", "Tail Whip"), desc: t("用尾巴扫开前方一大片敌人。", "One swish of the tail sends everyone in front of you flying."), glyph: t("扫！", "Whip!"), awaken: t("觉醒：四面八方都扫", "Awakened: sweeps all around"), color: "#ff8c42" },
  goodmorning: { name: t("猫猫图群发", "Cat Pic Spam"), desc: t("向八个方向群发可爱猫猫图。", "Spams cute cat pictures in eight directions."), glyph: t("猫图", "Cat pic"), awaken: t("觉醒：每张图穿透 2 个", "Awakened: each pic pierces 2"), color: "#ffc6e0" },
  homework: { name: t("天降猫猫", "Raining Cats"), desc: t("猫从天而降，砸中一片。", "Cats fall from the sky and flatten an area."), glyph: t("喵落", "Cat drop"), awaken: t("觉醒：猫的数量加倍", "Awakened: twice the cats"), color: "#ffa94d" },
  walao: { name: t("鱼罐头火箭", "Tuna Can Rocket"), desc: t("射向最近的敌人，命中爆炸。", "Fires at the nearest enemy and explodes on hit."), glyph: t("罐头", "Tuna"), awaken: t("觉醒：爆炸范围大很多", "Awakened: much bigger blast"), color: "#ff6b3d" },
  chalk: { name: t("猫粮连射", "Kibble Shot"), desc: t("又快又准，专打最近的敌人。", "Fast and accurate. Always hits the nearest enemy."), glyph: t("猫粮", "Kibble"), awaken: t("觉醒：猫粮会穿透", "Awakened: kibble pierces"), color: "#d9a066" },
  nurse: { name: t("猫猫急救队", "Paw-ramedics"), desc: t("护士猫和医生猫不会攻击。每隔几秒帮你回血，满血时会等你受伤。", "Nurse Cat and Doctor Cat deal no damage. They heal you every few seconds, and take a break while you are at full HP."), glyph: t("急救", "Heal"), awaken: t("觉醒：生命低于一半时，回血翻倍", "Awakened: heals twice as much below half HP"), color: "#7CFC9A" },
};

export const CAT_ITEMS: Record<string, CatItem> = {
  nasi_lemak: { alias: "kibble_bowl", name: t("满满一碗猫粮", "Big Bowl of Kibble"), desc: t("吃太饱，肚子会弹。每 20 秒挡掉下一次伤害", "A belly so full that hits bounce off. Blocks one hit every 20 s") },
  milo_ice: { alias: "catnip", name: t("猫薄荷", "Catnip"), desc: t("每击败 60 个敌人就发疯 6 秒：武器快 50%，跑得快 30%", "Every 60 kills, zoomies for 6 s: weapons 50% faster, running 30% faster") },
  milo_hot: { alias: "warm_laptop", name: t("温暖的笔记本电脑", "Warm Laptop"), desc: t("坐着不动最舒服。站着不动时，武器快 40%", "Best seat in the house. Weapons fire 40% faster while you stand still") },
  milo_dino: { alias: "lick_treat", name: t("一整包肉泥", "Pack of Lickable Treats"), desc: t("舔个不停。武器开火后，有 12% 机会马上再来一次", "Can't stop licking. Weapons have a 12% chance to fire again at once") },
  kopi_o: { alias: "night_energy", name: t("凌晨三点的能量", "3 AM Energy"), desc: t("在家里跑酷。冲刺可以多连冲一次", "Parkour around the house. Dash one more time in a row") },
  roti_canai: { alias: "biscuits", name: t("踩奶", "Making Biscuits"), desc: t("跳到敌人头上踩奶：你不会受伤，它会，你还会弹起来", "Land on an enemy to knead it: it gets hurt, you don't, and you bounce back up") },
  sister_key: { alias: "open_window", name: t("没关的窗户", "Open Window"), desc: t("说走就走。冲刺完还有 0.4 秒碰不到你", "Gone in a flash. Nothing can touch you for 0.4 s after a dash") },
  sambal_jar: { alias: "spicy", name: t("暴躁脾气", "Spicy Attitude"), desc: t("所有攻击附带燃烧", "All your attacks set enemies on fire") },
  aircond: { alias: "cold_shoulder", name: t("冷淡的眼神", "Cold Shoulder"), desc: t("所有攻击附带减速", "All your attacks slow enemies down") },
  firecracker: { alias: "static_fur", name: t("静电毛", "Static Fur"), desc: t("敌人死亡时爆炸", "Enemies explode when they die") },
  durian_shell: { alias: "cone_of_shame", name: t("伊丽莎白圈", "Cone of Shame"), desc: t("敌人碰你会被刮", "Enemies that touch you get scraped") },
  ang_pao: { alias: "lucky_cat", name: t("招财猫", "Lucky Beckoning Cat"), desc: t("升级和宝箱多一张牌可以选（最多 5 张）", "One more card to choose from in level-ups and chests (up to 5)") },
  double_sugar: { alias: "extra_kittens", name: t("又生了一窝", "Surprise, More Kittens"), desc: t("会射、会丢、会转的武器都多一发。从第二窝起，每发伤害 -3%", "Weapons that shoot, throw or spin send out one more. From the second copy on, each does 3% less damage") },
  chicken_rice: { alias: "tuna", name: t("金枪鱼罐头", "Canned Tuna"), desc: t("满血时回血不会浪费，最多可以超出 30%", "Healing at full HP isn't wasted: you can go up to 30% over the maximum") },
  ai_filter: { alias: "cute_filter", name: t("可爱滤镜", "Cute Filter"), desc: t("每 8 秒，附近 5 个敌人被你萌到，发呆 2 秒", "Every 8 s, 5 enemies nearby stop for 2 s to say aww") },
  food_poison: { alias: "ate_grass", name: t("吃了草", "Ate Grass"), desc: t("又吐了。敌人踩到会受伤，你踩到也会", "Threw up again. Enemies that step in it get hurt, and so do you") },
  tuition_book: { alias: "bird_tv", name: t("窗边看鸟频道", "Bird TV"), desc: t("小鸟帮你跑腿。每 15 秒，把全场的经验叼到屏幕内，走过去就能捡", "The birds run errands: every 15 s they drop all the XP on the map within your screen, ready to pick up") },
  shopee_magnet: { alias: "can_opener", name: t("开罐头的声音", "Can-Opener Sound"), desc: t("每捡 25 颗经验，放出一圈冲击波", "Every 25 XP gems you pick up set off a shockwave") },
  "4d_ticket": { alias: "toe_beans", name: t("爆炸肉垫", "Explosive Toe Beans"), desc: t("暴击会爆炸", "Critical hits explode") },
  grab_helmet: { alias: "bell_collar", name: t("铃铛项圈", "Bell Collar"), desc: t("冲刺时铃铛放出冲击波", "Dashing rings out a shockwave") },
  teh_tarik: { alias: "chonk", name: t("胖橘之力", "Chonk Power"), desc: t("冲刺撞到的敌人会受伤，还会被撞飞", "Dashing into enemies hurts them and sends them flying") },
  liquid_cat: { alias: "liquid_cat", name: t("液体猫", "Liquid Cat"), desc: t("猫是液体。身体变小 20%，更难被打到", "Cats are a liquid. Your body is 20% smaller and harder to hit") },
  spring_paws: { alias: "spring_paws", name: t("弹簧爪子", "Spring Paws"), desc: t("空中能再跳一次", "Jump one more time in the air") },
  cat_tree: { alias: "cat_tree", name: t("豪华猫爬架", "Deluxe Cat Tree"), desc: t("天天练跳高，跳得高 45%", "Trained on the top shelf: jump 45% higher") },
  box_wings: { alias: "box_wings", name: t("纸箱翅膀", "Cardboard Wings"), desc: t("在空中按住跳跃，可以飞 1 秒", "Hold jump in the air to fly for 1 s") },
  turbo_slide: { alias: "turbo_slide", name: t("刚拖好的地板", "Freshly Mopped Floor"), desc: t("冲刺滑得远 60%", "Dashes slide 60% further") },
  nine_landing: { alias: "nine_landing", name: t("永远四脚着地", "Always Lands on Its Feet"), desc: t("从高处落地时放出冲击波，越高越痛", "Landing from up high sets off a shockwave. The higher the fall, the harder it hits") },
  sun_nap: { alias: "sun_nap", name: t("窗边晒太阳", "Sunbeam Nap"), desc: t("暖洋洋的。站着不动时，每秒回复 2.5% 最大生命", "So warm. Restore 2.5% of max HP every second while standing still") },
  lick_wounds: { alias: "lick_wounds", name: t("舔舔就好了", "Lick It Better"), desc: t("5 秒没受伤，就开始每秒回复 2% 最大生命", "After 5 s without being hit, restore 2% of max HP every second") },
  first_aid: { alias: "first_aid", name: t("宠物急救箱", "Pet First-Aid Kit"), desc: t("生命低于 30% 时，马上回复 40%（冷却 60 秒）", "Dropping below 30% HP restores 40% at once (60 s cooldown)") },
  auto_feeder: { alias: "auto_feeder", name: t("自动喂食器", "Auto Feeder"), desc: t("敌人掉小鱼干的机会翻倍", "Enemies drop healing fish twice as often") },
};

export const CAT_ENEMIES: Record<string, CatEnemy> = {
  basic: { alias: "cucumber", name: t("可疑的黄瓜", "Suspicious Cucumber"), color: "#4caf50" },
  mosquito: { alias: "laser_dot", name: t("抓不到的红点", "Uncatchable Red Dot"), color: "#ff2d2d" },
  aunty: { alias: "vacuum", name: t("吸尘器大魔王", "Vacuum Overlord"), color: "#9aa0a6" },
  rempit: { alias: "shiba", name: t("隔壁的柴犬", "Neighbour's Shiba"), color: "#e0a050" },
  matchmaker: { alias: "spray_bottle", name: t("喷水瓶警察", "Spray Bottle Police"), bullet: t("水", "Spritz"), color: "#3fa7ff" },
  groupchat: { alias: "yarn", name: t("转圈猫", "Spinning Cat"), color: "#ff6fa8" },
  seen: { alias: "mini_yarn", name: t("疑惑猫", "Confused Cat"), color: "#ffb3d1" },
  tutor: { alias: "vet", name: t("拿针的兽医", "Needle-Happy Vet"), bullet: t("针", "Shot"), color: "#80d0ff" },
  ahlong: { alias: "big_dog", name: t("柴犬的健身搭子", "Shiba's Gym Buddy"), color: "#5b4636" },
  sister: { alias: "alley_boss", name: t("巷口大哥橘猫", "Orange Alley Boss"), color: "#ff8c1a" },
  headteacher: { alias: "owner", name: t("铲屎官", "The Human"), bullet: t("洗澡", "Bath"), color: "#4fc3f7" },
  helicat: { alias: "helicopter_cat", name: t("直升机猫", "Helicopter Cat"), bullet: t("毛球", "Hairball"), color: "#ff9f43" },
  rocketcat: { alias: "rocket_cat", name: t("冲向月球喵", "To-The-Moon Cat"), color: "#ff6b3d" },
  pilotcat: { alias: "pilot_cat", name: t("无证机长", "Captain No-Licence"), bullet: t("鱼干", "Snack"), color: "#4aa8ff" },
  // campaign mobs and bosses
  human: { alias: "human", name: t("人类", "Human"), color: "#7fb2e5" },
  leech: { alias: "leech", name: t("粘人水蛭", "Clingy Leech"), color: "#7a3b52" },
  monkey: { alias: "monkey", name: t("大鼻子猴", "Big-Nose Monkey"), bullet: t("香蕉皮", "Peel"), color: "#c9783c" },
  boar: { alias: "boar", name: t("莽撞野猪", "Reckless Boar"), color: "#6d5140" },
  hornbill: { alias: "hornbill", name: t("头盔犀鸟", "Helmet Hornbill"), bullet: t("果核", "Pit"), color: "#ffb02e" },
  ox: { alias: "ox", name: t("打工牛", "Overtime Ox"), color: "#8d6e5a" },
  clock: { alias: "clock", name: t("周一闹钟", "Monday Alarm"), color: "#ff5252" },
  horse: { alias: "horse", name: t("赶 Deadline 的马", "Deadline Horse"), color: "#b5713c" },
  email: { alias: "email", name: t("99+ 未读邮件", "99+ Unread Emails"), bullet: t("附件", "Attachment"), color: "#f5f0e1" },
  laptop: { alias: "laptop", name: t("蓝屏电脑", "Blue-Screen Laptop"), bullet: t("错误", "Error"), color: "#2f7df6" },
  printer: { alias: "printer", name: t("卡纸打印机", "Paper-Jam Printer"), bullet: t("卡纸", "Jam"), color: "#cfd6de" },
  b_cucumber: { alias: "b_cucumber", name: t("黄瓜大王", "Cucumber King"), bullet: t("黄瓜片", "Slice"), color: "#3fae49" },
  b_shiba: { alias: "b_shiba", name: t("肌肉柴犬", "Swole Shiba"), bullet: t("蛋白粉", "Protein"), color: "#e0a050" },
  b_owner: { alias: "b_owner", name: t("终极铲屎官", "Ultimate Human"), bullet: t("猫砂", "Litter"), color: "#4fc3f7" },
  b_boar: { alias: "b_boar", name: t("野猪王", "Boar King"), bullet: t("泥巴", "Mud"), color: "#5a4133" },
  b_croc: { alias: "b_croc", name: t("鳄鱼大哥", "Big Croc"), bullet: t("牙齿", "Tooth"), color: "#4f8a3c" },
  b_printer: { alias: "b_printer", name: t("史诗级卡纸", "The Great Paper Jam"), bullet: t("A4 纸", "A4"), color: "#d5dbe3" },
  b_manager: { alias: "b_manager", name: t("主管", "The Manager"), bullet: t("需求", "Request"), color: "#5b6b8c" },
  b_ceo: { alias: "b_ceo", name: t("大老板", "The Big Boss"), bullet: t("KPI", "KPI"), color: "#d4a72c" },
  b_tutor: { alias: "b_tutor", name: t("纸箱教官", "Sergeant Box"), bullet: t("纸箱", "Box"), color: "#c8945a" },
  boss: { alias: "chief_vet", name: t("动物医院院长", "Chief Vet"), bullet: t("疫苗", "Vaccine"), color: "#ffd700" },
};

/** alias → mechanic id, for events_cat.txt. */
export const CAT_ITEM_ALIAS: Record<string, string> = Object.fromEntries(Object.entries(CAT_ITEMS).map(([id, v]) => [v.alias, id]));
export const CAT_ENEMY_ALIAS: Record<string, string> = Object.fromEntries(Object.entries(CAT_ENEMIES).map(([id, v]) => [v.alias, id]));

/** Picture (scripts/icons.py) for each item where there is no room for its name. */
export const CAT_ITEM_ICON: Record<string, string> = {
  nasi_lemak: "kibble_bowl", milo_ice: "catnip", milo_hot: "laptop", milo_dino: "lick_treat", kopi_o: "moon", roti_canai: "biscuits", sister_key: "window",
  sambal_jar: "chili", aircond: "ice", firecracker: "static", durian_shell: "cone", ang_pao: "lucky_cat", double_sugar: "kittens", chicken_rice: "tuna",
  ai_filter: "camera", food_poison: "sprout", tuition_book: "bird", shopee_magnet: "can_opener", "4d_ticket": "toe_beans", grab_helmet: "bell", teh_tarik: "chonk", liquid_cat: "liquid",
  spring_paws: "spring", cat_tree: "cat_tree", box_wings: "box_wings", turbo_slide: "mop", nine_landing: "landing",
  sun_nap: "sun", lick_wounds: "tongue", first_aid: "bandage", auto_feeder: "feeder",
};
