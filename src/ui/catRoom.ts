/**
 * The cat corner's room: one interaction system for every cat, and what makes each cat itself as data.
 * A new toy needs a picture in TOYS and one Reaction per cat; a new way to play needs an act in catActs.ts.
 */
import bananaPic from "../assets/cozy/toy_banana.webp";
import boomboxPic from "../assets/cozy/toy_boombox.webp";
import contractPic from "../assets/cozy/toy_contract.webp";
import dumbbellPic from "../assets/cozy/toy_dumbbell.webp";
import fishPic from "../assets/cozy/toy_fish.webp";
import tissuePic from "../assets/cozy/toy_tissue.webp";
import yarnPic from "../assets/cozy/toy_yarn.webp";
import type { CatId, GiftId } from "../game/meta";
import type { Act } from "./catActs";

export type L = [zh: string, en: string];
export type Eyes = "open" | "dry" | "shut" | "joy" | "half" | "wide";
export type Mouth = "own" | "smile" | "open" | "flat" | "sad" | "o";
export interface Face {
  eyes: Eyes;
  mouth: Mouth;
  blush?: boolean;
}
/** What the whole cat does meanwhile (classes in cozy.css). */
export type Move = "hop" | "dance" | "wobble" | "shiver" | "turn" | "lean" | "nod" | "squash" | "lift" | "chase" | "stretch" | "peek" | "still";
export type Fx = "heart" | "note" | "star" | "tear" | "dots" | "bang" | "zzz" | "crumb" | "paw" | "sweat";

export interface Reaction {
  move: Move;
  face: Face;
  fx: Fx;
  lines: L[];
  /** Said instead once the cat rubs your legs (stage 3). */
  warm?: L[];
}
export interface ToyReaction extends Reaction {
  act: Act;
}

export type ToyId = "banana" | "yarn" | "fish" | "boombox" | "tissue" | "contract" | "dumbbell";
/** Width in room units (the room is 1783 x 882), and its name. */
export const TOYS: Record<ToyId, { src: string; w: number; name: L }> = {
  banana: { src: bananaPic, w: 140, name: ["香蕉", "Banana"] },
  yarn: { src: yarnPic, w: 146, name: ["毛线球", "Yarn ball"] },
  fish: { src: fishPic, w: 112, name: ["鱼玩具", "Toy fish"] },
  boombox: { src: boomboxPic, w: 142, name: ["音响", "Boombox"] },
  tissue: { src: tissuePic, w: 124, name: ["纸巾", "Tissues"] },
  contract: { src: contractPic, w: 116, name: ["合同", "Contract"] },
  dumbbell: { src: dumbbellPic, w: 132, name: ["哑铃", "Dumbbell"] },
};
/** Where the toys lie: three that every cat has, and the cat's own on the left. */
export const TOY_SPOT: Record<"banana" | "yarn" | "fish" | "own", [number, number]> = { banana: [772, 690], yarn: [898, 612], fish: [912, 716], own: [300, 652] };

export type DayPart = "morning" | "day" | "evening" | "night";
export const dayPart = (h: number): DayPart => (h < 5 || h >= 22 ? "night" : h < 11 ? "morning" : h < 18 ? "day" : "evening");

export interface CatRoom {
  own: ToyId;
  toys: Partial<Record<ToyId, ToyReaction>>;
  /** Tapping the cat, before it lets you pet it and after. */
  poke: { shy: Reaction[]; pet: Reaction[] };
  /** Resting face while it does not trust you, is used to you, and loves you. */
  mood: [Face, Face, Face];
  /** What it gets up to by itself, by the clock on the wall. */
  idle: Record<DayPart, Reaction>;
  gifts: Record<GiftId, L>;
  /** Energy, clingy, brave, chatty: out of five. */
  nature: [number, number, number, number];
  habit: L[];
}

const f = (eyes: Eyes, mouth: Mouth, blush = false): Face => ({ eyes, mouth, blush });

export const CAT_ROOM: Record<CatId, CatRoom> = {
  happy: {
    own: "boombox",
    mood: [f("open", "flat"), f("open", "smile"), f("open", "own", true)],
    toys: {
      banana: { act: "juggle", move: "dance", face: f("open", "own"), fx: "star", lines: [["看我看我！香蕉杂技！", "Look look look! Banana circus!"], ["左爪！右爪！哎哟差点掉了！", "Left paw! Right paw! Whoops, almost!"]], warm: [["这招我练了一下午，就等你回来看！", "I practised this all afternoon, just to show you!"]] },
      yarn: { act: "chase", move: "chase", face: f("open", "own"), fx: "star", lines: [["别跑——！你跑不掉的——！", "Come baaack! You can't outrun me!"], ["它滚我就追！它不滚我也追！", "It rolls, I chase. It stops, I still chase."]] },
      fish: { act: "head", move: "dance", face: f("joy", "smile"), fx: "note", lines: [["鱼鱼帽子！新造型！", "Fish hat! New look!"], ["头上有鱼的时候，不可以低头。这是规矩。", "Rule one of fish hats: never look down."]] },
      boombox: { act: "party", move: "dance", face: f("joy", "own", true), fx: "note", lines: [["音乐——起！左爪右爪转圈圈！", "Music! Left paw, right paw, spin!"], ["楼下邻居？楼下邻居也在跳！", "The neighbours? They're dancing too!"]] },
    },
    poke: {
      shy: [
        { move: "hop", face: f("wide", "o"), fx: "bang", lines: [["哇！吓我一跳！……再来一次？", "Wah! You scared me! ...Do it again?"]] },
        { move: "peek", face: f("open", "flat"), fx: "dots", lines: [["（歪头打量你）你会跳舞吗？", "(tilts its head) Can you dance?"]] },
      ],
      pet: [
        { move: "squash", face: f("joy", "smile", true), fx: "heart", lines: [["呼噜呼噜呼噜——对，就是耳朵后面！", "Purrrrr. Yes, right behind the ear!"]] },
        { move: "dance", face: f("open", "own", true), fx: "note", lines: [["Happy happy happy~", "Happy happy happy~"]] },
        { move: "hop", face: f("joy", "own", true), fx: "heart", lines: [["击掌！不对，击爪！", "High five! No wait, high paw!"]] },
      ],
    },
    idle: {
      morning: { move: "stretch", face: f("shut", "open"), fx: "star", lines: [["早安！我已经跳完三支舞了！", "Morning! I've already done three dances!"]] },
      day: { move: "dance", face: f("joy", "smile"), fx: "note", lines: [["今天的舞步是：全部。", "Today's dance moves: all of them."]] },
      evening: { move: "hop", face: f("open", "own"), fx: "note", lines: [["晚上了！是派对时间！", "It's evening! That means party!"]] },
      night: { move: "still", face: f("shut", "smile"), fx: "zzz", lines: [["（睡着了，后腿还在打拍子）", "(asleep, back leg still keeping the beat)"]] },
    },
    gifts: {
      yarn: ["毛线球！！它会滚！我也会滚！我们是天生一对！", "YARN! It rolls! I roll! It's perfect!"],
      lick_treat: ["吸溜吸溜——好吃到想转圈！", "Slurp slurp! So good I have to spin!"],
      mouse: ["它不会跳舞？没关系，我教它！", "It can't dance? No worries, I'll teach it!"],
      coffee: ["喝了一口。今晚不用睡了，跳到天亮！", "One sip. No sleep tonight, only dancing!"],
      tuna: ["整、整罐都是我的？！今天是我生日吗！", "The whole can?! Is it my birthday?!"],
    },
    nature: [5, 4, 4, 5],
    habit: [["听到塑料袋声也会跳舞", "Dances to the sound of plastic bags"], ["开心时会先转三圈", "Spins three times when happy"]],
  },
  banana: {
    own: "tissue",
    mood: [f("open", "own"), f("dry", "smile"), f("dry", "smile", true)],
    toys: {
      banana: { act: "hug", move: "squash", face: f("joy", "smile", true), fx: "heart", lines: [["（紧紧抱住）……不给。这是我弟弟。", "(hugs it tight) ...No. This is my little brother."], ["它跟我一样黄……呜……我们不会分开的……", "It's as yellow as me... *sniff* ...we're never splitting up."]], warm: [["……好吧，借你抱三秒。一、二、三，还我。", "...Fine, you can hold it for three seconds. One, two, three. Give it back."]] },
      yarn: { act: "tangle", move: "wobble", face: f("joy", "open"), fx: "star", lines: [["呜哇——我被缠住了——！……还挺好玩的。", "Waaah, I'm tangled! ...This is kind of fun."], ["救命！……等一下再救，再玩一会儿。", "Help! ...Actually, help me later."]] },
      fish: { act: "bite", move: "shiver", face: f("joy", "smile"), fx: "crumb", lines: [["（咬）……是塑料的。我还是咬。", "(bites) ...It's plastic. I'm still biting."], ["我咬了它，它没有哭。它比我坚强。", "I bit it and it didn't cry. It's stronger than me."]] },
      tissue: { act: "wipe", move: "nod", face: f("dry", "smile", true), fx: "tear", lines: [["（擤——）……谢谢。这是今天的第八张。", "(honk) ...Thanks. That's tissue number eight today."], ["擦干净了……啊，又流出来了。", "All dry... oh. There it goes again."]] },
    },
    poke: {
      shy: [
        { move: "shiver", face: f("wide", "sad"), fx: "tear", lines: [["呜哇！不要剥我的皮！", "Waaah! Please don't peel me!"]] },
        { move: "lean", face: f("open", "own"), fx: "sweat", lines: [["你、你看错了，我只是水果……", "Y-you're mistaken. I'm just fruit..."]] },
      ],
      pet: [
        { move: "squash", face: f("joy", "smile", true), fx: "heart", lines: [["呜……好舒服……再摸一下……", "*sniff* ...that's nice... one more..."]] },
        { move: "wobble", face: f("open", "smile", true), fx: "tear", lines: [["这是开心的眼泪，不要停手。", "These are happy tears. Don't stop."]] },
        { move: "hop", face: f("wide", "o"), fx: "bang", lines: [["香蕉皮！你踩到香蕉皮了！……骗你的。", "Banana peel! Watch out! ...Just kidding."]] },
      ],
    },
    idle: {
      morning: { move: "stretch", face: f("shut", "open"), fx: "tear", lines: [["早……梦到自己变成香蕉奶昔了……", "Morning... I dreamt I was a smoothie..."]] },
      day: { move: "lean", face: f("dry", "flat"), fx: "sweat", lines: [["灯好亮，我会不会变黑……", "That lamp is so bright. Am I going brown...?"]] },
      evening: { move: "peek", face: f("open", "sad"), fx: "tear", lines: [["外面下雨了……雨也在哭……", "It's raining out there... even the sky is crying..."]] },
      night: { move: "still", face: f("shut", "sad"), fx: "zzz", lines: [["（缩成一根睡着了）……呜……呼……", "(asleep, curled up like a banana) ...sniff... zzz..."]] },
    },
    gifts: {
      yarn: ["呜……你还记得我喜欢软软的东西……", "*sniff* ...you remembered I like soft things..."],
      lick_treat: ["香蕉口味的！！呜哇啊啊啊太好吃了！", "BANANA FLAVOUR! Waaah, it's so good!"],
      mouse: ["它的眼睛好大……看起来也想哭……", "Its eyes are so big... it wants to cry too..."],
      coffee: ["好苦……呜……跟我的命一样苦……", "So bitter... *sniff* ...just like my life..."],
      tuna: ["呜哇哇哇！不是难过！是太香了！", "WAAAAH! I'm not sad! It smells too good!"],
    },
    nature: [2, 5, 1, 3],
    habit: [["哭完一定要喝水，补回来", "Always drinks after crying, to refill"], ["不敢经过水果摊", "Refuses to walk past fruit stalls"]],
  },
  handshake: {
    own: "contract",
    mood: [f("open", "flat"), f("open", "own"), f("open", "own", true)],
    toys: {
      banana: { act: "shake", move: "nod", face: f("open", "own"), fx: "star", lines: [["你好，香蕉先生。合作愉快。", "Mr. Banana. A pleasure doing business."], ["握手很有力。没有骨头，但很有力。", "Firm grip. No bones, but a firm grip."]] },
      yarn: { act: "hide", move: "peek", face: f("half", "own"), fx: "dots", lines: [["毛线球？什么毛线球？嘿嘿嘿。", "Yarn? What yarn? Hehehe."], ["先由我保管。利息另算。", "I'll look after it for you. Interest applies."]], warm: [["……好啦，给你看，在后面。我们是伙伴嘛。", "...Fine, it's behind me. We're partners, after all."]] },
      fish: { act: "eat", move: "nod", face: f("joy", "own"), fx: "crumb", lines: [["这个是手续费。（咔嚓）", "That's the handling fee. (crunch)"], ["塑料味的手续费，也是手续费。", "A plastic handling fee is still a handling fee."]] },
      contract: { act: "stamp", move: "squash", face: f("open", "own"), fx: "paw", lines: [["盖章！第三条：每天摸头不得少于五次。", "Stamped! Clause three: no fewer than five head pats a day."], ["小字部分不用看，都是关于罐头的。", "Never mind the small print. It's all about tuna."]] },
    },
    poke: {
      shy: [
        { move: "nod", face: f("open", "own"), fx: "paw", lines: [["先握手，再谈别的。", "Handshake first. Then we talk."]] },
        { move: "peek", face: f("half", "flat"), fx: "dots", lines: [["戳我一下，收费一条小鱼干。", "One poke costs one fish snack."]] },
      ],
      pet: [
        { move: "squash", face: f("joy", "own", true), fx: "heart", lines: [["嘿嘿嘿……这个不收你钱。", "Hehehe... this one's on the house."]] },
        { move: "nod", face: f("open", "own", true), fx: "paw", lines: [["握手！再握！换另一只爪！", "Shake! Again! Now the other paw!"]] },
        { move: "wobble", face: f("shut", "smile", true), fx: "heart", lines: [["谈判时间暂停。先摸。", "Negotiations paused. Pet first."]] },
      ],
    },
    idle: {
      morning: { move: "stretch", face: f("shut", "open"), fx: "star", lines: [["早。今天的行程：握手、握手、午睡、握手。", "Morning. Today's schedule: handshake, handshake, nap, handshake."]] },
      day: { move: "nod", face: f("open", "own"), fx: "paw", lines: [["我刚跟空气清新机握了手。它很冷淡。", "I just shook hands with the fan. Very cold fellow."]] },
      evening: { move: "peek", face: f("half", "own"), fx: "dots", lines: [["你看那些窗户，每一扇后面都有一只手可以握。", "See those windows? Behind every one, a hand to shake."]] },
      night: { move: "still", face: f("shut", "own"), fx: "zzz", lines: [["（站着睡着了，爪子还举着）", "(asleep standing up, paw still out)"]] },
    },
    gifts: {
      yarn: ["成交。……我是说，谢谢。", "Deal. ...I mean, thank you."],
      lick_treat: ["行贿？我喜欢你的风格。嘿嘿嘿。", "A bribe? I like your style. Hehehe."],
      mouse: ["老鼠！！终于有人的爪子跟我一样大！握手握手握手！", "A MOUSE! Finally, someone with paws my size! Shake shake shake!"],
      coffee: ["开会用的。很专业。", "For meetings. Very professional."],
      tuna: ["这么大的礼……你想签什么？我都签。", "A gift this big... What do you want signed? I'll sign it."],
    },
    nature: [3, 3, 5, 5],
    habit: [["跟门把手也要握一下", "Shakes hands with door handles"], ["说「规矩」的时候不会眨眼", "Never blinks when saying “rules”"]],
  },
  sigma: {
    own: "dumbbell",
    mood: [f("half", "own"), f("open", "own"), f("open", "smile", true)],
    toys: {
      banana: { act: "ignore", move: "turn", face: f("half", "flat"), fx: "dots", lines: [["……", "..."], ["（看了一眼，转过去了）", "(glances at it, turns away)"]], warm: [["……放着吧。我等下自己会看。", "...Leave it there. I'll look at it later. Alone."]] },
      yarn: { act: "pat", move: "still", face: f("half", "flat"), fx: "sweat", lines: [["我没有玩。是它自己滚的。", "I didn't play. It rolled on its own."], ["一下。只是测试手感。", "One tap. Purely to test it."]], warm: [["……你没看到。对吧。", "...You saw nothing. Right?"]] },
      fish: { act: "eat", move: "turn", face: f("shut", "flat"), fx: "crumb", lines: [["鱼？这里从来没有鱼。", "Fish? There was never a fish."], ["（嘴角有一片塑料鱼鳞）", "(there's a plastic fish scale on its chin)"]] },
      dumbbell: { act: "lift", move: "lift", face: f("half", "flat"), fx: "sweat", lines: [["九十八。九十九。……你数错了，重来。", "Ninety-eight. Ninety-nine. ...You miscounted. Again."], ["痛苦是暂时的。毛是永远的。", "Pain is temporary. Fur is forever."]] },
    },
    poke: {
      shy: [
        { move: "still", face: f("half", "flat"), fx: "dots", lines: [["……你在干什么。", "...What are you doing."]] },
        { move: "turn", face: f("half", "own"), fx: "dots", lines: [["不约。我在独处。", "Not now. I'm busy being alone."]] },
      ],
      pet: [
        { move: "squash", face: f("shut", "smile", true), fx: "heart", lines: [["……三秒。……五秒也行。", "...Three seconds. ...Five is also fine."]] },
        { move: "lean", face: f("half", "smile", true), fx: "sweat", lines: [["这不是呼噜，是引擎声。", "That's not purring. That's an engine."]] },
        { move: "turn", face: f("open", "own", true), fx: "dots", lines: [["（背对着你，尾巴搭在你手上）", "(turns its back, rests its tail on your hand)"]] },
      ],
    },
    idle: {
      morning: { move: "lift", face: f("half", "flat"), fx: "sweat", lines: [["你现在才起？我五点就醒了。", "You're only up now? I've been awake since five."]] },
      day: { move: "still", face: f("half", "own"), fx: "dots", lines: [["我不是在发呆。我在规划。", "I'm not zoning out. I'm strategising."]] },
      evening: { move: "turn", face: f("half", "flat"), fx: "dots", lines: [["月亮。也是一个人。很懂。", "The moon. Also alone. It gets it."]] },
      night: { move: "still", face: f("shut", "flat"), fx: "zzz", lines: [["（睡着了，表情还是很严肃）", "(asleep, still looking serious)"]] },
    },
    gifts: {
      yarn: ["小孩子的东西。……放我窝里。", "Kids' stuff. ...Put it in my bed."],
      lick_treat: ["……（吃得比谁都快）", "...(finishes it faster than anyone)"],
      mouse: ["它不说话。我喜欢它。", "It doesn't talk. I like it."],
      coffee: ["黑咖啡。不加糖。……你懂我。", "Black. No sugar. ...You get me."],
      tuna: ["蛋白质。……谢了。真的。", "Protein. ...Thanks. I mean it."],
    },
    nature: [3, 1, 5, 1],
    habit: [["偷偷对着镜子练眼神", "Practises that look in the mirror"], ["只在你睡着后才靠过来", "Only comes closer once you're asleep"]],
  },
};

export const GIFT_NAME: Record<GiftId, L> = {
  yarn: ["毛线球", "Yarn ball"],
  lick_treat: ["猫条", "Lick treat"],
  mouse: ["玩具老鼠", "Toy mouse"],
  coffee: ["黑咖啡", "Black coffee"],
  tuna: ["豪华金枪鱼罐头", "Deluxe tuna"],
};
export const NATURE: L[] = [["精力", "Energy"], ["粘人", "Clingy"], ["胆子", "Courage"], ["话多", "Chatty"]];
