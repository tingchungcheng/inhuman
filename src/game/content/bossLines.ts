import type { BondId } from "../simulation/types";
import type { Bilingual } from "./types";

/** What bosses say when they stop the fight (simulation/bossScenes.ts). */
const t = (zh: string, en: string): Bilingual => ({ zh, en });

/** The Manager before each of his four questions. */
export const MANAGER_ASKS: Bilingual[] = [
  t("先别打。绩效面谈，第一题。答错扣钱。", "Hold it. Performance review, question one. Wrong answers cost you."),
  t("我看你挺闲的，再考你一题。", "You seem to have a lot of free time. One more."),
  t("这题实习生都会。你应该也会吧？", "The interns got this one. Surely you can too?"),
  t("我……我只剩一口气了……最后一题，答完才准下班。", "I... am hanging by a thread... last one, then you may go home."),
];
export const MANAGER_RIGHT: Bilingual[] = [t("……居然对了？等等，我查一下。", "...Correct? Wait, let me check."), t("运气不错。先让我缓缓。", "Lucky guess. Give me a second."), t("你是不是偷偷上网课了？", "Have you been taking courses?"), t("好吧……你可以下班了……", "Fine... you may go home...")];
export const MANAGER_WRONG: Bilingual[] = [t("错。这笔钱从你薪水里扣。", "Wrong. That comes out of your pay."), t("错。扣钱，下次注意。", "Wrong. Deducted. Do better."), t("实习生都比你强。扣。", "The interns beat you. Deducted."), t("错……死前我也要扣……", "Wrong... my last act is a deduction...")];
export const MANAGER_LATE: Bilingual = t("时间到。沉默也算答错。", "Time's up. Silence counts as wrong.");

export interface Offer {
  /** Coins for walking away; the last offer is a promotion instead. */
  coins: number;
  promo: boolean;
  pitch: Bilingual;
  ask: Bilingual;
  accept: Bilingual;
  no: Bilingual;
}
/** The Big Boss buys you out, three times, each time for more. */
export const OFFERS: Offer[] = [
  {
    coins: 100, promo: false,
    pitch: t("年轻人，停一停。打打杀杀多累啊。", "Easy there, young one. All this fighting looks exhausting."),
    ask: t("给你 100 金币，咱们就当没见过。怎么样？", "Take 100 coins and we never met. Deal?"),
    accept: t("收下 100 金币", "Take the 100 coins"),
    no: t("我不是来要零花钱的", "I'm not here for pocket money"),
  },
  {
    coins: 500, promo: false,
    pitch: t("好，有骨气。我就欣赏你这种人……才有鬼。", "Backbone. I admire that... no, I don't."),
    ask: t("500 金币。够你躺平一阵子了。拿了就走，别回头。", "500 coins. Enough to nap for a while. Take it and don't look back."),
    accept: t("收下 500 金币", "Take the 500 coins"),
    no: t("我的尊严不止 500", "My dignity costs more than that"),
  },
  {
    coins: 0, promo: true,
    pitch: t("等……等等！有话好说！公司需要你！", "W-wait! Let's talk! The company needs you!"),
    ask: t("我给你升职！当主管！送你一件主管套装。只要你现在停手。", "I'll promote you! You'll be a Manager! You even get part of the uniform. Just stop!"),
    accept: t("接受升职", "Accept the promotion"),
    no: t("我要的是准时下班", "I just want to go home on time"),
  },
];
export const CEO_SOLD: Bilingual[] = [t("识相。保安，送客。", "Smart. Security, show them out."), t("我就知道。每个人都有价码。", "I knew it. Everyone has a price."), t("恭喜升职！这个周末先加个班。", "Congratulations! Now, about this weekend...")];
export const CEO_REFUSED: Bilingual[] = [t("敬酒不吃吃罚酒！", "Then we do this the hard way!"), t("你会后悔的！全公司，给我上！", "You'll regret it! Everyone, get them!"), t("不……我的……股价……", "No... my... share price...")];

/** The Shiba's drill, before each round and after it. */
export const DRILL: Bilingual[] = [t("热身结束！跟着我，五下！", "Warm-up's over! Follow me, five reps!"), t("才刚热身！快一点！", "That was easy! Faster!"), t("最后冲刺！不准停！", "Final push! No stopping!")];
export const DRILL_PERFECT: Bilingual = t("完美！连我都跟不上了……", "Perfect! Even I can't keep up...");
export const DRILL_OK: Bilingual = t("还行，再练练。", "Not bad. Keep training.");
export const DRILL_BAD: Bilingual = t("姿势错误！出去跑圈！", "Terrible form! Go run laps!");

export const HUG: Bilingual = t("宝贝～～亲一个！！", "Baby~~ KISSIES!!");
export const HUG_FREE: Bilingual = t("挣脱了！", "You broke free!");
export const HUG_KISSED: Bilingual = t("被亲了一大口……", "Smooched. Thoroughly.");
/** What the vet does to the patient in each phase. All of it stays on until the vet is beaten. */
export const BIND_LINES: Record<BondId, Bilingual> = {
  cone: t("乖，戴上它，不准舔伤口。", "Wear this. No licking the stitches."),
  numb: t("打一针麻醉，往哪走就随缘了。", "Just a little anaesthetic. Where you walk next is up to fate."),
  wrap: t("还敢动？裹起来，做成猫肉卷！", "Still moving? Then you become a purrito!"),
};
/** Short names for the list under the boss's HP. */
export const BOND_NAMES: Record<BondId, Bilingual> = {
  cone: t("伊丽莎白圈", "Cone"),
  numb: t("麻醉：方向随机", "Anaesthetic: random steering"),
  wrap: t("猫肉卷：不能冲刺", "Purrito: no dash"),
};
export const FREED: Bilingual = t("出院了！束缚全部解除！", "Discharged! Everything comes off!");
/** Shouted when a boss is dazed. */
export const OPENING: Bilingual[] = [t("趁现在！", "Now's your chance!"), t("使出全力吧！", "Give it everything!"), t("使出最强一击吧！", "Hit with all you've got!")];
export const MORPH: Bilingual = t("晒够了。该上班车了。", "Enough sunbathing. Time to drive.");
export const MORPH_NAME: Bilingual = t("东马汽车模式", "EAST MALAYSIA CAR MODE");
export const SCAN: Bilingual = t("扫描中……正在复印：你 x 3", "Scanning... now copying: you x 3");
