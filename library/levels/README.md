# 单件素材的分级缩略图

每件三维素材只有一份原始配方和造型。构建从这份原件派生中景和远景，同时输出三张透明背景的 WebP，供清单、工具或界面显示。音乐沿用原有封面。

| 层级 | 透明预览尺寸 | 实时渲染使用的内容 |
| --- | --- | --- |
| `near` 近景 | 564 × 466 | `createAsset` 的完整模型与动作 |
| `middle` 中景 | 282 × 233 | 保留主要枝条、叶簇、造型和材质分区 |
| `far` 远景 | 141 × 117 | 合并细节，优先保留轮廓、层次、色板与受光方向 |
| `impostor` 远景贴图 | 沿用远景占位图 | 树与灌丛可选。按观察方向选取多角度图集，按场景光源实时着色 |

## 按缩放自动过渡

打开三维素材，点「自动」后滚轮缩放或双指捏合。按钮下的绿线表示各档在当前画面中的占比。选中任意单档即可锁定。所有三维素材共用同一个控制器，是否有第四档由目录的 `hasImpostor` 决定。新素材只要能生成现有三档就可直接使用。

在已有的[单件预览](../stage.js)中，`await view.show(id, params, false, 'auto', paths, {wake: schedule})` 即可启用。每次输入和 `wake` 通知后按需调用 `view.draw(dt)`，只要 `view.moving` 仍为真就继续请求帧。静止且没有风和动作的预览可以停止刷新。

自定义单件查看器也可使用[同一入口](../create.js)。传入物体在画面上占据的像素跨度和以秒为单位的帧间隔。透视相机可用物体尺寸、相机空间深度、投影矩阵和视口高度计算。正交预览直接依据缩放和视口尺寸计算。

```js
import {createAutoThumbnail} from './library/create.js'

const preview = await createAutoThumbnail(id, params, {wake: schedule})
function drawFrame(projectedPixels, dt) {
  preview.step(projectedPixels, dt)
  preview.render(renderer, model => drawSpecimen(model))
  if (preview.moving) schedule()
}
// 查看各档占比用 preview.weights，退出时调用 preview.dispose()
```

`drawSpecimen` 每次清屏后向同一个 WebGL 画布绘制指定的单件素材。相邻两次绘制共用机位、风、时钟与光向。调用方负责把对应的根节点放进预览，更新材质和灯光，需要投影时调用 `preview.cast(model, renderer, span)`。完整示例见 [stage.js](../stage.js)。只有处于过渡区的帧才需要两次绘制。两个画面的预乘颜色和透明度一起混合，避免树干透底或重叠部分变暗。

| 过渡 | 从细到粗的参考跨度 |
| --- | --- |
| 近景与中景 | 304 至 182 像素 |
| 中景与远景 | 148 至 90 像素 |
| 远景与贴图 | 72 至 42 像素 |

这些数值供单件预览调校。预览把初始适配跨度限制在 340 至 680 像素，再乘当前缩放倍率。相邻档在进入过渡带前开始加载，区间内用 `smoothstep` 插值。快速缩放也会依次经过中间层。最多保留两个相邻的活动模型，反向缩放时可以复用。加载失败时保留当前画面，退出预加载范围再回来即可重试。运行 `npm run test:automatic` 逐件检查双向过渡，另以五个光向核对混合结果。

## 程序生成的树林

素材提供各档可用的数据，场景最清楚哪些树看得见、镜头离它们多远，以及这一帧还可以加载多少细节。`createAsset` 始终返回完整模型。单件预览的 `render` 会合成整个画布，在树林里应使用[场景植被管理器](../../src/environment/vegetation.js)。一个管理器负责一批种植记录，使用共享几何、图集、主光和阴影。树木按株混合覆盖率。

以[果林](../../src/scenes/golden-field/orchard.js)为例，场景登记 `startupTrees` 和引用的树种，构建时生成远景数据 `canopies.json`。生成器只需给出树种、根部坐标、目标高度和朝向。地面函数决定根部高度。

```js
import {fieldVegetation} from './src/environment/vegetation.js'

const rows = placements.map(({id, x, z, height, yaw = 0}) => ({
  id, x, z, yaw, scale: height == null ? 1 : height / canopies[id].size[1]
}))
const stand = fieldVegetation(rows, groundHeight, requestFrame, canopies, {impostors: true})
scene.add(stand.root)
// 由场景统一收集投影物并设置机位，然后在开场加载期间调用
await stand.prepare(camera, isCurrentScene)
// 每次更新相机之后、绘制场景之前调用
if (stand.update(camera)) requestFrame()
```

树木的几何按树种和档位共享，姿态、比例和当前档位按种植位置计算。如果需要不同树形或种子，先将常用变体登记成不同配方，使每个变体的三维档和贴图都来自同一棵树。只有少数孤树时可以保留远景简模，避免额外图集。开启贴图后，简模负责首次加载和投影，贴图就绪后接替远景画面。接近时按需混合到中景和近景。各场景可以保留自己的季节、动画和预算策略。

以透视相机、树木和 `impostors: true` 为例，生成器无需为每棵树指定档位。当前管理器的判断过程如下。

1. 用包围球检查树是否在视野中。画面外的树不参与主画面绘制，身后 16 米内的树也可以预加载，便于转身。投影独立计算。
2. 估算树高在画面中占多少像素。参考高度取渲染高度并限制在 740 至 1,040 之间，乘以树高和相机投影矩阵的纵向缩放，再除以两倍的视距。视距量到树高 47% 的位置。高树比矮树更早需要细节。
3. 贴图与中景的过渡带为 71 至 149 像素，中景与近景为 218 至 359 像素。两段还分别限制在 71 米、22 米内。管理器将像素估值与「起始像素 × 距离上限 ÷ 视距」中的较小值送入 `smoothstep`，避免长焦同时唤起整片树林。
4. 达到过渡起点的 68% 就可以预载，退到 52% 以下且该档淡出后才释放。这样在分界处来回移动也不会反复创建模型。正常移动时按优先级分批构建，资源未到时继续显示已有档位。固定开场、远距离跳转另有处理。

这些参数由[植被管理器](../../src/environment/vegetation.js)统一维护。单件查看器使用自己的预览阈值。实际调用数、显存和过渡成本见[性能记录](../../PERFORMANCE.md#素材库自动档与程序化树林)。

## 新增一个素材

1. 在 [catalog.js](../catalog.js) 登记 ID、类别、生成器类型、参数及来源。沿用现有生成器时只写原素材。引入新的模型结构时先让 [createAsset](../create.js) 能正常生成和回收原件。
2. 执行 `npm run build`。构建检查每一项的配方、生成器依赖和预览文件，缺图或来源变动时重画该项。网页产物在 `dist/`。独立离线包用 `npm run build:offline`。
3. 打开素材库中的单件预览，点击右下角的近景、中景、远景。三档沿用同一机位和手动光向。转到背面或上方再切换，检查树梢、薄边、足底和留空处。可运行 `npm run test:levels -- tree.pine` 单独验证一件，省略 ID 则检查全库。

构建在本地使用 Chromium。可以设置 `CHROME_BIN` 指定可执行文件，或预装 Playwright 的 Chromium。没有网络请求依赖。构建缓存位于 `node_modules/.cache/grove-levels/`，缓存键来自生成代码。提交目录、源码、索引和 WebP，保留缓存与编译网页在本地。需要手动重画某一项时用 `node scripts/thumbs.mjs tree.pine`，只重画中远景可用 `npm run build:levels -- tree.pine`。

## 取用

静态预览从 [manifest.json](../manifest.json) 的 `assets[].thumbnails` 读取。旧字段 `thumbnail` 仍指向原件预览。WebP 记录固定预览时刻，不能替代实时受光的对象。

```js
import {createThumbnail} from './library/create.js'

const oak = await createThumbnail('tree.oak', 'middle', {wind: .3})
oak.root.position.set(2, 0, -1)
scene.add(oak.root)

// 把投影物与局部灯加入场景已有的阴影和灯光收集器。
shadows.attach(scene, 32)
lamps.attach(scene)

// 每帧按需更新。
oak.update?.(elapsed, camera)
lamps.update()
shadows.update()
renderer.render(scene, camera)

// 移除后刷新收集器。
oak.dispose()
shadows.attach(scene, 32)
lamps.attach(scene)
```

返回的 `root`、`content`、`bounds`、`recipe`、`update` 和 `dispose` 与原件接口一致，另有 `level` 标记。三档使用同一原点、包围盒和尺寸。相同档位的多个实例共享不可变几何与纹理，保留独立变换和风力参数。最后一个实例移除时释放共享资源。

- **网页默认配方**按 ID 和层级取用 `js/levels/` 的独立模块。打开首页、查看原件都不会下载中远景数据。不同素材引用相同笔刷贴图时，构建工具将它们提取成共享模块。离线单文件已打包这些数据，按需创建对象。
- **自定义配方**若只改变风力、播放速度、流速或灯光强度，继续用预生成数据。改变种子、树高、挂果量等造型参数，或直接使用未接入构建插件的 ESM 源码时，首次请求会临时构造一次原件，派生两档后立即释放。并发请求复用同一次计算，保留最近四组配方数据。大量使用的固定变体可单独登记，避免在游戏内首次生成。
- **场景接入**由调用方选择层级。素材库不会主动跟踪镜头高度或创建地图事件。可参考[麦田林缘](../../src/scenes/hedgerow/index.js)如何使用[植被分级](../../src/environment/vegetation.js)。设置 `startupTrees` 的场景从自身引用中提取树木远景数据，写到场景目录的 `canopies.json`。靠近时按屏幕大小与距离分批补齐中近景，过渡期间保留前一档轮廓。
- **导出预览**时，录制工具会把所选档位写入 HTML 的 `view.level`。自动档在录制开始时固定为当前占比最高的一档，关闭录制后恢复自动过渡。单文件播放器根据配方还原该档。早期文件未指定档位时打开原件。单独保存的 JSON 配方仍然只描述原素材。

## 树与灌木的多角度贴图

登记树木或使用 `hedgerow` 生成器的灌木后，`npm run build` 会通过[构建脚本](../../scripts/prepare-impostors.mjs)采集原件。清单的 `assets[].impostor` 给出请求层级、每株视角数、单格边长、株型数与生成版本。网页只在请求时加载相应的 `js/impostors/` 模块。离线总包中画廊和内嵌场景共用一份数据。

```js
const tree = await createThumbnail('tree.silver-birch', 'impostor', {wind: 0})
const hedge = await createThumbnail('plant.hedgerow', 'impostor', {wind: 0})
hedge.root.position.set(2, 0, 1)
scene.add(tree.root, hedge.root)
shadows.attach(scene, 18)
// 在每帧绘制前调用 shadows.update()。更换对象后重新 attach。
```

- [采集](impostors/bake.js)直接读取原树的枝干、叶簇、笔刷形状和色板。常规植被采集 12 个略高于水平面的视角、8 个低俯角、4 个高俯角和 1 个正上方视角。树高超过水平最大跨度 2.5 倍的细高树再增加三圈斜视图，共 49 个方向。默认灌丛逐株采集五个株型，沿坡种植时共用图集，按种植计划调整每株的根部、宽度、高度与朝向。
- [绘制](impostors/shader.js)将观察方向换到本地坐标，混合最多三个邻近角度，用深度校正不同视角的偏移。图集保存覆盖率、无光照的色板坐标、表面法线、径向信息及深度。颜色和亮暗由实时主光、局部灯光、天空和遮挡决定。投影阶段独立从太阳方向选图，透明区域不遮光。单株只有一个朝向观察者的面片，放大时会丢失部分细枝和层间视差。
- 默认配方共享图集，调风或换光无需重新采集。变更种子或造型后首次请求会从新原件重新采集。并发请求共用计算，最近三组自定义配方在内存中保留。常用变体建议登记入库，随构建预生成。与其他档相同，移除时调用 `dispose()`。
- 场景可向 `fieldVegetation` 传入 `{impostors:true}`，远景贴图到达前保留简化模型。靠近时渐变到三维树冠，近景仍使用原件。其他场景默认保留原分档。没有预生成数据的漫步播放器会沿用简化模型，避免在行走途中同步生成整片树林。
- 运行 `npm run test:impostors` 核对全库树与灌丛的轮廓、俯视、换光、遮挡、投影和共享资源。

## 生成和光照

- [树冠](crowns.js)从多个方向估算原始笔触露出的面积。面向镜头的叶簇分档保留外层原笔触，在内层按空间分组补足树冠，针叶沿用枝梢方向。主干和主要分叉取自原木材的截面、锥度和色板。
- 果园的苹果树、圆柏和栎树使用朝向固定的三维叶簇。树干上的 `preserveStructure` 标记让编译器按叶簇的实际双轴、倾角和旋转估计可见面积。中景沿用远景的全部锚点和笔尖，再从原树中选出露出面积次大的叶簇。已有的底色笔触随之收窄。巨木的针叶扇继续使用[簇状笔刷](../../src/materials/leaf-clusters.js)。[田埂灌丛](../models/hedgerow.js)三档沿用相同根部、分枝与叶团位置。
- [网格简化](reduce.js)保留法线、颜色、UV、发光等顶点属性。小物件优先保留门板、细杆等独立轮廓。草地减少每簇草叶数量，弧形叶片减少轴向分段。[还原](restore.js)时重新绑定共享光照、风、水流和局部灯光。改光不重新生成模型。
- [山城建筑](../../presets/风格化的房屋/README.md)沿用生成器给出的 `userData.lod` 索引范围，再简化网格并重算法线，保留细长顶饰和支架。墙面、屋瓦和地表笔触沿原有方向取样。与实体共用顶点的 `userData.draft` 用于筛选投影面，避免每一笔装饰都在墙面投影。新增房型可复用这些约定。
- [手绘土径](../../src/environment/painted-trail.js) 使用 `RG8` 数据纹理记录离路线的距离和左右侧，编译与还原均保留两个独立通道。切换细节等级或录制时沿用同一组笔画。回到近景可以继续绘制和撤销。叠在地形上的长路可把笔触分栏存放，路面和草根取色共用同一采样函数。
- [潮汐海岸](../../src/environment/coast.js)三档从素材库预览用的局部海岸生成，保留浪高、流速和太阳方向。`RGBA8` 数据纹理逐通道降采样，透明通道里的笔刷数据独立保留。需要完整地形、海平面锚点和随距离变化的海浪时，使用 [createAsset 的地形参数](../../README.md#将潮汐海岸接到已有地形)。
- [动态云](clouds.js)从原件的笔触位置、法线、含水量和三维密度场派生两档。细长的卷云笔触保留得更密，防止远景出现断带。显示时继续使用[云层材质](../../src/materials/cloud-paint.js)和[天气变化](../../src/environment/cloud-weather.js)，可以调整云量、厚度和阴影浓度。`sky.fair` 的原始配方将阴影浓度设为零，保留昼夜色温。提高浓度后可观察太阳方向造成的明暗变化。
- 中远景适合显示。白狼选取睁眼的姿态，篝火保留火苗和局部光源，省去持续更新的动作与火星模拟。需要完整行为时使用近景。刚性关节角色可以像[白狼](../builders/animal.js)一样设置 `content.userData.thumbnailPose`，让眼睛、嘴线等零件分别简化后再合并。新增骨骼蒙皮、特殊动画、全新材质或新的笔刷编码时，应在 [compile.js](compile.js) 和 [restore.js](restore.js) 接入对应数据并添加用例。当前支持库中已有的网格、自定义着色器、实例笔触与发光精灵。
- 运行 `npm run bench:levels` 在相同机位下测量三档几何、阴影、帧间隔和释放情况。具体方法与机器限制见[性能记录](../../PERFORMANCE.md)。
