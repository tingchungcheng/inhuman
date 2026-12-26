# INHUMAN 技术架构

这份文档写的是游戏**现在实际用到**的技术，对应 2026-12-24 的 `latest-2026-12` 分支。
[`docs/architecture.md`](docs/architecture.md) 是最初的设计规格，有些地方后来改了，差别列在[最后一节](#和最初规格的差别)。

## 一句话总结

这是一个纯前端的浏览器游戏：用 **TypeScript** 写，**Three.js** 画 3D 画面，**React** 做菜单和界面，**Vite** 打包。没有用 Unity 之类的游戏引擎。进度存在玩家自己的浏览器里；只有[在线排行榜](#在线排行榜)用到一个小后端（Vercel Function）和数据库（Supabase）。

## Tech stack

### 游戏里运行的

| 部分 | 用什么 | 版本 | 负责什么 |
| --- | --- | --- | --- |
| 语言 | TypeScript（strict 模式） | 7.1 | 全部游戏代码 |
| 3D 画面 | Three.js（WebGL） | 0.188 | 城市、角色、子弹、光影、粒子 |
| 界面 | React + React DOM | 19.3 | 主菜单、HUD、升级卡片、剧情对话、大地图 |
| 样式 | 手写 CSS | 无 | 猫贴纸风格的按键和窗口，没有用 Tailwind 或 UI 组件库 |
| 声音 | 浏览器自带的 Web Audio API | 无 | 音乐循环、音效、两套声音之间切换 |
| 存档 | 浏览器自带的 localStorage | 无 | 设置、角色、金币、等级、亲密度 |

运行时只依赖 3 个 npm 包：`three`、`react`、`react-dom`。物理、碰撞、敌人 AI、粒子、多语言和状态管理都是自己写的。

### 开发时用的

| 工具 | 版本 | 用途 |
| --- | --- | --- |
| Vite | 8.4 | 本地开发服务器和打包 |
| Vitest | 5.1 | 自动测试 |
| npm | 无 | 安装依赖、运行命令 |

### 制作素材用的

这些只在做素材时运行，玩家不会下载到。

| 工具 | 用途 |
| --- | --- |
| Python + Pillow | 把 GIF 切成游戏用的连续帧图片，画像素小图 |
| rembg（AI 抠图） | 去掉猫 GIF 的背景 |
| NumPy、SciPy、mido、FluidSynth、ffmpeg | 从同一份曲谱生成 8-bit 版和真实乐器版的声音 |
| Figma AI | 剧情里 4 只主角猫的立绘 |
| Tenor | 猫 GIF 和贴纸的来源，清单在 [`CREDITS.md`](CREDITS.md) |

## 整体结构

最重要的原则是**游戏规则和画面分开**。规则部分完全不知道 Three.js 和 React 的存在，所以两种画面模式玩起来是同一个游戏，测试也不需要打开浏览器。

```mermaid
flowchart TD
    TXT["content/*.txt<br/>事件文字"] --> CONTENT["game/content<br/>武器、道具、敌人、事件数据"]
    CONTENT --> SIM["game/simulation<br/>游戏规则，每秒 60 步"]
    INPUT["game/input<br/>键盘"] --> HOST["GameHost<br/>主循环"]
    HOST -->|推进一步| SIM
    SIM -->|World 世界状态| RENDER["game/render<br/>Three.js 画面"]
    SIM -->|World 世界状态| AUDIO["audio<br/>音乐和音效"]
    HOST -->|每 0.1 秒一份快照| UI["ui<br/>React 界面"]
    UI -->|选升级、暂停、改设置| HOST
    META["game/meta.ts<br/>局外进度"] <--> HOST
```

每一帧的流程：

1. `GameHost` 读取键盘。
2. 按固定的 1/60 秒推进游戏规则。画面卡的时候会补跑几步，所以游戏速度不受帧率影响。
3. Three.js 读取 `World`，在前后两步之间补间，画出这一帧。
4. 声音部分对比前后两帧的变化，决定响什么。
5. React 每 0.1 秒更新一次界面，不参与每帧的计算。

## 文件夹

| 位置 | 内容 | 想改什么时看这里 |
| --- | --- | --- |
| `content/` | 事件 txt | 加事件、改对白，不用写代码 |
| `src/game/content/` | 武器、道具、敌人、稀有度的数据 | 调伤害、冷却、名字 |
| `src/game/content/stages.ts` | 5 大关 × 3 小关：敌人、Boss 和血量、登场击杀数、建筑名单、事件数量 | 调关卡 |
| `src/game/simulation/` | 移动、碰撞、敌人 AI、升级、Boss、红色能力 | 改玩法规则 |
| `src/game/render/` | 镜头、城市、角色模型、特效 | 改画面 |
| `src/game/map/` | 小地图和大地图的地形、地名；`way.ts` 决定画面上的箭头指向哪里（箭头在 `ui/WayArrow.tsx`） | 改地图显示、改箭头指路 |
| `src/game/GameHost.ts` | 主循环，连接规则、画面、声音和界面 | 改流程 |
| `src/game/score.ts` | 评分怎么算、哪些成绩算合理（游戏和服务器共用） | 改评分 |
| `api/scores.ts`、`supabase/leaderboard.sql`、`src/game/leaderboard.ts`、`src/ui/Leaderboard.tsx` | 排行榜的服务器、数据库、发送成绩、界面 | 改排行榜 |
| `src/game/meta.ts` | 金币、等级、亲密度、解锁 | 改局外成长 |
| `src/game/content/talents.ts`、`src/game/simulation/talents.ts`、`src/ui/TalentScreen.tsx` | 天赋树的数据和价格、局内效果、画面 | 改天赋、加天赋 |
| `src/ui/catRoom.ts`、`src/ui/catFaces.ts`、`src/ui/catStories.ts`、`src/ui/BondScreen.tsx`、`src/ui/CatFigure.tsx`、`src/ui/GiftComic.tsx` | 猫猫小屋：每只猫的反应和台词、故事、画面、会动的猫、送礼漫画 | 改猫的性格、表情，加玩具、加礼物 |
| `src/ui/`、`src/app/` | React 画面和 CSS | 改菜单、HUD |
| `scripts/icons.py`、`src/game/render/icons.ts`、`src/ui/Ico.tsx` | 游戏自己的小图标（一套，像素和 3D 共用；数值是彩色按键，其他是贴纸；每个有 1x、2x、3x 透明 PNG），代替 emoji | 加图标：在 `icons()` 加一项，跑 `python3 scripts/icons.py`，用 `<Ico n="名字" />`，或在文字里写 `{名字}` |
| `src/ui/avatarPhoto.ts` | 角色和装扮的图片，直接拍 3D 模型 | 新装扮不用画图 |
| `src/ui/wipe.ts`、`src/ui/iconArt.ts` | 图标转场和加载画面用的图标 | 加新画面（用 `wipeTo()` 切换）、改图标（和 `docs/icon.svg` 一起改） |
| `src/audio/` | 声音播放 | 改音量、触发时机 |
| `src/i18n/` | 中文和英文 | 改翻译 |
| `src/assets/` | GIF、图片、mp3 | 换素材 |
| `scripts/` | Python 素材工具 | 重新生成素材 |
| `tests/` | 自动测试 | 检查有没有改坏 |

## 各部分怎么做的

### 在线排行榜

游戏 → `/api/scores`（Vercel Function）→ Supabase。浏览器碰不到数据库。

- 四个榜：击杀、关卡、最快通关、评分。每个玩家在每个榜只留最好的一次。
- 最快通关分成每一关、每个大关和全部通关。每关从进关算到 Boss 倒下；大关和全部通关是同一局里各关的时间加起来。新的大关做好后会自己出现。
- 每过一关和每局结束都会送一次成绩。服务器自己重算评分，挡掉不可能的成绩。分数在玩家的浏览器里产生，所以没办法完全防作弊。
- 连不上时游戏照常玩，成绩先存在浏览器，下次再送。本地开发（`npm run dev`）会转到正式网站的 `/api/scores`，所以本地打的成绩也会上正式的榜。
- 设置：在 Supabase 的 SQL Editor 跑 `supabase/leaderboard.sql`，然后在 Vercel 的环境变量填 `SUPABASE_URL` 和 `SUPABASE_SECRET_KEY`，再重新部署。Key 不能放进 repo。
- `vercel.json` 让 Function 在都柏林跑，因为数据库在 eu-west-1。

### 画面

两种模式共用同一个 3D 场景，差别在镜头和最后的输出：

| | Pixel 2.5D | Full 3D |
| --- | --- | --- |
| 镜头 | 正交镜头，没有近大远小 | 透视镜头，有近大远小 |
| 输出 | 先画到低分辨率，再整数倍放大，加深色描边 | 屏幕原生分辨率，加抗锯齿和软阴影 |
| 配套声音 | 8-bit 版 | 真实乐器版 |

- 城市、角色和事件物件都是**用代码搭出来的方块模型**，没有 Blender 之类的模型文件。
- 画质（低、中、高）在 `src/game/render/quality.ts`：阴影大小、3D 分辨率、抗锯齿、草的数量、光束。只影响画面，不影响规则。帧数上限也在这里（`FramePacer`）；暂停、选升级和大地图时最多 30 fps，主菜单最多 60。
- 镜头和转身这类缓动要用 `ease(比例, dt)`，不要每帧乘固定数字，否则帧数不同时手感会不一样。
- 地图切成 16 格一块（`src/game/render/tiles.ts`），镜头外的不画。
- 浏览器没用显卡时，`src/ui/GpuNotice.tsx` 会提醒玩家怎么打开；检测在 `src/ui/gpu.ts`。
- 角色的所有方块合成一批交给显卡（InstancedMesh），所以画面上有很多敌人时也不会一个一个地画。
- 猫 GIF 会先转成连续帧图片，再当作 2D 贴图放进 3D 场景。

### 游戏规则

- **随机**：每局有一个种子（seed）。同一个种子加同样的操作会得到同样的结果，方便重现 bug。网址加 `?seed=123` 可以指定。
- **碰撞**：没有用物理引擎。地面是一张记录高度和地面类型的格子地图；车、围栏、箱子、树和建筑是有高度的方块（`solids.ts`、`props.ts`），能挡人、挡子弹，也能站上去。
- **跳跃**：玩家有自己的重力和落地判断（`player.ts`）。空格跳，Shift 冲刺。
- **地面敌人找路**：从玩家的位置向外算出每一格的步行距离（`flow.ts`），所有地面敌人共用，会绕开车和建筑、走楼梯。只有带 `hover` 的敌人会飞。
- **找附近的敌人**：把地图切成小格，只检查附近的格子，不用每次对比所有敌人。
- **事件**：`content/*.txt` 由自己写的解析器读取，写错时测试会指出是第几行。

### 大关和小关

- 关卡表是 `stages.ts`。整个战役是一局：从 1-1 开始，武器、道具、等级和数值一路带到最后一关（`campaign.ts` 的 `packUp` / `unpack`）。
- 每关打够 `bossKills` 只怪 Boss 就登场，最迟 5 分钟（`LEVEL_MAX_SECONDS`）。Boss 倒下后开传送门（`director.ts`），玩家想走的时候自己走进去，不会被吸进去。到 5 分钟就开始狂潮（`FEVER`），Boss 倒没倒都一样，走进传送门才结束；打倒 Boss 后有 20 秒喘息（`FEVER.rest`）。怪更多、更硬、更痛，每 30 秒再加强，新来的怪不给经验，击杀也不算进结算（`unpaidKills`）。镜头用 Boss 登场那一套（`bossShot.fever`），Boss 已经倒了就拍传送门（`id: null`）。网址加 `?stage=1-2&fever` 可以直接看。
- 难度和 Boss 血量看的是这一关在整局里排第几（`orderOf`），所以加进第 3、5 大关时后面的关会自动往后排。背包格数和武器等级上限每个大关增加（`limits.ts`）。
- 每次进传送门就存档并发放奖励（`runSave.ts`、`GameHost.bankRun`）。死亡、通关或重新开始都会清掉存档：死了整局就结束，直接进结算。把 `phase` 设成 `victory` 就算整局结束。
- 道具和数值分开：道具（`items.ts`，效果状态在 `simulation/gear.ts`）只改变玩法、格数有限；数值（`progression.ts` 的 `STAT_PICKS`，公式在 `stats.ts`）靠升级、没有上限。类型 `GearKey` 不让道具加数值。
- 地图由 `stageMaps.ts` 生成：地形固定，从 10 个特色建筑里抽 6 到 8 个放到空地上，事件总数固定、内容随机。
- 新建筑和小物件是一份方块清单（`blueprints.ts`、`propSketches.ts`），画面和碰撞都从同一份清单来，不会对不上。
- 每个大关的地面、天空、水和灯光颜色在 `biomes.ts`。
- 图鉴的敌人、建筑图片是用游戏里的模型现场拍的，不用另外画。各大关的截图在 `src/assets/stages/`。
- 大关专属事件在 `content/events_cat.txt` 里写 `关卡: 1`。
- 一局从少到多：武器槽（`WEAPON_SLOTS`）、宝箱里有道具的比例（`ITEM_SHARE`，其余是补给 `SUPPLY`：回血或限时增益）、点心掉落（`SNACKS`）在 `content/stages.ts`，稀有度比例 `RARITY_BY_LEVEL` 在 `content/rarity.ts`，都按这一关在整局里排第几来看。回血的东西（`HEALING`）只有紫色和金色，而且同一稀有度里只有别的东西 40% 的机会（`HEALING_WEIGHT`），所以后期也不会变多。
- 怪物血量跟着玩家等级走一部分（`EXPECTED`，`entities.ts` 的 `levelScale`），出场时定下来，伤害不变。改了经验或击杀数，要重新量 `EXPECTED.level`。
- 红色能力只由每个大关最后一个 Boss 掉落，换或留由玩家选；威力和冷却跟着大关走（`RED_GROWTH`、`limits.ts`）。
- 教学关：步骤和文字在 `simulation/tutorial.ts`（`TUTORIAL_STEPS`，`card` 会停下来等玩家，`do` 等玩家做到），固定地点和事件在 `content/tutorial.ts`，聚光灯、任务条和箭头在 `ui/Tutorial.tsx`。教学 Boss `b_tutor` 只在这里出现（`bosses/tutor.ts`），半血时掉落红色大招「超级猫咪降临」，教玩家按 Q；它的血量下限在 `tutorialFloor`。改了操作或界面的 class 名，要顺手看教学关还指得对不对（步骤里的 `spot`）。
- 每个 Boss 的打法在 `simulation/bosses/`：`city.ts`、`forest.ts`、`office.ts` 是招式表，`kit.ts` 是共用工具，`GATES` 是血量到多少触发专属玩法。地上的预警和攻击是 `hazards.ts`，画法在 `render/bossFx.ts`（用 `look` 对应）。打印机的复印件在 `copies.ts`：轮流用玩家手上的武器。
- 专属玩法（QTE、IQ 题、收买、拥抱、院长的束缚（`player.bonds`）、变身、扫描）时 `world.phase` 是 `"scene"`：规则在 `bossScenes.ts`，镜头在 `game/sceneShot.ts`，文字和按键在 `ui/BossScene.tsx`。台词改 `content/bossLines.ts`，主管的题库改 `content/iq_manager.txt`。 超级猫咪降临有自己的电影片段：时间轴在 `game/descent.ts`，镜头和模型在 `render/catGod.ts`，字幕在 `ui/GodFilm.tsx`。
- 被大老板收买：`world.soldOut` 为真，算结束但不算赢，`applyRun` 会让一只猫的好感下降；领过的好感奖励不能再领。
- 办公室的墙是 `terrain.walls`：任何高度都挡人和子弹，会飞的除外。Boss 和小怪一样会找路（`tests/bossWay.test.ts`）。
- 背景里会动、但不是敌人的东西（鳄鱼、小船、鸟、扫地机器人上的猫）在 `render/ambience.ts`，其中河里的鳄鱼和船能把人弹起来，位置由游戏时间算出（`simulation/floats.ts`），天空和太阳在 `render/skyBackdrop.ts`。西马都市的太阳会在 4 分钟里慢慢落下（`biomes.ts` 的 `evening`）。
- **小游戏**：事件写 `小游戏: 闸门 / 拉茶 / 路锥`，加上 `过关:` 和 `失败:`。规则在 `minigames.ts`（没有画面，可以用机器人测试），画面在 `ui/MiniGame.tsx` 和 `ui/miniGameArt.ts`。
- 网址加 `?stage=2-1` 可以直接打开某一关，会配一套随机装备，不影响存档。

### 声音

每首音乐和每个音效都有两个版本，存成 mp3。两个版本的速度和长度一样，所以切换画面模式时音乐会从同一拍接着播。

### 存档

全部存在 localStorage，没有账号，也没有云存档。所以**换设备或清除浏览器数据，进度就不会跟着走**。

| 键 | 内容 |
| --- | --- |
| `inhuman.meta.v1` | 金币、天赋、等级、亲密度、解锁、打过的小关 |
| `inhuman.profiles.v1` | 创建的角色 |
| `inhuman.training.v1` | 训练场的搭配 |
| `inhuman.settings.v1` | 语言、画面（模式、画质、帧数）、音量 |

## 常用命令

```bash
npm install        # 第一次运行前
npm run dev        # 本地开发，http://localhost:5173
npm test           # 全部自动测试
npm run build      # 类型检查 + 打包到 dist/
```

`dist/` 是一组静态文件，放到任何静态网站空间都能运行，不需要服务器程序。

## 目前的限制

- 支持键盘和触屏，还没有手柄。触屏：`src/ui/touch.ts` 判断是否在用手指，`src/ui/TouchControls.tsx` 是摇杆和按钮，`src/game/input/stick.ts` 是摇杆算法，手机排版全部在 `src/ui/mobile.css`。
- 测试覆盖规则、数据和部分画面数据，没有自动检查实际画面的浏览器测试。
- 没有设置 CI，推送代码后不会自动跑测试，要自己运行 `npm test`。
- 代码打包成一个约 1.4 MB 的 JS 文件（压缩后约 460 KB），没有分段加载。整个 `dist/` 约 13 MB，大部分是声音和 GIF。

## 和最初规格的差别

| 最初规格 | 现在 |
| --- | --- |
| Zustand 管理界面状态（可选） | 没有用，React 自带的 state 加 `GameHost` 快照 |
| Howler.js 或 Web Audio | 选了 Web Audio |
| Vitest + Playwright | 项目里只有 Vitest |
| 部署到 Vercel 或 Cloudflare Pages | 还没有公开网址，试玩版放在 claude.ai 的私人页面 |
| KL 梗为主题 | 猫咪梗为主，KL 关卡暂停开发，代码还在 |
| 手动瞄准的弹幕射击 | 武器自动攻击，玩家负责走位和搭配 |
