import type { CatId } from "../game/meta";
import type { L } from "./catRoom";

export interface Chapter {
  title: L;
  text: L[];
}

/** Each cat's past, one chapter per bond stage (0..5). Owner and pet, never romance. */
export const STORIES: Record<CatId, Chapter[]> = {
  happy: [
    { title: ["转圈圈的猫", "The Spinning Cat"], text: [["有人在巷口录到一只猫，站起来跟着垃圾车的音乐跳舞。", "Someone filmed a cat in the alley, up on two legs, dancing to the garbage truck's jingle."], ["第二天它又来了。第三天也是。垃圾车司机说，那是他最忠实的观众。", "It came back the next day. And the next. The driver says he's never had a better audience."]] },
    { title: ["第一次听到音乐", "The First Song"], text: [["以前我住在唱片行的纸箱里。老板每天放同一首歌。", "I used to live in a box at a record shop. The owner played the same song every day."], ["有一天歌停了，店也关了。所以我自己把它跳完。", "One day the song stopped and the shop closed. So I danced the rest of it myself."]] },
    { title: ["不跳的那天", "The Day Without Dancing"], text: [["有一天下大雨，巷子里没人，我就没跳。", "One day it poured. The alley was empty, so I didn't dance."], ["原来不跳的时候，会听见肚子叫。跳舞的时候就听不见。", "Turns out, when you stop dancing you can hear your tummy rumble."]] },
    { title: ["有人鼓掌", "Applause"], text: [["你第一次来的时候拍了手，记得吗？", "The first time you came, you clapped. Remember?"], ["以前大家都拿手机拍我。你是第一个把手机放下来的。", "Everyone else held up a phone. You were the first to put yours down."]] },
    { title: ["固定位置", "Reserved Seat"], text: [["你的腿是最好的舞台。很软，还会发热。", "Your lap is the best stage. Soft, and it comes with heating."], ["就是不能转太快，上次转下去了。", "Just can't spin too fast on it. I fell off last time."]] },
    { title: ["回家的歌", "The Coming-Home Song"], text: [["现在我有新的歌了。是你开门的声音。", "I've got a new song now. It's the sound of you opening the door."], ["钥匙转一下，我转三圈。每天都是第一场。", "Your key turns once, I spin three times. Opening night, every night."]] },
  ],
  banana: [
    { title: ["水果区的哭声", "Crying in the Fruit Aisle"], text: [["超市的水果区半夜有哭声，店员以为闹鬼。", "Something was crying in the fruit aisle at night. The staff thought it was a ghost."], ["后来发现，是最下面那根香蕉有耳朵。", "Then they noticed that the bottom banana had ears."]] },
    { title: ["为什么是香蕉", "Why a Banana"], text: [["我小时候很怕人，就躲进香蕉堆里。没有人会怀疑香蕉。", "I was scared of people, so I hid in the bananas. Nobody suspects a banana."], ["躲太久，就习惯了。皮很暖。", "I hid so long I got used to it. The peel is warm."]] },
    { title: ["打折标签", "The Discount Sticker"], text: [["有一天他们在我头上贴了「今日特价」。", "One day they stuck a “Reduced” label on my head."], ["呜……我才半价……你却没有问价钱，就把我抱走了。", "*sniff* ...Half price... But you never even asked. You just carried me home."]] },
    { title: ["眼泪的用处", "What Tears Are For"], text: [["以前哭是因为没人听到。", "I used to cry because nobody could hear me."], ["现在哭，你三秒就会过来。我算过。", "Now when I cry, you're here in three seconds. I timed it."]] },
    { title: ["脱下来的那晚", "The Night It Came Off"], text: [["昨天晚上太热，我把香蕉皮脱下来睡了。", "Last night was so hot that I slept without my peel."], ["第一次在有人的地方脱下来……你什么都没说，只开了风扇。", "First time I've taken it off near anyone... You didn't say a word. You just turned on the fan."]] },
    { title: ["不是特价", "Not on Sale"], text: [["那张打折标签我还留着，贴在窝的里面。", "I kept that discount label. It's stuck inside my bed."], ["我在上面写了：「已售出，不退换。」", "I wrote on it: “Sold. No returns.”"]] },
  ],
  handshake: [
    { title: ["门口的黑猫", "The Black Cat at the Door"], text: [["公司楼下有一只黑猫，每天早上站着跟上班的人握手。", "A black cat stands outside the office and shakes hands with everyone going in."], ["有人说握过手那天不会被骂。现在大家排队握。", "They say you won't get yelled at on a day you shook its paw. Now there's a queue."]] },
    { title: ["第一份合同", "The First Contract"], text: [["我的第一份合同是跟便利店签的：我不进门，他们每天给一条鱼。", "My first contract was with the corner shop: I stay outside, they pay one fish a day."], ["我进门了。但是握了手，所以鱼照给。嘿嘿嘿。", "I went inside. But we'd shaken on it, so the fish kept coming. Hehehe."]] },
    { title: ["为什么要握手", "Why the Handshake"], text: [["黑猫从面前走过，有些人会躲开。", "When a black cat walks by, some people step away."], ["所以我不走过去。我站着，伸出爪子，让他们先笑。", "So I don't walk by. I stand still, hold out a paw, and let them smile first."]] },
    { title: ["没松开的手", "The Hand That Stayed"], text: [["一般人握三秒。最长的记录是十一秒。", "Most people shake for three seconds. The record was eleven."], ["你那天握到手机响了都没放。我没有告诉你，你破纪录了。", "You didn't let go even when your phone rang. I never told you, but you broke the record."]] },
    { title: ["公司倒闭了", "Out of Business"], text: [["那栋楼搬空了。最后一天，没有人来握手。", "The office moved out. On the last day, nobody came to shake."], ["我还是站到晚上。规矩嘛。然后你来了，说回家吃饭。", "I stood there until dark anyway. Rules are rules. Then you came and said, dinner's ready."]] },
    { title: ["终身合同", "Contract for Life"], text: [["我写了一份新合同。只有一条：甲方每天要回家。", "I've drawn up a new contract. One clause: Party A comes home every day."], ["乙方已经盖章了。这次没有小字，真的。", "Party B has already stamped it. No small print this time. Honest."]] },
  ],
  sigma: [
    { title: ["五点的影子", "The 5 AM Shadow"], text: [["凌晨五点的公园，有一只猫独自跑步。没有人知道它的名字。", "At 5 AM a lone cat runs laps in the park. Nobody knows its name."], ["其实牌子上写着「咪咪」。它把牌子转过去了。", "Its collar says “Mimi”. It turned the tag around."]] },
    { title: ["皮夹克", "The Leather Jacket"], text: [["这件夹克是在旧衣回收箱里捡的。刚好合身。命运。", "I found this jacket in a donation bin. It fit. Fate."], ["……是童装。别说出去。", "...It's from the kids' section. Tell no one."]] },
    { title: ["一只猫的饭桌", "Table for One"], text: [["以前有一家人喂我。后来他们搬走了，碗还在。", "A family used to feed me. They moved away. The bowl stayed."], ["从那天起，我决定不需要别人。听起来比较帅。", "That's when I decided I need no one. It sounded cooler that way."]] },
    { title: ["多出来的脚步声", "Extra Footsteps"], text: [["今天五点我去跑步，后面有脚步声。是你。穿着拖鞋。", "I went running at five. There were footsteps behind me. You. In slippers."], ["你跑得很慢。……我也刚好想跑慢一点。", "You're slow. ...I happened to feel like going slow."]] },
    { title: ["碗的位置", "Where the Bowl Goes"], text: [["我把旧碗带来了。放在你的碗旁边。只是因为那里地比较平。", "I brought my old bowl here. It's next to yours. The floor's flatter there, that's all."], ["……不要搬走。", "...Don't move away."]] },
    { title: ["牌子转回来", "The Tag Turned Back"], text: [["牌子我转回来了。", "I turned my tag back around."], ["只有你可以叫那个名字。一天一次。……两次。", "Only you may use that name. Once a day. ...Twice."]] },
  ],
};
