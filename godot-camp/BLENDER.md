# Blender 树桩预览

适用 Godot 4.7.2 与 Blender 4.3.2。

## 预览

在 Godot 4.7.2 打开 `scenes/stump-valley/blender_preview.tscn` 后按 F6。
该场景继承原始镜头与世界环境，默认 valley 不受影响。

## 从仓库根目录运行

```sh
node godot-camp/tools/stump-guides.mjs
node godot-camp/tools/stump-shader.mjs
blender -b --factory-startup --python-exit-code 1 --python godot-camp/tools/blender_stump.py
godot --headless --path godot-camp --script tools/import_stump.gd
godot --headless --path godot-camp --script tests/blender_preview.gd
godot --path godot-camp --resolution 1000x750 res://scenes/stump-valley/blender_preview.tscn -- --shots=0
```

若不用 `stump_wood.gdshader`、想对照原始木头外观，在 `--` 之后追加 `--original-wood`：

```sh
godot --path godot-camp --resolution 1000x750 res://scenes/stump-valley/blender_preview.tscn -- --shots=0 --original-wood
```

`--original-wood` 生效或 `res://shaders/stump_wood.gdshader` 不存在时，`valley.gd` 会把新增表面材质退回原始 `field_material`。

修改原始木头需完整 Web 仓库：先执行 `npm ci`、准备 Chromium，再运行 `npm run build:godot`。

## 数据与资源

`.godot/giant.blend` 与 `giant.glb` 为本地网格，含 UV 与顶点色，风格化着色仅在 Godot 中运行。
`art/valley_blender.res` 含两个表面：保留的原木与新增表面。
源路线、降雨场与草地沿用原始地面和树桩，不重新计算；网格可能含重叠壳体。

### 着色器片段来源与移植

`tools/stump-shader.mjs` 不直接 import Three.js，而是按固定行号从 Web 仓库 `src/materials/` 拷贝 GLSL，生成 `shaders/stump_paint.gdshaderinc`：取自 `grain.js`（`fleck`、`dab`）、`bark-strokes.js`（`variation`）与 `riven-wood.js`（`weatherCheck`、`strokeRelief`、`band`、`splitBark`，以及主片段中配色、浮雕、地衣、法线段）。脚本拼出 `riven_paint(world, local, basis, tangent, age, fibre, range, out albedo_out, out normal_out, out facing_out, out sky_out)`，将 `texture2D` 换为 `texture`、去掉 `isOrthographic` 分支、`beam` 改名 `sun`，并拒绝 `#` 预处理指令。选中片段须含函数定义，行数不足或缺失函数会报 `short read` / `source drift`。源文件改动导致行号偏移时，须先更新脚本选区再重跑 `node godot-camp/tools/stump-shader.mjs`；生成物不要手改。

`stump_wood.gdshader` 声明 `uniform sampler2D paintAtlas`，通过 `#include "stump_paint.gdshaderinc"` 引入这些函数，在片段阶段调用 `riven_paint`，再按输出的反照率、法线、朝向与天空可见度着色。

### 1024px paintAtlas 与 art/stump_paint.res 的重建

树皮贴图由 `bark-strokes.js` 的 `rivenStrokes()` 在浏览器中烘焙为 1024×1024 CanvasTexture：中性灰底，按固定种子叠画干笔簇、颜色与坡度/倾角浮雕。它非运行时生成，也不能仅靠 Blender 重建。

1. `node godot-camp/tools/stump-guides.mjs`：用 esbuild 打包 Web 场景并在无头 Chromium 中运行，写出 `.godot/stump-guides.json`，并从 hero 材质 `paintAtlas.value.image` 的 data URL 写出 `.godot/stump-paint.png`。
2. `godot --headless --path godot-camp --script tools/import_stump.gd`：读取该 PNG，校验 1024×1024，转 RGB8、翻转 Y、生成 mipmap，保存为压缩 `ImageTexture` 的 `art/stump_paint.res`。
3. `valley.gd` 把 `art/stump_paint.res` 绑定到 `stump_wood.gdshader` 的 `paintAtlas`；include 中的 `strokeRelief` 将 RGB 解码为笔触浮雕，用于颜色与法线扰动。

修改 `grain.js`、`bark-strokes.js`、`riven-wood.js` 或树皮笔触后，须重跑 `stump-guides.mjs`、`stump-shader.mjs` 与 `import_stump.gd`，同步导向 JSON、贴图与 include。

### Blender 职责边界与 Godot 适配

Blender 只负责几何、法线、UV 与顶点色：`blender_stump.py` 依据 `stump-guides.json` 的地形高度与树桩导向生成 `giant.blend` / `giant.glb`，不导出材质、贴图、灯光、相机与动画（`export_materials="NONE"`）。顶点色红通道存树皮色调 `tone`，绿通道存相对地面高度，蓝通道为固定值，透明通道为不透明；`import_stump.gd` 把 GLB 顶点变换到世界坐标并写入 `uv2`，供原木表面使用。

`stump_wood.gdshader` 从顶点色适配 `age`：`age.x = 8 * COLOR.g` 近似高度/地衣分布，`age.y = (COLOR.r-.53)*1.55` 近似心材与边材偏移，`age.z = smoothstep(.70,.88,COLOR.r)` 表示暴露切口。纤维坐标取 `1-UV.y`，补偿 glTF 加载时的 UV.y 翻转；各分支保持相同的平均 U 跨度，可避免木纹偏斜。

光照为部分近似：`stump_wood.gdshader` 只用 `riven_paint` 输出的朝向驱动定向光，叠加云影与天气/湿度衰减，并以 `skyView` 调环境自发光、距离雾化与根部暖色反弹。它是对原始着色器的部分移植：缺少单独的干梢网格与地面辐射探针，只适配了天空/主光与材质，并保留现有路线与降雨场；因此 Blender 预览不应视为逐像素复刻。
