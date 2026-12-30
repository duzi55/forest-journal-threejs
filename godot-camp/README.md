# 林间集 · Godot 4

> 此目录是 Three.js 仓库中的原生迁移试点与美术对照；正式游戏的最新开发在独立 [forest-journal](https://github.com/duzi55/forest-journal)。本仓库的 Three.js 场景集、素材库与工具继续维护。

用 Godot 4.7.2（Compatibility）导入本目录的 `project.godot`，按 F5 运行。项目已包含原生网格和笔刷，游玩时无需浏览器、网络或 Node。默认是营地原有的金秋，天气自动从晴天开始。

左上角可切换溪畔营地、风格化的树、溪石与草和巨木溪谷。前三个场景保持不变，均从原版生成器提取；巨木溪谷是固定路线试点。切场会重置天气、季节、视角和声音。默认仍进入溪畔营地，Three.js 网页入口不变。见[开发手册与功能清单](DEVELOPMENT.md)。

## 体验

- 观察云层聚拢、草木起风、雨带过溪、云开和岩石渐干。底部滑条可回看 90 秒的阵雨。之后水流、风、火继续运动，树下的残湿还会逐渐消退。
- 空格暂停或继续天气，R 重播，左右键跳 5 秒。1、2、3、4 分别定位晴天、阵雨、云开和放晴。M 开关风雨声，默认静音。
- 按 2 固定雨势，再用右上角滑条从秋拖到冬，看左岸白桦和右岸青松的差异。Y 播放或暂停四季，方括号键微调，点“回到秋天”恢复原色。季节与天气分别计时。
- 左键拖动旋转，滚轮缩放，Home 复位，H 隐藏或显示控件。右键拖动调整太阳方向，J 和 L 水平转光，K 恢复九点光向。

## 巨木溪谷固定路线

巨木溪谷只开放一条 72.25 米固定路线：从松荫经渡口走到巨木根部，没有横向自由移动或自由碰撞导航。

- W/S 或 ↑/↓ 沿路线行走，速度 2.25 米/秒，天气暂停与行走独立。可拖动步行滑条定位，Home 复位，拖动鼠标环顾，H 隐藏或显示控件，阵雨进度可回拖。
- 路线沿 z=0 至 -63 米每 0.1 米取值（网页版到 -54.6 米），导出时检查 631 个落脚采样点，相机由路线眼高与构图合成。
- 已接入原版地形、巨木、岩石、溪流、旅人、风、草丛和纸片图集；主积云笔触与密度、原版山体笔刷已恢复，重叠草丛按投影高度渐隐，笔触覆盖采用 4 采样。运行时引用仓库 origin/main 7a7b03f 的 3 张原生 `gallery/data/textures/brush_*.res`（tide、tufts、paper，已按 RGBA8 原图校验）；默认专用 role2 恢复原版木材属性与 `paintAtlas`，role3 接入接触与透明水面，role5 接入原版锚定叶痕与 `valley_swatches`，地形使用原版 dale 纸笔刷。次级云、云影与 LOD 仍为近似，巨木根部的地面反射光仍有差异，真机 GPU 开销未测，不作完整画面验收。3D 缩放仅作用于巨木溪谷默认缩放：小桌面窗口在 100 万像素及以下时 3D 每轴 2 倍、超过 100 万至 165 万像素时 1.5 倍，更高分辨率不变；低功耗 GPU 可在 `--` 后加 `--native-scale` 关闭该缩放，其他场景不受影响。

## 原版依据和范围

最初的营地试点基于 [mygames d8b5e9b](https://github.com/duzi55/forest-journal-threejs/tree/d8b5e9b33e03afb4e7bba052ef80cc41bb58d335)。原版 `src/scenes/camp/index.js` 调用 `trees(false)`。保留这组树的枝位、35,594 枚叶簇笔触和橙叶白桦的秋色。树冠用朝向主光的深度图取样，林下和帐篷接收方向光投影。地表、溪流、火、帆布和光点在 Godot 里渲染。两端的抗锯齿、布面笔触和光晕仍有差异。

季相来自本仓库 `src/scenes/forest/{year,crown-year,forest-floor}.js` 与 `library/growth/phenology.js`。沿用枝位排序、落叶波次、落点计算、常绿判断和四段时长。春夏桦叶由嫩绿展至成熟，秋冬按原枝位分批脱落。抽样表现飘落与积叶，松针保持常绿，地面老针用褐色。草本冬季降低并转褐。生态资料见[原仓库记录](https://github.com/duzi55/forest-journal-threejs/blob/d8b5e9b33e03afb4e7bba052ef80cc41bb58d335/docs/plant-ecology.md)及[松桦混交林研究](https://doi.org/10.1016/j.foreco.2025.122827)。桦叶橙色是营地美术选择。

`art/exposure.res` 存放地面高度、冠顶高度、覆盖和帐顶高度。另按枝位和展叶面积生成 32 帧覆盖图，运行时插值。雨丝、檐下干区、林下滴水、石面湿色与溪面涟漪读取同一组信息。时间、截留比例、干燥速度和落叶采样量均为演示参数。树龄固定，当前未模拟长期水文、植株死亡、风折或积雪。云量控制整体天光，未求每团云的地表投影。

## 开发和复核

完整仓库内的阶段目标、双端对照与回退步骤见 docs/godot-migration.md。

下列命令在本目录运行。截图需图形环境，输出到 Godot 的用户数据目录。可在秒数后用 @ 指定季相，春夏秋冬分别为 0、1、2、3。追加 `--show-bar` 显示控件。溪谷命令用 `--walk` 指定固定路线位置；固定截图条件为默认 09:00、秋季（季相 2），使用 Home 与渡口同帧（`--shots=0 --walk=0`、`--walk=0.485 --shots=43`）截图做图像对照；网页版没有同一季相控制，此处仅固定 Godot 截图条件。

```sh
godot --headless --script tools/verify.gd
godot --headless --script tests/scene_switch.gd
godot --resolution 1000x750 -- --shots=0,43,76,90,43@2.3,43@3
godot --resolution 1000x750 res://scenes/stump-valley/valley.tscn -- --shots=0 --walk=0
godot --resolution 1000x750 res://scenes/stump-valley/valley.tscn -- --walk=0.485 --shots=43
godot --script tools/bench.gd -- stump-valley 120
```

校验包括原始树冠数量、季相往返、网格复用、五个方向的受光参数、冠层覆盖、帐顶、115 秒播放、回拖和声音开关。1440 × 1080 无控件单帧记录为晴天 29 次绘制，阵雨 33 次。云端 Mesa llvmpipe 软件渲染采样间隔分别约 5.3 和 7.1 秒，包含截图流程的同步开销。未测真机 GPU 帧率。

在完整仓库根目录运行 `npm run test:godot` 校验索引、双端时间曲线和切场，并运行 `tests/valley.gd`、`valley_parity.gd`、`valley_grass.gd`、`valley_stone.gd` 检查巨木溪谷固定路线、原生还原、草丛和岩石。重新生成资源时运行 `npm run build:godot`，需要项目的 npm 依赖和 Playwright Chromium。可用 GODOT_BIN 和 CHROME_BIN 指定程序。导出器按批次角色和属性选择网格；溪谷使用 tools/export-valley.mjs 与格式版本 3 的 tools/bake_valley.gd。改动上游生成器时，仍需复查各场景的几何、受光和生态条件。
