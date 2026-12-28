# 植物的一生、四季与环境

单看一株兴安落叶松时，运行 `npm run build:larch`，用支持 WebGL 2 的浏览器打开 `dist-offline/larch.html`。默认从秋叶挂枝播到入冬。「四季」从春天播到来春，「一生」从幼苗播到枯立。可以暂停、回拖、换日照、调风力和转动视角。单株和素材库共用同一份近景模型和生长代码。

要在同一页切换全部 57 款植物，运行 `npm run build:plants`，打开 `dist-offline/plants.html`。画面右上方分为树木、树木叶形版、灌木和花草、草甸和麦田。切换时保留风力、日照和播放模式。「入冬」只展示秋冬变化，可对照落叶松、常绿针叶树和冬小麦。全部 102 件素材的简介与各自适用的演示仍在素材库中，可用 `npm run build:offline` 导出 `dist-offline/index.html`。

在素材库打开任意一款树木或花草。默认显示原配方的成株。「播放一生」从幼苗开始，一轮约 22.5 秒，成株约在三分之二处。再点暂停，拖动滑条回看，或点「成树」「衰老」「枯立」等阶段。展开「一生的变化」能看阶段说明和当前标记。成熟时想只看凋落，可以直接点最后一段。

选季节会暂停一生的进度，保持模型种子和视角。「轮播」让同一株植物反复经过春、夏、秋、冬，可以在叶片落到半空时暂停。中途点「播放一生」时会先完成当前换季，再按所选季节演示一生。「默认」恢复配方的季节外观。点「恢复默认」回到原配方成株。

## 三类变化

| 过程 | 输入及可见结果 | 适用范围 |
| --- | --- | --- |
| 一生 | 幼体逐段伸长、增粗，展叶、开花、结果，再逐渐枯萎。树木先退冠，最后保留枯立的主干和枝架。 | 39 款树木与 18 款花草。草甸演示一茬地上茎叶，不能凭枯秆断定地下根系死亡。未模拟倒木分解、繁殖或下一代。 |
| 四季 | 固定生长进度，观察春芽、夏叶、转色、离枝飘落、越冬、再萌发。松杉保留主体针叶，落叶松冬季落针，部分栎叶挂枝过冬。 | 物候以北半球温带示例为主。常绿树也会自然枯死。换季不会让已经死亡的个体重新长叶。 |
| 环境与干扰 | 在灯光面板调整太阳，观察枝叶和投影。风力改变枝叶摆动、松脱时刻和飞行距离。 | 当前取单株的光向和风力。没有模拟邻木遮护、长期碳收支、风折、连根拔起和砍伐。 |

滑条是形态示意，不能换算成年龄、存活概率、产量或花期。真实树木不会在某个固定年龄必然枯死。树木默认演示在成株时回到原配色，固定夏季时落叶树的成株仍是绿叶。幼叶先收拢、伸长再展宽，每批按叶龄着色。山樱和苹果用春季花色笔触示意开花，苹果夏季挂幼果，秋季果实饱满。未另建花瓣网格。

花草按种类和生境分别安排花期、残叶、留秆和倒伏。以陇东冬小麦为例，冬季的活苗仍是低矮分蘖，冬季枯萎也不会抽穗，夏季才可看到熟穗。固定季节时可能看不到生活史说明里的某些器官。白狼有约 15 秒的幼体到成年演示，未扩展到衰老或死亡。

细叶青团、铜褐枝灌、林下青枝和田埂灌丛按各自的冬季留叶比例错峰脱落。前三款让叶片绕自身叶轴翻转，田埂灌丛沿用原有笔触。完全枯死后枝上不再挂叶。蕨、莲座草本和草甸分别保留低伏的枯叶或残秆。

## 落叶与退冠

[每次采样](../library/growth/index.js)传入形态进度、目标季节、衰退进度，以及可选的起始季节和换季进度。持续播放与拖动进度使用同一批几何。生长进度决定树干和枝条位置，衰退决定有多少枝梢不再挂叶。四季循环不会重置衰退进度。

[落叶动画](../library/growth/leaf-fall.js)按原始三维笔触的编号、所在高度和朝向错开褪色和离枝时间。脱落时从原挂点出发，按带线性阻力的重力位移下落，叠加顺风漂移、横摆和翻滚。针叶与阔叶使用不同的飘移距离和笔触尺寸。一个笔触通常代表一簇叶，离枝后选取一部分代表性笔触继续显示，避免成千上万个叶团遮满画面。落地后压低、铺平，少量枯叶留在树下。来春地面残叶淡去，枝上长出新芽。

预览使用单株基部的平面作为地面，不求解逐叶碰撞、斜坡滚动或腐解。风向采用项目风场的主方向。受光面与风力给离枝时间的偏移、各批叶量和动画时长是表现参数。太阳的即时位置不代表长期的光合积累。切换到中景、远景、自动分级或贴图时回到原配方。生长控件会切回近景。录制时暂停。当前进度只属于这次单件预览，不写入配方、收藏或整片林地。

## 后续事件

建议在需要采集木材、玩家碰撞或林地经营时接入砍伐。自然衰退会留下枯立木，活树被砍则可能仍带鲜叶。应在事件发生时记录树种、切口高度与方向、倒木方向、风、地形和周围障碍。树桩保留根部，倒干带走切口以上的枝叶。后续分别处理剩材、采收、腐解与可能的萌蘖。是否能再萌芽取决于树种、树龄与季节。强风也可能打断活枝或使整株倒伏，需要独立的受力与损伤条件。这些事件尚未接入。

## 查过的实现

下列代码只作设计参考。这里沿用项目自己的几何、笔触和动画，未复制外部源码或引入它们的运行库。生态原型、测量与不确定性见[植物生长生态](plant-ecology.md)。

| 公开源码 | 参考的机制 | 本库的做法 |
| --- | --- | --- |
| [EZ-Tree 的子枝挂点](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/tree.js#L468-L517) 和 [叶片位置](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/tree.js#L563-L605)，MIT | 在相邻的母枝截面间插值得到子枝起点。 | 现有树形已由各预设确定。记录它的中心线，将枝根、叶簇投到邻近的骨架段，保存段内位置和偏移。 |
| [Proce-Tree 的枝条生长与分叉](https://github.com/RandevRanjit/Proce-Tree/blob/5e8d61b36566ac5c269f37e5e46e4d1673732bf6/src/tree.js#L51-L92)，CC BY-NC-SA 4.0 | 枝段达到发育条件后才分叉，伸长和径向生长可以分开。 | 以挂点位置、枝序和物种参数安排侧枝出现的时间，主干和侧枝的粗度独立变化。没有做资源分配或截面积守恒求解。 |
| [ArborGen 的生长函数](https://github.com/nifets/ArborGen/blob/f303ef6bb3ad32ceb328d7d201c201669cb91781/tree_gen.py#L175-L195) 和 [器官发育](https://github.com/nifets/ArborGen/blob/f303ef6bb3ad32ceb328d7d201c201669cb91781/tree_gen.py#L659-L771)，GPL v3 | 芽、花、叶与增粗有不同的时序。 | 主梢上的早期叶簇先展开，后由侧枝叶簇接替。野花先展叶、再抽茎和开花。 |
| APSIM 的[小麦物候](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/Resources/Wheat.json#L785-L1053)与[阶段进度](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/PMF/Phenology/Phases/GenericPhase.cs#L42-L95)，适用 [APSIM 自有许可](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/LICENSE.md) | 抽穗、开花、籽粒伸长和灌浆分期开启，各有完成目标。 | 将草叶、茎秆、穗轴、籽粒长宽和转黄错开。未使用 APSIM 的模型参数、积温或气象数据。 |
| [pyPhenology 交替模型](https://github.com/sdtaylor/pyPhenology/blob/d82af2f669364e84be4bf9325a4f4e064d8d3816/pyPhenology/models/alternating.py#L56-L75)，MIT | 春季萌芽受低温积累与后续增温影响。 | 把新梢展叶的进度与主干生长分开。只借用区分事件的思路，没有拟合温度阈值。 |
| [phenor 秋季模型](https://github.com/bluegreen-labs/phenor/blob/5637b046c7073a9bc6624a2ccb531977605dfa9f/R/phenology_models.R#L3432-L3465)，AGPL v3 | 用低温和日长等条件描述秋季物候。 | 叶色、叶量和休眠分别按物种与预览季节处理。 |
| [EZ-Tree 枝段位置与朝向](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/tree.js#L346-L399)，MIT | 沿前一枝段的末端向外延伸。 | 为每段保留自己的生长时间，从正在生长的上一节末端步进，避免未展开的末梢折回枝根。 |

[ArborGen 的叶片发育与叶绿素变化](https://github.com/nifets/ArborGen/blob/f303ef6bb3ad32ceb328d7d201c201669cb91781/tree_gen.py#L439-L465)分别处理叶片展开与叶绿素减少。[APSIM 的叶群面积函数](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/PMF/Organs/LeafCohort.cs#L1091-L1125)按一批叶子出现后的时间计算叶面积。这里借用叶龄的概念，按萌发先后分别控制笔触的长度、宽度、上举角和颜色。用相邻色带连续插值，保留原有太阳受光。青绿版和秋色版共享前期展叶过程。演示进度最后一段的变色是为了回到选定的季节外观。

季节性脱落、光照、风、死亡与采伐的生态依据、源码版本、许可和取舍见[植物生态记录](plant-ecology.md#从展叶到枯立的树木动画依据)。

## 运行与扩展

- [近景生成](../library/create.js)按当前种子建立一次模型。[木质批次](../src/materials/batches.js)只在树木单件预览中记录各条中心线和对应三角形的起点。原版和叶形版各自读取自己的枝干数据。
- [树木](../library/growth/trees.js)按树种设置侧枝出现、展冠、增粗和幼叶展开的时序。先找出枝条的上级和叶簇挂点，再按进度更新木质顶点、叶簇位置和尺寸。细枝借最近的主要骨架插值，密集交叉处的亲缘关系属于推演。幼叶用早期嫩绿，成冠沿用原来的色板。苹果在最后一段逐渐膨大。
- [花草和灌木](../library/growth/plants.js)保留各株根点，分开处理抽叶、分枝、抽茎和花序。[成片草地](../library/growth/grass.js)沿用地面和各株锚点，用分批萌发和节间伸长改变覆盖。[白狼](../library/growth/wolf.js)在原来站姿上调整四肢、身体、头耳和尾巴的比例，仍能呼吸和转头。
- [播放器](../library/ui/growth-controls.js)使用预览已有的绘制循环。每一帧从初始数据计算指定时刻，停在同一进度时无需重算。顶点变化时更新[太阳阴影](../src/lighting/shadows.js)。关闭、换参数或换素材后释放本轮数据。
- 新增素材时补齐[导览](../library/guides/index.js)和[生长入口](../library/growth/index.js)，按模型支持的阶段安排标签。运行 `npm run test:growth` 检查姿态变化、嫩叶展开、冬季保叶、同帧挂叶与飘落及着地、枯死后不返青、落叶松枝角与回折、可逆性、有限数值和成株的精确还原。构建后运行 `node scripts/check-previews.mjs` 验证交互。

## 其他自然素材的说明

- [OpenStax Biology，苔藓](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66568/index.cnxml)说明苔藓借假根附着在土壤、岩石等表面。用在覆苔岩和蕨苔岩。
- [OpenStax Biology，蕨类](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66570/index.cnxml)说明孢子、配子体与孢子体的世代交替及受精时对水分的依赖。苔藓先覆盖、石缝留土、蕨叶再展开只是一种可能的过程。
- [OpenStax Biology，真菌的生态作用](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66560/index.cnxml)说明真菌是分解者，能分解有机质并参与养分循环。三件枯木分别展示木心内部腐朽、枯立干脱皮、倒木贴地分解。外形无法确定死亡时间和原因。
- [OpenStax Astronomy，潮汐](https://github.com/openstax/osbooks-astronomy/blob/dff6acf8df597ceda73985308f838ed38417a606/modules/m59789/index.cnxml)解释太阳和月球对地球潮汐的共同影响。潮滩里的波浪上冲、回流发生得更快，涨落潮时都可发生。
- [灰狼发育阶段的旧百科存档](https://github.com/adamrpah/CSSMA/blob/df9ac098f96a408401ca2f2015333dd8cfeabbb5/data/text_data/wiki_plaintext_articles/Gray_Wolf.txt)仅辅助核对幼狼先依赖哺乳、逐渐取食肉类、再跟随狼群行动的先后。未据此指定亚种、周龄或行为阈值。

云和岩台的过程均是常见情形的通俗描述。山谷上空可能出现地形抬升，不能由画面推断具体天气历史。阔笔、素白等名称沿用美术命名。溪边碎石没有按代码中的 shale 断言为页岩，岩台也未指定矿物成分。
