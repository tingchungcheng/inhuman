import type { CatId } from "../game/meta";

type L = [zh: string, en: string];

/** What each cat says on the bond screen, by affection stage (0..5). */
export const BOND_LINES: Record<CatId, L[][]> = {
  happy: [
    [["你好！你也喜欢跳舞吗？", "Hi! Do you like dancing too?"], ["Happy happy happy~ 嗯？你是谁？", "Happy happy happy~ Hm? Who are you?"]],
    [["又见面啦！今天也要开心哦！", "We meet again! Be happy today too!"], ["我教你一个舞步！左爪、右爪、转圈圈！", "Let me teach you a move! Left paw, right paw, spin!"]],
    [["你来了我就更开心了！这是什么魔法？", "I get even happier when you're here! What magic is this?"], ["我们是朋友了吧？是吧是吧？", "We're friends now right? Right? Right?"]],
    [["今天的舞是专门为你跳的！", "Today's dance is just for you!"], ["累了就靠着我吧，我毛很软的。", "Lean on me if you're tired. My fur is very soft."]],
    [["那个……你在的时候，我的心跳会变成 happy 的节奏……", "Um... when you're around my heart beats in happy rhythm..."], ["不、不是跳舞跳太久啦！", "I-it's not from dancing too long!"]],
    [["以后的每一首歌，都想和你一起跳。", "Every song from now on, I want to dance with you."], ["Happy happy happy……因为有你。", "Happy happy happy... because of you."]],
  ],
  banana: [
    [["呜……不要看我……我只是一根普通的香蕉……", "Uh... don't look at me... I'm just a normal banana..."]],
    [["你又来了……你不怕我哭吗……", "You came back... aren't you scared I'll cry..."], ["今天只哭了三次哦，进步了吧？", "I only cried three times today. That's progress right?"]],
    [["有你在，香蕉皮好像都没那么黑了。", "With you here my peel isn't so brown anymore."], ["要不要……分你一半香蕉？开玩笑的，那是我的身体。", "Want half my banana? Kidding. That's my body."]],
    [["我哭的时候你会抱我，所以我现在故意哭。呜哇~", "You hug me when I cry, so now I cry on purpose. Waaah~"], ["你是我最好的朋友……呜……好感动……", "You're my best friend... uh... I'm so moved..."]],
    [["我、我的香蕉皮在发烫……是生病了吗……还是因为你……", "M-my peel feels hot... am I sick... or is it you..."]],
    [["就算我变成香蕉面包，也要和你在一起。", "Even if I become banana bread, I want to stay with you."], ["这次是开心的眼泪哦。", "These are happy tears this time."]],
  ],
  handshake: [
    [["！！！（捂嘴）……你、你好……", "!!! (covers mouth) ...h-hello..."]],
    [["我……我其实知道很多八卦哦……但不能说……", "I... I actually know lots of gossip... but I can't tell..."], ["（偷偷看你）……没、没什么！", "(peeks at you) ...n-nothing!"]],
    [["只告诉你一个人：铲屎官昨天对着冰箱唱歌。", "Just between us: the human sang to the fridge yesterday."], ["我们握过手了，所以是朋友了……对吧？", "We shook paws so we're friends... right?"]],
    [["你守住了我的秘密……你是第一个。", "You kept my secret... you're the first."], ["今天的八卦是：有只猫很喜欢你。是谁呢……", "Today's gossip: some cat really likes you. Who could it be..."]],
    [["（捂嘴）不行……一看到你，心里的话就要漏出来了……", "(covers mouth) No... when I see you my feelings want to slip out..."]],
    [["我最大的秘密……就是喜欢你。现在你知道了。", "My biggest secret... is that I like you. Now you know."], ["这次我不捂嘴了。", "This time I won't cover my mouth."]],
  ],
  sigma: [
    [["……", "..."], ["Sigma 不需要朋友。", "A sigma needs no friends."]],
    [["你还在？有毅力。", "Still here? You've got grit."], ["凌晨五点起床。你做得到吗？", "Up at 5 AM. Can you do it?"]],
    [["你可以站在我旁边。只是可以。", "You may stand next to me. Only may."], ["……今天的鱼干，分你一条。", "...here, one of today's fish snacks."]],
    [["孤狼也需要一个……不是朋友，是战友。", "Even a lone wolf needs a... not friend. Comrade."], ["你今天打得不错。我看到了。", "You fought well today. I saw."]],
    [["我的眉毛……为什么一看到你就挑不起来了……", "My eyebrow... why can't I raise it when I see you..."]],
    [["Sigma 不需要朋友。……但 Sigma 需要你。", "A sigma needs no friends. ...but a sigma needs you."], ["别告诉别人我笑了。", "Don't tell anyone I smiled."]],
  ],
};
