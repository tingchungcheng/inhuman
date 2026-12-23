import type { CatId } from "../game/meta";

type L = [zh: string, en: string];

/** What each cat says to its human on the cat corner screen, by bond stage (0..5). */
export const BOND_LINES: Record<CatId, L[][]> = {
  happy: [
    [["喵？（远远地看着你）你是谁的铲屎官？", "Meow? (watching from afar) Whose human are you?"], ["Happy happy happy~ 嗯？别靠太近哦。", "Happy happy happy~ Hm? Not too close."]],
    [["（闻闻你的手）……有小鱼干的味道！", "(sniffs your hand) ...smells like fish snacks!"], ["我教你跳舞！左爪、右爪、转圈圈！", "Let me teach you to dance! Left paw, right paw, spin!"]],
    [["摸头可以！但是只能摸三下！……好吧四下。", "You can pet my head! Only three times! ...okay four."], ["你回来啦！我刚刚在跳舞等你！", "You're back! I was dancing while I waited!"]],
    [["（一直蹭你的腿）喵~ 喵~ 今天的罐头呢？", "(rubs against your legs) Meow~ meow~ where's today's can?"], ["你走到哪我就跟到哪，嘿嘿。", "Wherever you go I follow. Hehe."]],
    [["（在你腿上转三圈然后躺下）这里是我的位置了。", "(spins three times on your lap and lies down) This spot is mine now."], ["跳累了……借你的腿睡一下……呼噜呼噜……", "Tired from dancing... borrowing your lap... purr purr..."]],
    [["你就是我的铲屎官！我决定了！", "You are my human! I've decided!"], ["每天回家都要第一个看到我跳舞哦！", "When you come home, my dance is the first thing you see!"]],
  ],
  banana: [
    [["呜……不要看我……我只是一根普通的香蕉……", "Uh... don't look at me... I'm just a normal banana..."]],
    [["你又来了……你不怕我哭吗……", "You came back... aren't you scared I'll cry..."], ["今天只哭了三次哦，进步了吧？", "I only cried three times today. That's progress right?"]],
    [["摸头……可以……呜……好舒服……", "Head pats... okay... uh... that feels nice..."], ["有你在，香蕉皮好像都没那么黑了。", "With you here my peel isn't so brown anymore."]],
    [["（边哭边蹭你）我才没有在撒娇……呜……", "(rubs against you while crying) I'm not being clingy... uh..."], ["我哭的时候你会摸我，所以我现在故意哭。呜哇~", "You pet me when I cry, so now I cry on purpose. Waaah~"]],
    [["（缩在你腿上）你的腿比纸箱还暖……", "(curled up on your lap) Your lap is warmer than a box..."]],
    [["你是我的铲屎官……这次是开心的眼泪哦。", "You're my human... these are happy tears this time."], ["就算我变成香蕉面包，你也要记得喂我。", "Even if I become banana bread, remember to feed me."]],
  ],
  handshake: [
    [["！！！（捂嘴）……你、你好……", "!!! (covers mouth) ...h-hello..."]],
    [["（从沙发后面偷看你）……没、没什么！", "(peeks at you from behind the sofa) ...n-nothing!"], ["我……我其实知道很多八卦哦……但不能说……", "I... I actually know lots of gossip... but I can't tell..."]],
    [["可以摸……但是不要摸肚子！", "You can pet me... but not the belly!"], ["只告诉你：隔壁的柴犬昨天对着冰箱唱歌。", "Just between us: the shiba next door sang to the fridge yesterday."]],
    [["（蹭蹭你的腿然后马上跑开）……我什么都没做！", "(rubs your leg then runs off) ...I didn't do anything!"], ["你守住了我的秘密……你是第一个。", "You kept my secret... you're the first."]],
    [["（在你腿上捂着嘴打呼噜）……", "(purring on your lap, paw over its mouth) ..."], ["今天的八卦是：有只猫很喜欢它的铲屎官。是谁呢……", "Today's gossip: some cat really likes its human. Who could it be..."]],
    [["你是我的铲屎官。这件事我可以告诉全世界。", "You're my human. That one I can tell the whole world."], ["这次我不捂嘴了：喵！", "This time I won't cover my mouth: MEOW!"]],
  ],
  sigma: [
    [["……", "..."], ["Sigma 不需要铲屎官。", "A sigma needs no human."]],
    [["你还在？有毅力。", "Still here? You've got grit."], ["凌晨五点起床。你做得到吗？", "Up at 5 AM. Can you do it?"]],
    [["可以摸头。一下。……我说一下。", "You may pet my head. Once. ...I said once."], ["……今天的鱼干，分你一条。", "...here, one of today's fish snacks."]],
    [["（经过时用尾巴扫了一下你的腿）……路过而已。", "(brushes your leg with its tail) ...just passing by."], ["你今天打得不错。我看到了。", "You fought well today. I saw."]],
    [["（假装不小心睡在你腿上）……这里阳光比较好。", "(\"accidentally\" naps on your lap) ...the sun is better here."]],
    [["Sigma 不需要铲屎官。……但 Sigma 选了你。", "A sigma needs no human. ...but this sigma chose you."], ["别告诉别人我在呼噜。", "Don't tell anyone I purred."]],
  ],
};
