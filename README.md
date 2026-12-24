# INHUMAN · 简直不是人类

浏览器里的 2.5D 弹幕生存游戏：武器自动攻击，你只要走位、升级、做选择，撑过 8 分钟打倒「大老板」。

## 运行

```bash
npm install
npm run dev        # 打开 http://localhost:5173
npm test           # 单元测试 + 机器人自动跑一局
npm run build      # 类型检查 + 生产构建（dist/）
```

`?seed=123` 可以固定地图和随机结果，方便复现问题。

## 模式

- 主菜单「开始游戏」：KL City District（Stage 01），按团队的俯视设计图手工布局：中央广场+喷泉、停车场（+2）、大学平台（+1）、Mall/Kopitiam（0）、河畔公园和工地（-1），A 出生点在南，B 出口在北。布局固定，树、车、箱子和地图事件每局随机。代码在 `src/game/simulation/district.ts`（网址加 `?city`）。
- 「训练场」（主菜单，或网址加 `?training`）：把武器、道具、红色能力拖进格子或画面里，马上试任何搭配；对手可选站桩、怪群、精英、院长。规则在 `src/game/simulation/loadout.ts` 和 `training.ts`，界面在 `src/ui/TrainingPanel.tsx`。
- 「视觉原型测试区」：一个十字路口 + 大学 + Kopitiam + 两棵树 + 两种敌人，用来确认画面风格（网址加 `?proto`）。

## 操作

| 按键 | 作用 |
| --- | --- |
| WASD / 方向键 | 移动 |
| Space / Shift | 冲刺（短暂无敌） |
| 1–4 | 快速选择升级 / 事件选项 |
| M | 打开 / 关闭大地图（地形、事件、点选要去的事件） |
| Esc / P | 暂停（可切换画面模式） |
| F3 | 调试信息（FPS、坐标、实体数、draw calls） |

## 玩法

- **主角数值**：STR 攻击、AGI 移速、DEX 攻速、INT 范围、VIT 体质（血量和回血）、LUK 暴击、DEF 防御。
- **武器**：20 种自动释放的武器（藤条、爸爸的腰带、老板的 PUA、妈妈的拖鞋……），最多 5 把，选了不能换。升级时可以升级已有武器或从武器池拿新武器，Lv8 觉醒会改变攻击方式。
- **道具**：最多 10 个，大部分有副作用。满了以后拿新道具必须丢一个。部分道具带来质变（燃烧、减速、击杀爆炸、反伤、吸血、暴击爆炸、冲刺冲击波）。
- **地图**：KL 科技都市。每局随机生成玻璃高楼、公寓、商场、店屋、Mamak、工地、庙和事件位置；建筑会挡住敌人的子弹，挡住视线时会变透明。
- **地形**：路面有高低起伏，草地公园略高；有 LRT 站台 / 天桥平台等高台，只能走楼梯上下（敌人也会绕去楼梯）；巴生河不能走，只能过桥。
- **任务**：限时击杀 N 个敌人、在发光建筑旁待满 N 秒、限时击败通缉精英，完成得宝箱。还有随机精英怪和每分钟的怪潮。
- **敌人**：目前用文字当占位（「敌人」「蚊子」「安娣」「催婚」……），各有不同行为：追击、冲撞、远程扇形弹、环形弹幕、死后分裂。

## 提交事件 idea

游戏有两个关卡主题，地图相同，武器/道具/敌人的玩法相同，只换名字、模型和事件：

- **猫咪梗**（主菜单「开始游戏」，默认）：事件在 [`content/events_cat.txt`](content/events_cat.txt)，名字和文字在 `src/game/content/catSkin.ts`。
- **KL 梗**（暂停开发，主菜单入口已隐藏；开发时网址加 `?city&kl` 还能打开）：事件在 [`content/events.txt`](content/events.txt)。

地图事件全部写在这两个 txt 文件里，不用改代码。文件开头有写法说明，例如：

```
=== sister_car
名称: 姐姐的车
地图文字: 姐姐的车
问题: 你为什么偷开姐姐的车？
选项: 我只是去 Mamak 买宵夜… | 回血 30, 增益 AGI 3 60
选项: 不是我！是敌人开的！ | 精英 sister
选项: 钥匙我拿走了 | 道具 sister_key, 受伤 25
```

只有 idea 还没想好效果的，加一行 `状态: 草稿` 就不会进游戏。`npm test` 会检查文件有没有写错（并指出第几行）。

## 剧情事件、亲密度、金币和等级

- **剧情事件**：在 `content/events_cat.txt` 里给事件加 `立绘: happy`（banana / handshake / sigma）和几行 `台词: 说话的 | 中文 || English`，它就会变成 visual novel 风格的对话（立绘在左下角、对话框、选项）。新效果：`亲密 happy 2`、`金币 30`、`回应 happy 选完后猫说的话 || English`。
- **猫猫小屋**（主菜单）：你和 4 只主角猫的亲密度（宠物和主人的关系）。亲密度只能在局内的剧情选择里提升（也可能下降），每个阶段有奖励：金币、限定装饰、每局开局的属性加成。
- **金币**：每局按击杀、存活时间、胜利和剧情选择获得；在角色创建里解锁装饰。
- **玩家等级**（最高 99）：1 击杀 = 1 经验（胜利 +100），每升一级送金币，Lv 5 / 10 / 20 / 35 / 50 / 75 / 99 解锁限定装饰。
- 一局最多 5 把武器，其中 4 把主角猫武器（Happy、香蕉、握手、Sigma）只能带 1 把。
- 进度存在浏览器的 localStorage（`inhuman.meta.v1`）。规则在 `src/game/meta.ts`。

## 地图事件的物件

每个事件在地图上都有自己的物件（`src/game/render/eventProps.ts`，用事件 ID 对应）。同一份描述会做成两种样子：Pixel 2.5D 是小方块，Full 3D 是圆滑模型。在 events 文件里写 `素材: 另一个事件的ID` 可以借用现成的物件；没有对应物件的新事件会显示成神秘礼物盒。

## 音乐和音效

声音跟着画面模式走：**像素 2.5D 用 8-bit 版，完整 3D 用真实乐器版**，在设置里切换画面模式时会从同一拍接着播。设置里可以分开调音乐和音效的音量。

| 曲子 | 用在哪里 |
| --- | --- |
| `menu` | 主菜单、角色创建 |
| `battle_cat` / `battle_kl` | 猫咪梗关卡 / KL 梗关卡 |
| `boss` | 最后的老板战 |
| `cozy` | 猫猫小屋、剧情对话、结算 |
| `victory` / `gameover` | 胜利 / 失败的短曲 |

- 文件在 `src/assets/audio/<bit 或 normal>/<music 或 sfx>/`。想换成自己的音效，用同名 mp3 覆盖就行。换循环音乐时，还要改 `src/assets/audio/tracks.json` 里的循环起点和长度（秒）；两个版本的长度要一样。
- 曲谱写在 `scripts/audio/score.py`，两个版本从同一份曲谱生成：`python3 scripts/audio/render_music.py`、`python3 scripts/audio/render_sfx.py`（需要的工具写在文件开头）。
- `src/audio/engine.ts` 负责播放和每个音效的音量；`src/audio/GameAudio.ts` 决定游戏里什么时候响什么。

## 架构

完整的 tech stack 和结构说明在 [`ARCHITECTURE.md`](ARCHITECTURE.md)。最初的设计规格在 [`docs/architecture.md`](docs/architecture.md)，代码按它的原则分层：

- `src/game/simulation/` 纯 TypeScript 模拟（固定 60Hz 步长、种子随机、不引用 Three.js 或 React）。
- `src/game/content/` 纯数据：武器、敌人、道具、建筑主题、事件解析。
- `src/game/render/` Three.js 渲染器，只读取世界状态。正交 3/4 斜视角镜头（WASD 按屏幕方向移动）。像素 2.5D 模式把真实 3D 场景渲染到低分辨率目标，再按整数倍最近邻放大，并加深度描边；完整 3D 模式用原生分辨率 + 抗锯齿 + 软阴影。HUD 是 DOM，保持原生分辨率。
- `render/characters.ts` 体素角色（头/身/手/脚分开，一个 InstancedMesh 画全部角色）；`render/particles.ts` 只在画面层的粒子物理（火花、碎块弹跳、扬尘、地面痕迹）；`render/pixelPipeline.ts` 低分辨率管线。
- `src/game/GameHost.ts` 管理循环、输入和渲染；React 只负责菜单和 HUD（每 100ms 更新一次）。

画面参考《不周》（Mecha Voxel）的方向：斜视角镜头 + 低分辨率像素化、实时日光阴影、像素纹理地面、随风摆动的草、体素道具，以及双子塔和 KL 塔天际线。全部是原创代码，没有使用该作品的代码或素材。

还没做的：手柄 / 触屏、正式美术（敌人仍是文字占位）。
