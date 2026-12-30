# 林间集 · Godot 交接

> 2026-12-30 交接说明：以下为原 Three.js 仓库中的 Godot 迁移试点历史记录，分支 `draft/godot-migration` 已纳入整合，迁移代码早已进入原主线。正式 Godot 游戏已迁入独立 [forest-journal](https://github.com/duzi55/forest-journal)，继续开发请以其当前 main 和项目文档为准。Three.js 仓库继续独立维护。下方命令仅用于复现本仓库的历史试点；执行模型按当前授权选择，禁止自动启用付费渠道。

## 历史开场指令

复制到新 Codex 会话。

```text
$astra-ds
执行模型按用户当次明确授权选择；优先可用的免费渠道。
先读仓库 .agents/skills/astra-ds/SKILL.md、AGENTS.md 和 docs/godot-handoff.md。
继续本地还原，先本地对照，再做第一批地形与草。
先同步检查并保留本地改动，运行 npm run sync:status，查看 git show origin/main:AGENTS.md 的内容。
Astra 规划分工验收，DS 负责代码、Shader、建模脚本、测试和修复。
使用隔离工作区，仅无依赖的不同文件可并行，复用已有证据。
每个错误最多两轮修复，未通过就停止并交回，不扩大批次。
只在用户本机对照渲染，禁止云渲染和自动推送。
新机器确认模型与授权；仅在明确批准 Go 时检查 Use balance 关闭，不暴露凭据，不自动切换付费模型。
```

## 首批任务

1. 运行 `npm run sync:status`，查看 `git show origin/main:AGENTS.md`，同步并保留本地改动，不要签出旧提交。
2. 在用户本机先做本地对照，再做第一批地形与草。用 Godot 4.7.2 Compatibility 打开 `godot-camp/project.godot`，按 F5 进 camp，打开 `res://scenes/stump-valley/valley.tscn` 后按 F6。Blender 4.3.2 仅作可选对照，不按逐像素复刻。原生资源已齐，打开即跑，无需 npm 或先全量烘焙。
3. 先裸地多角度，再覆草往返。按四场景余项和六行对照表核查，记录截图条件、路径、命令和差异，区分待复查与已知偏差。
4. 用下方复现命令留证，旧证据需复测，不写未测性能结论。

## 基线与范围

`draft/godot-migration` 代码基线 `911a2d4` 是文档前的祖先，当时溪谷迁移 `6888ea9` 尚未进 `main`，独立展馆已在 `main` `7a7b03f`；之后主线已整合迁移代码。

展馆含 96 件模型和 6 件音频，是展馆资源数，不等于实际接入。四个场景可运行，forest、giants、golden-field、shrine 仅登记 ID。

| 场景 | 已实现 | 余项 |
| --- | --- | --- |
| camp | 原版树形、白底、笔刷、灯串、营火、溪流、阵雨、季相 | 近景布面、光晕、动态云影 |
| trees | 原版双树生成器独立树干与叶簇、手动光向、风摆、落叶 | 与素材页的单株分级、树龄、裸枝逐层对齐 |
| meadow | 原版独立河岸、散石、地被、溪流、笔触边缘、开放地面降雨 | 眼高岩脚、岸水交界、花草物候 |
| stump-valley | 72.25 m 固定路线、眼高相机、阵雨回拖，原版地形、巨木、岩石、溪流、旅人、风、草丛、纸片图集，三张树冠笔刷图集合并，role2/3/5，LOD | 近景画面、林下分区降雨、真机性能，无横向自由移动与自由碰撞 |

## 巨木溪谷对照

![左侧 Three.js，右侧 Godot 的晴天主机位历史对照](godot/valley-home.png)

左为 Three.js，右为 Godot。对照图里，Godot 右岸的亮草带更亮、更密，左上松冠偏暗，叶簇连成整块，巨木根脚反光也有差异。早期反馈的地表橡皮泥感、泼漆感、石头黑斑与亮斑、边缘锯齿需要在本机逐项复查。

逐项对照 Three.js 原版，同机位、同时间、同风、同缩放。不重写生成器，原画只引导画面，营地色板作参考。已用角色和笔刷见 [DEVELOPMENT.md](../godot-camp/DEVELOPMENT.md)，含 `7a7b03f` 的 tide、tufts、paper，role2 原木材 `paintAtlas`，role3 接触与透明水面，role5 锚定叶痕与 `valley_swatches`，地形用原版 dale 纸笔刷。

源文件在 `src/scenes/stump-valley/`，环境文件在 `src/environment/`，Godot 落点在 `godot-camp/`。

| 来源 | 落点 | 已接 | 差异 | 操作验收 |
| --- | --- | --- | --- | --- |
| 地形和岩石 `terrain.js`、`land.js`、`environment/dale.js` | `scenes/stump-valley/valley.gd`、`shaders/valley.gdshader`、`shaders/valley_slate.gdshaderinc` | 原版地形、岩石、山体笔刷、坡面与地质，岸线与裸土沿用原版，dale 纸笔刷 | 石头黑斑与亮斑、岸线接触待复查 | 裸地多角度，查过圆、泼漆感、石头亮斑 |
| 草与 LOD `meadow.js`、`environment/wind-swath.js` | `valley.gd`、`shaders/valley.gdshader` | 草丛与纸片图集，重叠草丛按投影高度渐隐，4 采样覆盖，meadowStands 草带，12 米草格与 32 米地面块 LOD | 独立草本层待核对，LOD 近似，右岸亮草带更强更密 | 先裸地再覆草往返，查右岸草团与 LOD、过圆、泼漆感、草边锯齿，禁用噪声遮盖 |
| 巨木 `grove.js` | `valley.gd`、`shaders/valley_riven.gdshader`（Blender 预览另用 `shaders/stump_wood.gdshader`） | 原版巨木，原木材 `paintAtlas` 已接 | 根部反光待校，木纹根部有历史差异 | 同机位查木纹与根部反光，Blender 仅可选对照 |
| 松冠 `grove.js` | `valley.gd`、`shaders/valley_leaves.gdshader` | 三张树冠笔刷图集合并，role5 锚定叶痕 | 左上松冠更暗更整，边缘待复查 | 同机位查松冠边缘与层次 |
| 天空 `horizon.js`、`high-clouds.js`、`sunbreaks.js` | `valley.gd`、`shaders/valley_sky.gdshader`、`shaders/valley_front.gdshader` | 主云笔触与密度、原版山体笔刷、日照 | 次级云与云影为近似 | 同机位同时间查次云、云影与光向 |
| 溪水和天气 `shower.js`、`environment/valley-brook.js` | `valley.gd`、`shaders/valley_brook.gdshader`、`shaders/valley_weather.gdshaderinc`、`shaders/valley.gdshader` | 风、溪流、接触与透明水面、阵雨回拖，雨场 280×280 格距 0.4 米覆盖 112×112 米 | 林下分区降雨待验，雨天待复查 | 同机位同时间同风同缩放，查透明溪水接触、天气回拖与雨天 |

## 本机复现

均在用户本机运行，禁止云渲染与自动推送。以下命令从仓库根执行，命令分行。

Three.js 首次先安装依赖，再构建与预览。

```sh
npm ci
npm run build
npm run preview
```

打开 `http://127.0.0.1:4173/scenes/stump-valley.html`。网页无同一季相控制。

Godot 固定 09:00、秋季 2，截图路径见终端 `user://`。1000x750 输出默认 3D 每轴 2 倍，`--native-scale` 另测。

```sh
godot --path godot-camp --resolution 1000x750 res://scenes/stump-valley/valley.tscn -- --shots=0 --walk=0
godot --path godot-camp --resolution 1000x750 res://scenes/stump-valley/valley.tscn -- --walk=0.485 --shots=43
```

网页路线止于 -54.6 米，原生到 -63 米，渡口不要直接套网页进度。测试与重烘焙不同，只改天气或渲染可跳过重新导出，重烘焙需要完整仓库依赖与 Chromium。`npm run build:godot` 会重写原生资源。

```sh
npm run test:godot
godot --path godot-camp --script tools/bench.gd -- stump-valley 120
```

`tests/meadow_views.gd` 实际加载 `blender_preview.tscn`，不可当默认版证据。`tools/bench.gd` 只提供测量入口。截图条件与更多命令见 [DEVELOPMENT.md](../godot-camp/DEVELOPMENT.md)，Blender 见 [BLENDER.md](../godot-camp/BLENDER.md)，背景见 [valley-study.md](valley-study.md)、[valley-terrain.md](valley-terrain.md)、[valley-rocks.md](valley-rocks.md)、[riven-stump.md](riven-stump.md)。

## 旧证据

旧证据仅供起点。`npm run test:godot` 在最终雨天光照修订前通过，含 152 tiles、21 切换、草石与 role2/3/5。晴天 Home 1000x750 的 RGB MAE 从 0.04346 降到 0.03220，不能当还原率。最后雨天光照只做代码核对和打包，未重拍，未跑最终全套，真机性能未知。历史图见上，当前截图需本机复拍留证。
