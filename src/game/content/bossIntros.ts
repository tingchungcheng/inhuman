import { getTheme } from "./theme";
import type { Bilingual } from "./types";

/** What the entrance of a boss says: a nickname above the name, and one short joke below it. */
export interface BossIntro {
  title: Bilingual;
  line: Bilingual;
}

const intro = (titleZh: string, titleEn: string, lineZh: string, lineEn: string): BossIntro => ({
  title: { zh: titleZh, en: titleEn },
  line: { zh: lineZh, en: lineEn },
});

/** By enemy id. Keep a line to one breath: about 20 Chinese characters or 10 English words. */
export const BOSS_INTROS: Record<string, BossIntro> = {
  b_cucumber: intro("猫界第一惊吓", "The Original Jump Scare", "专门站在你背后，然后什么都不做。", "Stands behind cats. That is the whole job."),
  b_shiba: intro("从不错过练胸日", "Never Skips Chest Day", "今天练胸，明天练胸，后天还是练胸。", "Skips every other day, though."),
  boss: intro("猫见猫怕的神医", "The Miracle Doctor", "每只猫一看到他，病就突然好了。", "One look and every cat feels fine again."),
  b_owner: intro("一天要亲你八百次", "800 Kisses a Day", "洗澡、剪指甲、拍照，一样都逃不掉。", "Bath, nail trim, photo shoot. No escape."),
  b_boar: intro("泥坑 VIP 会员", "Mud Spa VIP", "刹车坏了三年，一直没去修。", "His brakes broke three years ago. Still not fixed."),
  b_croc: intro("职业晒太阳选手", "Professional Sunbather", "八小时没动过，绝对不是在等你。", "Hasn't moved in 8 hours. Definitely not waiting for you."),
  b_printer: intro("全公司最怕的同事", "The Worst Coworker", "你越赶 Deadline，它越要卡纸。", "Smells your deadline. Jams right on time."),
  b_manager: intro("五分钟会议发明人", "Inventor of the 5-Minute Meeting", "说好五分钟，现在是第三个小时。", "This is hour three."),
  b_ceo: intro("画饼大师", "Master of Empty Promises", "饼画得又大又圆，就是没人吃到过。", "The bonus is always next year."),
  b_tutor: intro("专教新猫三十年", "Training Kittens for 30 Years", "从没走出过纸箱，也没人敢问为什么。", "Never left the box. Nobody dares ask why."),
};

export function bossIntro(id: string): BossIntro | undefined {
  // the KL stage's last boss shares an id with the vet, but is a company boss
  return BOSS_INTROS[id === "boss" && getTheme() === "kl" ? "b_ceo" : id];
}
