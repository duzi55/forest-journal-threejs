# 林间集 · Godot 素材库

测试目标为 Godot 4.7.2（Compatibility）。独立展馆场景，运行时不依赖 Three.js、Node 或网络，与场景迁移功能不同。默认含 96 件原版三维模型与 6 件来自 `library/music` 的本地原版音频，音频已转换为 `AudioStreamMP3`。年龄与季节固定为默认值。素材 ID 见 `art/catalog.json`。

## 运行

项目主入口 `camp.tscn` 保持不变，按 F5 仍运行溪畔营地。展馆是独立场景，在编辑器中打开 `res://gallery/gallery.tscn` 后按 F6 运行当前场景即可。也可在仓库根目录执行以下命令。

```sh
godot --path godot-camp res://gallery/gallery.tscn
godot --path godot-camp res://gallery/gallery.tscn -- --asset=tree.pine
godot --path godot-camp res://gallery/gallery.tscn -- --clean --capture=/absolute/file.png
```

原生界面提供分类筛选、搜索、素材列表、详情、参考缩略图与控制条。控制条可放大缩小、重置视角、暂停动画、转动日光和播放音乐，舞台支持拖动环绕与滚轮缩放。应用内参考缩略图来自 `library/thumbs` 的原版素材库缩略图，不是当前展馆模型的渲染结果。

## 程序化接口

`library.gd` 提供静态方法，可按下面的示例直接调用。

```gdscript
const Library := preload("res://gallery/library.gd")

func _ready() -> void:
    var model := Library.instantiate("tree.pine")
    add_child(model)
    print(Library.bounds("tree.pine"))
```

音频方法 `audio(id)` 返回 `AudioStream`。可通过实例的材质参数 `sun`（vec3）与 `moment`（float）调整展示外观，动态光照只是近似表现。

## 还原范围

- 几何与笔触。模型来自导出的 Three.js 原始几何，并适当保留原始色板贴图、笔触图集与锚点数据，重建为原生网格和材质。
- 材质分类。`solid.mjs` 将材质族分类写入 `CUSTOM3.x`，由 `solid.gdshader` 对应分支渲染，其他着色器处理笔触、实例、细节与巨石。
- 动态光照。日光、阴影、云层与季节表现均为近似。树冠等叶簇侧光使用的径向向量在烘焙时归一化，其长度写入 `CUSTOM0.w` 供着色器使用。
- 有意例外。`nature.boulder` 在烘焙时不采用导出批次，改为读取 `res://tools/gallery/source/boulder.glb`，使用经 Blender 编辑的几何，保持裸露石面且不带绿苔涂装。
- 不声明与原版逐项一致或完全对齐。

## 重建与测试

打包数据保存在 `gallery/data`，参考缩略图与地表笔触图分别写入 `gallery/reference` 与 `gallery/floors`，中间缓冲位于 `.godot/gallery`。仅重建时需要 Node 与 Playwright Chromium。在仓库根目录执行以下命令。

```sh
npm ci
node godot-camp/tools/gallery/export.mjs
node godot-camp/tools/gallery/floors.mjs
godot --headless --editor --path godot-camp --import
godot --headless --path godot-camp --script tools/gallery/bake.gd
godot --headless --path godot-camp --script tests/gallery.gd
```

`floors.mjs` 在导出后生成 96 张参考缩略图与树木、草木的地表贴图，随后先导入资源，再烘焙与测试。仅增量导出单个素材时执行 `node godot-camp/tools/gallery/export.mjs tree.pine`，之后同样执行 `floors.mjs`、导入与烘焙命令。

## 已知限制

- 材质、云层动态、阴影、季节行为与光照仅为近似表现。
- 不包含完整玩法、参数化再生成、生命周期、LOD 或 AI。

KayKit 资源为 CC0，声明见 `library/kaykit/LICENSE.txt`。
