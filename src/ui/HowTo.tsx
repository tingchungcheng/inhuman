import { tr } from "../i18n/lang";
import { Rich } from "./Ico";
import { useTouch } from "./touch";

/** Keys and rules on one sheet, to look up while paused. The tutorial (Tutorial.tsx) teaches them. */
export function HowTo() {
  const touch = useTouch();
  return (
    <div className="howto">
      {touch ? (
      <div className="keys">
        <div className="info"><b>{tr("左手", "Left thumb")}</b> <span>{tr("按住屏幕左边拖动，摇杆会出现在手指下", "Hold and drag anywhere on the left: the joystick appears under your thumb")}</span></div>
        <div className="info"><b>{tr("跳", "Jump")}</b> <span>{tr("跳上车、栏杆和屋顶", "Onto cars, fences and roofs")}</span></div>
        <div className="info"><b>{tr("冲刺", "Dash")}</b> <span>{tr("短暂无敌，转满一圈就能再用", "Briefly invincible; ready again when the ring is full")}</span></div>
        <div className="info"><b>{tr("大招", "Ult")}</b> <span>{tr("拿到红色能力后，亮起来就能放", "Pick up a red ultimate first, then tap this when it glows")}</span></div>
        <div className="info"><b>{tr("小地图", "Minimap")}</b> <span>{tr("点一下打开大地图", "Tap it to open the big map")}</span></div>
        <div className="info"><b>{tr("暂停键", "Pause")}</b> <span>{tr("看属性、道具和设置", "Stats, items and settings")}</span></div>
      </div>
      ) : (
      <div className="keys">
        <div className="info"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> <span>{tr("移动（按屏幕方向）", "Move (screen directions)")}</span></div>
        <div className="info"><kbd>Space</kbd> <span>{tr("跳跃，可以跳上车、栏杆和屋顶", "Jump, onto cars, fences and roofs")}</span></div>
        <div className="info"><kbd>Shift</kbd> <span>{tr("冲刺，短暂无敌，有冷却", "Dash: briefly invincible, on a cooldown")}</span></div>
        <div className="info"><kbd>1</kbd>–<kbd>4</kbd> <span>{tr("快速选择卡片", "Pick a card")}</span></div>
        <div className="info"><kbd>M</kbd> <span>{tr("打开大地图，看地形和事件", "Open the map: terrain and events")}</span></div>
        <div className="info"><kbd>Esc</kbd> <span>{tr("暂停、属性和道具", "Pause, stats and items")}</span></div>
      </div>
      )}
      <ul>
        <li>{tr("武器自动攻击。武器槽会随关卡开放，最多 5 把，选了就不能换；升级时可以强化已有武器，满级会觉醒。", "Weapons fire automatically. You unlock up to 5 slots along the way, and a weapon you pick stays for the whole run. Level-ups make them stronger, and at max level they awaken.")}</li>
        <li>{tr("道具改变玩法，最多 10 个，满了要丢一个才能拿新的。数值靠升级，可以一直加。", "Items change how you play. You can carry 10; after that, drop one to take another. Stats come from level-ups and can grow forever.")}</li>
        <li><Rich text={tr("走近地图上标着「{excl}」的东西触发事件，选择会带来奖励或麻烦。小地图会指出它们的方向。", "Walk up to anything marked {excl} to start an event. Your choice brings a reward, or trouble. The minimap shows the way.")} /></li>
        <li>{tr("车、墙和树会挡住子弹。地面的怪只能绕路，会飞的猫却能追上屋顶。踩着大纸箱一层层跳上去。", "Cars, walls and trees stop bullets. Ground mobs have to walk around, but flying cats follow you onto roofs. Hop up the giant parcels to get there.")}</li>
        <li>{tr("限时任务、精英怪和楼梯上下的高低差都会改变战斗。每一小关打倒够多敌人，Boss 就会登场，打倒它就带着武器和道具进入下一关。", "Timed missions, elites and high ground all change the fight. Beat enough enemies and the boss shows up; beat the boss and you move on to the next level with everything you have.")}</li>
      </ul>
    </div>
  );
}
