# 植物原型与生长生态

收到照片、名称或描述时，先查植物志、林业调查、植物园资料或可复核的研究数据，再画第一版。复用已有记录时，重查原型与记录的物种、阶段和生境是否相符。按[素材库](../library/catalog.js)的稳定 ID 续记，原版和新笔刷可以共用生态资料。

## 每次记录什么

| 项目 | 留给下一次建模或生长系统的信息 |
| --- | --- |
| 原型 | 素材 ID、用户给出的可见特征、候选学名、识别把握。只认到属或生活型就保留这个精度。近缘种注明差异。 |
| 生境 | 地域、野生或栽培、林内或林缘、坡位、光照、土壤和水分、邻株关系。区分喜湿与耐积水、苗期耐荫与成年冠层位置。 |
| 生长 | 幼苗、幼树、成株如何变化，主轴、分枝、根张、冠形、叶序、展叶与落叶。草本或灌木另看分蘖、萌蘖或匍匐扩展。 |
| 证据 | 来源链接、观测或模型、地点、样本量、单位和范围。单张照片可以说明当时的外形。年龄、成因和季节变化还需另查。 |
| 用法 | 写明哪些发现影响当前造型、种植和季相，哪些是画面取舍，哪些留待验证。资料取不到时注明缺口，勿把推测写成实测。 |

## 秋日森径

### 树干的倾斜与转折

用 Jackson 发布的[实树三维重建样本](https://github.com/TobyDJackson/WindAndTrees_FEM/tree/0d5356b1909b6bd9662864a6aa98a80102e8d6f7/QSMs)核对下段干形。样本来自地面激光扫描后拟合的圆柱段，有简化误差。21 棵中，Tf1 在第一个截面处有断档，其余 20 棵可以配对取样。样本模型高约 12.8–25.0 米，树种没有一一对应到森径。

在每棵树高度的 7.5%、12%、19% 取主轴中心。相邻截面的水平位移向量除以高差得到坡度向量。其长度表示倾斜程度，两段向量之差的长度表示改变方向的幅度。斜着长的直干，后一项仍接近零。

| 每上升 1 米的水平位移 | 实树重建中位数 | 样本最小到最大 | 弯曲过大的红枫试版 | 当前红枫单株 |
| --- | ---: | ---: | ---: | ---: |
| 树高 7.5% 至 12% | 11.0 cm | 3.2–25.7 cm | 29.8 cm | 5.1 cm |
| 树高 12% 至 19% | 13.2 cm | 1.9–26.9 cm | 44.5 cm | 5.7 cm |

复核时从每个 `.mat` 的 `CylData_updated` 取第 12 列为 0 的主轴段。圆柱起点为第 3–5 列，终点为起点加第 2 列长度乘第 6–8 列方向。以首段起点至全树最高段终点的竖直距离为树高，按截面高线性插值，仅统计三处都能唯一取点的树。项目端的[截面测试](../scripts/check-foliage.mjs)从实际网格求中心。以上只比较量级。项目测试上限属于画面约束，不能用来给某个物种规定天然弯度。

### 同一高度段的树冠

下表取树高 3–7 米的个体，逐株算冠全宽除以树高。方括号内为第 25 和第 75 百分位。每行只描述对应的采样群体，地点、密度与管理方式仍有差别。美术参数 `radius` 控制主枝和叶团的尺度，实际冠宽要从生成后的轮廓量。

| 素材 ID | 核对的原型或参照种 | 数据及株数 | 宽高比中位数 [四分位] | 对造型的启发和限度 |
| --- | --- | ---: | --- | --- |
| `tree.birch-ink` 白桦 | *Betula platyphylla* | Tallo 25 | 0.29 [0.20–0.47] | 细干、窄冠，留出邻株间的空隙。营地橙叶白桦保留原型。 |
| `tree.maple-ink` 红枫 | *Acer rubrum*，按英文名 Red Maple 选取的候选 | Tallo 24 | 0.67 [0.49–0.75] | 相对白桦横向展开，在冠内保留上行的骨架枝。 |
| 同一红枫的另一候选 | *Acer palmatum* 鸡爪槭 | 城市 15 | 0.96 [0.85–1.13] | 仅来自一个城市。园艺品种可低分枝或多干，需先核实原型。相同城市数据库中 *A. rubrum* 的 62 株中位数为 0.64。 |
| `tree.ginkgo-ink` 银杏 | *Ginkgo biloba* | 城市 46 | 0.51 [0.45–0.65] | 先立主轴，幼冠疏，较大的树可有不规则大侧枝。 |
| `tree.cherry-ink` 山樱 | *Prunus serrulata*，栽培参照 | 城市 37 | 1.00 [0.90–1.20] | 参考宽展轮廓。山樱身份待核，低分叉是当前设计，野生个体的分叉高度待查。 |
| `tree.fir-ink` 冷杉 | *Abies balsamea*，同属参照 | Tallo 169 | 0.29 [0.20–0.40] | 窄冠，保留从顶梢到底枝的层次。 |
| `tree.spruce-ink` 云杉 | *Picea abies*，同属参照 | Tallo 420 | 0.41 [0.33–0.50] | 主轴直，主枝向外，细枝下垂。 |
| `tree.blue-spruce-ink` 蓝杉 | *Picea pungens* | 城市 21 | 0.72 [0.65–0.80] | 栽培样本冠较深，冠长占树高中位数 0.90。林内下枝保留程度待查。 |
| `tree.larch-ink` 落叶松 | *Larix gmelinii*，同属参照 | Tallo 159 | 0.28 [0.22–0.35] | 窄冠，枝层间留空。金色保留为森径秋季表现。 |

- [Jucker 等，Tallo](https://doi.org/10.1111/gcb.16302) 的[单木数据与来源表](https://github.com/selva-lab-repo/TALLO/tree/95d7788d204c090fa4c425ac21db76d2b5bb25c9/DB)按学名筛选，干径、树高、冠半径均大于零，两项异常标志均为 N，排除来自 BAAD 的 `reference_id=17`。冠全宽取两倍冠半径。
- [美国林务局城市树木数据库](https://doi.org/10.2737/RDS-2016-0005)的 [TS3 单木记录](https://github.com/apmoskal/Urban-Tree-Growth-Re-Grow-ssion/blob/5c5f8d0bfdd5ae98c461fdb1e6ef4a698df096ac/Data/TS3_Raw_tree_data.csv)取平均冠径。排除苗圃和上述测量无效的树，冠基高和冠长都须大于零、小于树高，两项之和与树高相差不超过 0.21 米。城市栽培数据单列，不能直接外推到林下。
- 形态与栽培条件另核对 Gilman 和 Watson 的树木资料转录。[美国红枫][rubrum]可见向上穿冠的枝条，能耐一段时间的积水。[鸡爪槭][palmatum]的品种差异大，适宜排水良好的土壤。[银杏][ginkgo]树冠随龄增密。[挪威云杉][spruce]细枝下垂。[蓝杉][blue]可生长在全日照或部分遮荫处。栽培修剪建议只适用于相应管理情境。

### 光照与水土

以下是核对生境时可用的条件。场景里的白桦、落叶松和冷杉只有部分水土信息，暂不设土壤湿度和日照时长的数值门槛。

- [美国红枫][rubrum]适应全日照或半荫，可耐较长时间的水淹。[鸡爪槭][palmatum]在资料中列为半荫或荫处，土壤宜排水良好。同叫红枫，靠近湿沟还是林下坡肩，需要分开判断。
- [银杏][ginkgo]和[蓝杉][blue]都能在全日照或半荫环境种植，资料中的耐旱性分别为高和中等。[关山樱][kwanzan]推荐全日照，这项资料只适用于相应栽培品种。
- 一份欧洲树木研究的[性状表](https://github.com/lionel-ign/growth_mortality/blob/366223a5dde33dd1bab5158dfb68733719f2ca15/data/tree_traits.csv)中，欧洲冷杉、挪威云杉、欧洲落叶松的耐荫评分依次为 4.60、4.45、1.46，耐涝评分为 1.02、1.22、1.10。仅用作欧洲参照种的相对排序。落叶松可优先测试亮处，针叶树的耐荫性与耐涝性分别处理。

### 环境和生长阶段

| 证据 | 可用于未来生长的判断 | 仍然未知的部分 |
| --- | --- | --- |
| [桥山林区群落调查](https://doi.org/10.5846/stxb201706131071)的[讨论](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201805.00328V1.md#L191-L201)将当地白桦和山杨列为喜光先锋树种，受扰后可成片更新。 | 白桦优先测试林缘、明亮林窗及小群落。 | 异地的成活率和更新速度。 |
| [BAAD](https://doi.org/10.1890/14-1889.1) 中白桦的冠基高除以树高，逐株中位数在[岐阜](https://github.com/dfalster/baad/tree/e8bb28d6a17e2f311130df6963fd3f28221088cb/data/Komiyama2002) 5 株为 35%，在[北海道](https://github.com/dfalster/baad/tree/e8bb28d6a17e2f311130df6963fd3f28221088cb/data/Utsugi2004) 8 株为 68%。分别取 `h.c / h.t`，两个样本的树高中位数为 11.6 和 22.5 米。 | 冠基高随个体和林分变化，和第一根木质分枝的高度分开记录。 | 树高、地点、竞争等因素各自贡献多少。 |
| [木本植物幼苗光照研究汇总](https://doi.org/10.5846/stxb201611012221)的[摘要与分析](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201801.00471V1.md#L13)指出，遮阴对基径增量的抑制总体上强于株高增量。[加拿大针叶幼树研究](https://doi.org/10.1139/x01-220)还发现冷杉、云杉多项冠形性状同时受光照与树高影响，见[采样和研究摘要](https://github.com/dfalster/baad/tree/e8bb28d6a17e2f311130df6963fd3f28221088cb/data/Claveau2002)。 | 幼树分别更新高度、基径和枝叶，保留阶段差异。 | 成年干弯度和各树种的逐年增量。 |
| [Touzot 等的林分竞争模型](https://github.com/LauraTouzot/Tree_crown_allometry_DECLIC_Project/blob/cb9b4010f9fc9e461581a07f17bb124439a3adfa/data/out_light_alone.csv)固定胸径 15 cm，较大邻树胸高断面积之和从每公顷 0 到 30 m² 时，美国红枫平均冠长占比从 42.1% 降至 35.0%。每组为 100 个拟合输出，部分资料和 Tallo、BAAD 重叠。 | 竞争加强时可测试相对提冠、改变宽高比。 | 某棵树受遮挡后的实际新梢方向与枯枝时间。 |

当前[生成器](../presets/风格化的树/forest.js)按树种生成一次形态，只有相邻白桦的偏斜等局部关系参与计算。未来可按时间记录个体树高、干径、冠基高、冠幅和各枝位置，另存坡位、可用光、水分和邻树。用同一种子分别比较开阔地、林缘和林下的变化。树冠向林窗扩展时，先检查新梢和下枝存留，避免已有主干随冠幅增大而整体变弯。单次观测不能给出年生长率。

[rubrum]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/acer_rubrum.txt
[palmatum]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/acer_palmatum.txt
[ginkgo]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/ginkgo_biloba.txt
[spruce]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/picea_abies.txt
[blue]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/picea_pungens.txt
[kwanzan]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/prunus_serrulata.txt

## 栎树、果树、柏松与营地树形

下表按 Gilman 和 Watson 的佛罗里达大学 IFAS 园林树木资料核对枝干与生境。末栏沿用[同一高度段的树冠](#同一高度段的树冠)中美国城市 TS3 的筛选方法，列出树高 3–7 米的株数、冠宽与树高之比的中位数。小样本只供核对轮廓。

| 素材 ID | 参照与生境 | 枝干、冠形和造型取舍 | 城市样本 |
| --- | --- | --- | --- |
| `tree.oak-ink` 栎树 | 依圆裂叶参考[北美白栎 *Quercus alba*][white-oak]，喜湿润、排水好的酸性土，可耐半荫。 | 主干较直，干基外扩，粗枝连接牢固，老枝渐垂。冠形可圆可呈锥形，取开阔地大树的宽圆冠。 | 3 株，0.53 |
| `tree.apple-ink` 苹果树 | 同属参照[多花海棠 *Malus floribunda*][crabapple]，向阳、湿润且排水好。 | 密枝宽圆，枝端随龄下垂。行道树可整成单干。[品种间分枝差异大][malus]，低干外展是果树造型选择，砧木和修剪方式待核。 | *Malus* sp. 150 株，1.11 |
| `tree.juniper-ink` 圆柏 | [*Juniperus chinensis* ‘Torulosa’][torulosa] 喜阳、耐旱，半荫下冠更疏。 | 幼时窄锥，随龄展开。可多干，侧枝略扭而直上。只借枝条上扬的走向，扭度限于该品种。 | 该品种待查 |
| `tree.black-pine-ink` 黑松 | [日本黑松][japanese-black-pine]，资料及 TS3 记作 *Pinus thunbergiana*，耐盐雾，能生于向阳干沙地。 | 干常沿缓弧上扬，侧枝横展，有时超过主梢，形成多干偏冠。疏冠可留长短不同的枝台，不能仅凭偏冠反推风向。 | 莫德斯托 4 株，1.07 |
| `tree.pine-ink` 青松 | 营地视觉原型，暂借同属[北美乔松 *Pinus strobus*][eastern-white-pine]。幼树耐半日遮荫，成树喜阳、湿润而排水好的壤土。 | 幼树通常单轴锥冠，多根水平枝在同一高度轮生，下枝可保留。借用分层骨架，针束数和树种待核。 | 15 株，0.54 |
| `tree.silver-birch-ink` 橙叶白桦 | 按素材 ID 参考[垂枝桦 *Betula pendula*][silver-birch]，宜向阳、土壤湿润。 | 栽培可留单主梢，细枝随龄下垂，冠疏且呈不规则卵形至锥形。资料记秋黄，橙色沿用营地配色。 | 4 株，0.79 |
| `tree.honey-crown-ink` 蜜色阔冠树 | 视觉原型未定属，借[榔榆 *Ulmus parvifolia*][chinese-elm]的树形。榔榆耐旱，可在全日照或半荫生长。 | 榔榆易多干，长枝向外拱起、梢端稍垂，冠圆或呈花瓶形。只借拱枝承托宽冠的形态，亲缘和蜜色来源待核。 | 42 株，0.97 |

同高段的垂枝桦在 Tallo 中有 16 株，冠宽与树高之比的中位数为 0.27。两组样本的地点和生长条件不同，不能据此把营地与林内的冠幅差固定为一个倍数。

[white-oak]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/quercus_alba.txt
[crabapple]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/malus_floribunda.txt
[malus]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/malus_spp.txt
[torulosa]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/juniperus_chininsis.txt
[japanese-black-pine]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/inus_thunbergiana.txt
[eastern-white-pine]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/pinus_strobus.txt
[silver-birch]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/betula_pendula.txt
[chinese-elm]: https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/ulmus_parvifolia.txt

## 高地针叶树

- `tree.redwood-ink` 巨杉按 *Sequoiadendron giganteum* 的名称和厚树皮原型处理。[Quammen 报道中的巨杉个体](https://github.com/adobe-webplatform/Demo-for-National-Geographic-Forest-Giant/blob/af346458b407d027ecce03efa59b63720b637fe6/browser/src/index.html#L286-L343)基部粗壮，树冠包含很粗的大枝，[林火后林下透光有利于幼树](https://github.com/adobe-webplatform/Demo-for-National-Geographic-Forest-Giant/blob/af346458b407d027ecce03efa59b63720b637fe6/browser/src/index.html#L226)。资料中的古树与默认 26 米的素材阶段相距很远，只取根张、通直主轴和粗侧枝，未照搬尺寸或枝数。沿用的羽状短枝为画面设计，不能据此鉴定为巨杉或海岸红杉。
- `tree.sun-pine-ink` 金芽松以 *Pinus sylvestris* 欧洲赤松作参照。[Gilman 和 Watson，ST-477](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/pinus_sylvestris.txt#L11-L18)描述树皮橙色，耐干燥和开敞地，树冠疏透、不对称。Tallo 树高 7–12 米的 5164 株冠宽高比中位数 0.417，四分位 0.271–0.556。以错落轮枝、外侧集中芽簇和露干表现，浅金色芽沿用笔刷。
- `tree.mist-fir-ink` 雾蓝冷杉以 *Abies concolor* 白冷杉为冠形参照。Tallo 树高 11–20 米的 16 株冠宽高比中位数 0.295，四分位 0.261–0.347。该组都来自 reference_id 62 的美国森林健康监测。保留单轴尖顶、低位枝层和细长锥形轮廓，微翘的枝梢与蓝绿色为画面取舍，尚无当地林分的光、水实测。

金芽松和雾蓝冷杉是素材名，只借用参照种形态。Tallo 沿用森径所述筛选和冠径定义，树高段含两端。单株冠径不约束每个视角的笔触边缘。

## 素材库生长预览的补充参照

- `tree.longleaf` 高干羽叶树借用美洲白蜡的生长轮廓。[Gilman 和 Watson，IFAS ST-261，1993 年](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/fraxinus_americana.txt#L7-L19)记载 *Fraxinus americana* 可见于湿润河谷和排水良好的高地，幼树近锥形，成年冠幅扩展至圆形或卵形。[叶形与分枝](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/fraxinus_americana.txt#L52-L76)为奇数羽状复叶和上扬的枝条。模型的高直干、长尖叶簇和金绿色调沿用设计，物种未定。
- `tree.windswept-pine` 横枝崖松的两根低分大枝、岩面侧根和迎风侧短枝据 `presets/风格化的树/windswept.js` 推演。生长过程以持续侧风为假设，单靠偏冠无法确认野外风向或风速。
- 苹果树介绍用栽培果园中常见的嫁接苗和短果枝作例子。前文多花海棠的资料只用于参照冠形。关山樱的资料也只借向上展开的树冠和喜阳习性，未用其不结果的品种特性推断山樱。

### 花草导览的生长依据

18 项花草按 [library/catalog.js](../library/catalog.js) 的 ID 核对。下文省略共同前缀 `plant.`。前四个阶段说明发育，后两个阶段描述衰老与地上残体。未从模型反推年龄、速度或逐月物候。

- **林下蕨与酢浆草**。`fern` 参考 OpenStax《生物学》的[真蕨生活史](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66570/index.cnxml#L69-L93)，说明孢子、心形原叶体、水膜受精及新孢子体。`sorrel` 借[黄花酢浆草资料](https://github.com/denson/colorado-weed-field-guide/blob/91a9ea9ec24aa3eca62f2f4ea4e7e933a08e4971/content/plants/creeping-woodsorrel.md#L130-L151)的心形小叶、匍匐茎和弹射种子。[上海大金山岛群落调查](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-202105.00035V1.md#L88-L108)也在部分林下草本层记录了酢浆草和蕨类，不能据此推定所有蕨类都长在同一生境。
- **两种野花**。`aster` 依图中的黄花参照[野菊形态记录](https://github.com/kriby2/ctm_kg/blob/0e94d15cafd616bf1c981a885fbf2e61dc76f342/__001__clawler/中药/野菊花.txt#L13-L15)，取有地下枝的多年生草本、外圈舌状花、中央管状花和瘦果。英文美术名 Golden Aster 无法确定属种。`lupine` 借[多叶羽扇豆的标本馆资料摘要](https://github.com/NeerajCodz/LC/blob/d487ada55fc80419ca25a5f56e5c2310e0b1a681/docs/research/lupine.md#L8-L27)说明掌状复叶、直立总状花序及蝶形花，紫花不足以区分野生种和园艺杂交种。
- **林缘的枝与叶**。`lime-mound`、`copper-bush` 仅借低灌木侧枝扩展、幼枝逐渐木质化来解释外形。基部是否木质化、棕色来源和拍摄季节待核。`shade-spray` 参考[古田山木本植物萌生调查](https://doi.org/10.5846/stxb201704120641)的[样地记录](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201805.00506V1.md#L12)，仅描述部分灌木可在原位更新。`hedgerow` 采用田边多株相连的场景假设，修剪后部分侧芽恢复生长参考 OpenStax [茎与顶端优势](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66597/index.cnxml#L81-L110)。
- **带状叶和莲座叶**。`ribbon-grass` 借[沿阶草形态记录](https://github.com/zhli6342-creator/zhkucampus-plants/blob/fca632a7df3926223b0a7e7af67b27494b282e96/plants.js#L3-L10)的基生叶与地下走茎。`rosette`、`sword-rosette` 只按短茎、叶心抽叶和外叶展开推演，宽叶草、银边剑叶均未定种。不能由银色叶缘推断叶片厚度或耐旱水平。
- **细叶草与连片草甸**。`tuft` 和 `wind-grass` 分别讲分蘖和单叶再生。OpenStax [植物体与分生组织](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66596/index.cnxml#L33-L36)说明叶基的生长点可支持受损后的伸长。`meadow-wash` 借[匍匐茎的节生根成株](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66609/index.cnxml#L16-L31)示例。不同草地的扩展方式会变。`wind-swath` 展示高草长成后的风浪，风浪属于短时运动。`valley-grass` 依溪谷地形中的细土、岩面与林隙推演覆盖斑块，未推断耐淹时长。
- **谷物和野草的穗**。`golden-ears` 按[绿洲农作物物候表](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201909.00073V1.md#L29-L34)中的小麦出苗、分蘖、拔节、抽穗、灌浆与成熟顺序讲解，未沿用当地月份。`golden-awns` 参考[延河流域植物调查](https://doi.org/10.5846/stxb201510072015)的[长芒草和地下芽记录](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201703.00413V1.md#L65-L72)，示例取多年生具芒禾草，散布单位和成熟时间随物种而异。

[PFAF 数据快照](https://github.com/saulshanabrook/pfaf-data/blob/72a1c519aa9c2e4c57ea0647054f27f5fdba3d5d/data.sqlite) 的 `plants` 表中，多叶羽扇豆 *Lupinus polyphyllus* 为多年生，沿阶草 *Ophiopogon japonicus* 见于低地与山麓湿润的荫处，酢浆草 *Oxalis corniculata* 也见于开阔扰动地。不同地点和原型间暂不套用统一的耐荫、耐旱阈值。[生长预览的公开实现参考和演示范围](asset-growth.md)另记。

### 展叶与秋色

Gilman 和 Watson 的四份树种资料分别记录了生长期的绿色和秋季的颜色。高干羽叶树参考[美洲白蜡的对生复叶和紫、黄秋色](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/fraxinus_americana.txt#L52-L60)。[美国红枫](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/acer_rubrum.txt#L61-L62)有橙、红、黄秋色。[银杏](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/ginkgo_biloba.txt#L64-L65)和[垂枝桦](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/betula_pendula.txt#L54-L55)的秋色为黄。树种资料没有给出这批模型的逐日展叶角度或变色速度。

默认演示把缩短的展叶期接到素材选定的季相。每批叶片先呈嫩绿，随舒展转深绿。秋色版在最后一段过渡到原配色，青绿版维持绿色。真实树木的生长年限和每年重复的季节变化是两个独立变量。选定四季时可以固定形态进度，单独比较季节。未接入当地年历。

### 树木季相参照

以下按北半球温带的春夏秋冬排列。只取生长阶段的先后，具体日期、叶量和颜色过渡速度留给画面调整。季节控制叶、花、果，生长控制树龄，两者分开。落叶后保留已经长成的枝干。

| 素材 | 已核对的材料 | 预览处理与适用范围 |
| --- | --- | --- |
| 落叶松 | [兴安落叶松条目存档](https://github.com/TrainingByPackt/Command-Line-Fundamentals-eLearning/blob/074cc6b2293cd2024f4bcd7c04ec43f1162eea7e/Lesson01/data/pinaceae/larix/gmelinii/data.txt#L42-L50)称针叶秋季转明黄至橙，落后露枝到次春。另见[威斯康星美洲落叶松识别表](https://github.com/fielddaylab/NomenNative/blob/f7aebc2fbc47b929713c453959d13753b81892bc/plants/conifers.csv#L19)，同属另一种也有秋黄、落叶的记录。 | 春天从短枝长出新针，夏绿秋金，冬季露出枝条。兴安落叶松条目是二手资料，不据此设定具体月份。 |
| 山樱 | [关山樱 ST-517](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/prunus_serrulata.txt#L61-L69)为美国园艺资料，描述春季粉花、绿色叶、铜橙或黄色秋叶、落叶性。 | 以春季花簇和嫩叶同框、夏绿、秋橙黄、冬露枝作第一版。只把关山樱作为栽培参照，花叶先后和结实性不能据此推广到野生山樱。 |
| 苹果 | [陕北米脂红富士园研究](https://doi.org/10.13930/j.cnki.cjea.160758)在[春夏到秋季记录](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201711.02351V1.md#L72-L77)中依次涉及萌芽、开花、幼果、膨大和采收。[甘肃泾川苹果园](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201712.01710V1.md#L56)在落叶后调查枝条。 | 结果树春花、夏季小果、入秋果实饱满、采后撤果、冬季露枝。幼树可以只展叶。果色和成熟时间因品种与地区而异。 |
| 栎树 | [北美白栎 ST-541](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/quercus_alba.txt#L16-L20)记载美国较冷地区秋叶可红，部分褐色叶可挂到初冬。 | 参考圆裂叶白栎，秋季转褐，初冬低处稀疏挂少量干叶。留叶量无统一数值，不能推及全部栎属。 |
| 银杏 | [银杏 ST-273](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/ginkgo_biloba.txt#L21-L24)提到秋黄后叶子很快落下，[性状表](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/ginkgo_biloba.txt#L62-L70)记录落叶性、叶绿秋黄、春季生殖结构不显眼。 | 扇叶春展、夏绿、秋季集中转黄，冬季清空树冠。春季无需显眼花团。 |
| 常绿松杉 | 美国园艺资料中的[北美乔松 ST-473](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/pinus_strobus.txt#L61-L65)与[挪威云杉 ST-448](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/picea_abies.txt#L53-L57)均常绿，无显著秋色变化。[威斯康星香脂冷杉识别记录](https://github.com/fielddaylab/NomenNative/blob/f7aebc2fbc47b929713c453959d13753b81892bc/plants/conifers.csv#L2)也写明常绿。 | 冬天保留主体针叶和冠形，春梢可略亮。常绿不等于单根针叶永久保留，冬季的叶量比例和明暗变化只是表现选择。 |

ST 编号均指 Gilman 和 Watson 为佛罗里达大学 IFAS 撰写的树木资料，链接为公开转录。跨区域只借用定性特征，未按这些资料设定统一物候日历。

### 落叶松冬季枝形

**枝条可以向上弯，现有资料不支持把每层侧枝都画成先下坠、再从中点陡折上扬的倒钩。** 冬季针叶脱落，原来被叶簇遮住的枝形变得醒目。不能从一张冬景图推断同一枝条入冬后突然弯折。

- 本库参照的兴安落叶松 *Larix gmelinii*，[旧百科文字存档第 42–50 行](https://github.com/TrainingByPackt/Command-Line-Fundamentals-eLearning/blob/074cc6b2293cd2024f4bcd7c04ec43f1162eea7e/Lesson01/data/pinaceae/larix/gmelinii/data.txt#L42-L50)描述宽圆锥形树冠，“both the main branches and the side branches are level, the side branches only rarely drooping”。即主枝与侧枝总体平展，侧枝偶有下垂。该资料是二手定性描述，没有角度或按树龄分组的样本，也没有规定枝尖一律朝哪个方向。
- A. B. Brooks，西弗吉尼亚大学农业试验站 [Bulletin 175《West Virginia Trees》1920 年版本信息](https://github.com/GITenberg/West-Virginia-Trees_53433/blob/b44b2f5a73858f428e6de2e7891a13b7b39620ca/53433-0.txt#L36-L69)及[美洲落叶松 *Larix laricina* 条目](https://github.com/GITenberg/West-Virginia-Trees_53433/blob/b44b2f5a73858f428e6de2e7891a13b7b39620ca/53433-0.txt#L1965-L1974)描述“numerous slender, upward-curving branches”。这支持同属树种可有向上弯曲的细长枝，不说明先下垂再急转，也不能直接外推兴安落叶松的弯度。
- [威斯康星 Field Day Lab 树种识别表第 20 行](https://github.com/fielddaylab/NomenNative/blob/f7aebc2fbc47b929713c453959d13753b81892bc/plants/conifers.csv#L20)记录欧洲落叶松 *Larix decidua* 幼时圆锥形，随龄可变得不规则或长圆。这是同属另一种的整体冠形描述，不能当作兴安落叶松幼树、成树的逐枝角度测量。

`tree.larch` 和 `tree.larch-ink` 在[林地生成器](../presets/风格化的树/forest.js)里先给整根侧枝一个伸展方向，再沿枝轴做小幅偏移。下部以横展为主，保留少量下倾或微翘的末梢。上部适度上扬。从长枝上分出细侧枝，沿实际枝段生长。枯季只去掉叶群，保留同一套枝干。

旧版（605837c）在每根侧枝中段下压，末端又抬高。默认种子 288 的放射针簇版中，39 根侧枝全部先降后升。按枝段的高差与水平伸长计算仰角，两段仰角差的绝对值中位数约为 59°。调整后同一种子下有 13 根轻微先降后升，全体仰角差中位数约为 4°。这些数值用于对照模型，未查到兴安落叶松按树龄、冠层分组的实测分枝角或回翘比例。

### 林下草本、林缘灌丛与田埂的季相

这 12 款以北半球温带为展示情境。进度决定已长成哪些器官，季节决定这些器官在当季能否展开、开花或保留。小苗切到花季仍需先抽茎。默认模式保留素材原有的生长演示。固定四季只展示代表性外观，未输入气温、日长、霜期或土壤含水量，不能预报某地的开花日期。以下 ID 省略 `plant.`。

- `lupine` 参考[多叶羽扇豆的 RHS 花期资料整理](https://github.com/brunopaiva15/plant/blob/67cb80893bcf5c17ac99eec70a62ec9f2bd100cc/tools/rhs_care/bloom.json#L3536-L3553)与[华盛顿州西部花期表](https://github.com/helicopterrun/Native_Plants/blob/26c12a40159f7e062f55510318c3407119cfb5e7/README.md#L64-L66)，均列夏季 6 至 8 月。春末只见花蕾，夏季花序从下往上展开，秋季保留褪色的秆。未绘制豆荚。`aster` 按[野菊形态资料](https://github.com/kriby2/ctm_kg/blob/0e94d15cafd616bf1c981a885fbf2e61dc76f342/__001__clawler/中药/野菊花.txt#L13-L15)所列 9 至 10 月取秋花。春季短茎，夏末现蕾，入冬后留残秆。两个英文美术名均不足以鉴定物种，未假设修剪后的二次开花。
- `fern` 采用[春展叶、秋冬落叶的蕨类园艺示例](https://github.com/toursodis/DS_proj/blob/da776fe85a25e07c4e9dcaf90029ea5a3c1525df/data/document_31966.txt#L2-L4)，冬季可见低伏的褐色残叶。常绿蕨的节律会不同。`tuft` 借科尔沁北部[羊草、冰草固定样方](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201909.00032V1.md#L73)的返青与枯黄顺序，冬留一部分枯叶。`sorrel` 和 `rosette` 仅推演凉季叶丛变疏、叶位降低，莲座保留较多基生叶。未确认当地越冬方式。
- `ribbon-grass` 和 `sword-rosette` 分别借[沿阶草类](https://github.com/toursodis/DS_proj/blob/da776fe85a25e07c4e9dcaf90029ea5a3c1525df/data/document_45164.txt#L2-L3)及[常绿剑形莲座](https://github.com/toursodis/DS_proj/blob/da776fe85a25e07c4e9dcaf90029ea5a3c1525df/data/document_4640.txt#L2)的形态。冬季保留叶心，先让较老的外叶和叶尖褪色。园艺网页语料只提供外观类比，未据此认定原型为某种丝兰或推断其耐寒性。
- `copper-bush` 借[落叶灌木风箱果的篱植案例](https://github.com/nordsyslimited/sandwichhedges.co.uk/blob/a65ef57bc5b915e02c86bf54b7254a55045e04c0/how-to/physocarpus-hedge-care.html#L101)展示冬季枝架。`lime-mound`、`shade-spray`、`hedgerow` 依次按部分保叶、较多保叶、冬季透枝的假设示意。仅改变叶片的留存、舒展与色泽，木质枝条仍保留原来的年龄与连接。未从照片断言落叶性或棕色成因。

依据 [UCL 物候讲义中的衰老与落叶](https://github.com/UCL-EO/geog0113/blob/1d592a2eb58cc2d39402c69fff489073513a751a/docs/phenology.rst#L73-L87)，保留枯叶与直接落叶有不同视觉结果。这里只取不同物候事件受独立条件约束的思路，用四季选项控制显示。叶片留存比例、花蕾大小、残秆高度和色阶均为美术参数。

### 禾草季相依据

- 金穗长草甸以甘肃陇东冬小麦为例。贾建英等《修订后水分盈亏指数在甘肃省冬小麦干旱监测中的应用》[表 1](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-202011.00104V1.md#L25-L34)记录区域平均发育期，9 月下旬播种，11 月中旬越冬，翌年 3 月上旬返青、4 月中旬拔节、5 月中旬开花，7 月上旬成熟。固定季节约束这一季最多可见的阶段，秋季出苗，冬季保留矮小分蘖，春季返青、拔节至抽穗，夏季才会灌浆转黄。各季同一进度代表同一滑条位置，不能当成同一日龄的观测。
- 金芒野草及其余四种草地借科尔沁北部温带禾草的季节节律。高亚敏《气候因素对科尔沁草地北部牧草生长发育的影响》用[固定样方](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201909.00032V1.md#L27)观察，[羊草与冰草](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201909.00032V1.md#L73)多在 4 月返青，5 月下旬至 6 月上旬抽穗，7 月下旬至 8 月上旬成熟，9 月枯黄。这里只借春季返青、夏季展叶抽穗、秋季枯黄的顺序。冬季留有疏落倒伏的枯秆属于形态推演，素材未鉴定为上述物种。
- 参考 APSIM Next Generation [小麦物候](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/Resources/Wheat.json#L785-L1053)和[分阶段进度](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/PMF/Phenology/Phases/GenericPhase.cs)，穗轴伸展、籽粒伸长、灌浆与转黄分开推进。[AgPasture 牧草模型](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/AgPasture/PastureSpecies.cs#L127-L140)分别计算绿色和包含枯叶在内的总覆盖。展示中分别改变叶色与保留的草层高度、宽度和覆盖，秋冬仍有植株。所有数值是美术参数，不估算积温、日期、产量或管理效应。

## 从展叶到枯立的树木动画依据

以下链接为实际查阅的 GitHub 固定版本。源码仅用来对照过程和变量，本库独立实现。物候按季节变化，木质结构随树龄和持续压力变化，单片叶的空中运动按秒变化。

### 褪绿、离层与挂枝

- [OpenStax Biology 植物激素段落](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66601/index.cnxml#L92) 提到衰老叶片产生乙烯，原文 “Ethylene also triggers leaf and fruit abscission”。[Planteome 植物本体 PO:0000146](https://github.com/Planteome/plant-trait-ontology/blob/79b37249c6d0697882a1351c991b7a40fe558645/imports/po_import.obo#L416-L421) 的离区包含 “a separation layer … and a protective layer”。可先表现仍连在枝上的叶片渐变色，再从叶柄着生处脱开。乙烯参与调节，不能单凭颜色判定哪天掉叶。
- CREAF 的 [medfate 物候分类](https://github.com/emf-creaf/medfatebook/blob/7ba4e592aab482cec16e9d8a21c06cbaa85c5047/04-PhenologyLight.Rmd#L13-L24) 区分冬季落叶、宿叶与常绿换叶，[秋季衰老与脱落](https://github.com/emf-creaf/medfatebook/blob/7ba4e592aab482cec16e9d8a21c06cbaa85c5047/04-PhenologyLight.Rmd#L61-L79) 描述温度、日长累积，褪绿和离区分离，继而 “still attached to branches but ready to be detached by wind action”。[计算衰老进度](https://github.com/emf-creaf/medfate/blob/804250dc19c00bf4e30e21461149cb2b2ff89ab6/src/phenology_c.cpp#L48-L74) 与 [待落叶转入地表凋落物](https://github.com/emf-creaf/medfate/blob/804250dc19c00bf4e30e21461149cb2b2ff89ab6/src/phenology_c.cpp#L132-L172) 分开。冬季宿叶型推迟至新叶展开时脱落，风速加快待落叶量的指数衰减。常绿型也会更替老叶。
- [medfate 许可](https://github.com/emf-creaf/medfate/blob/804250dc19c00bf4e30e21461149cb2b2ff89ab6/DESCRIPTION#L26) 为 GPL ≥2 或 LGPL ≥3。该地中海森林模型以日为单位处理群组叶面积，公式不能逐帧套用。树种、地域和年份都会改变物候。可让同冠各簇错峰成熟，风优先带走待落叶，避免整冠瞬间清空。冬季无叶的活树下年仍可萌发。

### 离枝、飘落、停下

- Andersen、Pesavento 和 Wang 的 [2005 年流体实验研究组说明镜像](https://github.com/kengomatsuo/undirect/blob/eb5aea5ba11e7a14018633c702cd8d7674b599a4/docs/research/paper-in-wind-src/cornell-falling-paper.html#L49-L55) 记录 “periodic fluttering (side to side oscillations)” 和 “periodic tumbling (rotation and sideways drift)”。[论文 DOI](https://doi.org/10.1017/S002211200500594X)。实验为水中刚性薄板，能提示几种运动形态，无法标定空气中真实叶片的摆幅、速度或翻转比例。
- Pocky-l/rustling-leaves [MIT 许可](https://github.com/Pocky-l/rustling-leaves/blob/4fc0e15d99e586ebe617f86d9be29e550cc5ccc4/LICENSE#L1-L21)。[飞行计算](https://github.com/Pocky-l/rustling-leaves/blob/4fc0e15d99e586ebe617f86d9be29e550cc5ccc4/common/src/main/java/com/pockyl/rustling_leaves/sim/LeafSimulation.java#L498-L553) 取局部气流与叶速之差，按相对速度大小、姿态和叶重调节阻力，叠加重力，并让倾角跟随摆动。[落地与堆积](https://github.com/Pocky-l/rustling-leaves/blob/4fc0e15d99e586ebe617f86d9be29e550cc5ccc4/common/src/main/java/com/pockyl/rustling_leaves/sim/LeafSimulation.java#L780-L796) 让旋转逐渐停止，保留落点与朝向。[地面滑动](https://github.com/Pocky-l/rustling-leaves/blob/4fc0e15d99e586ebe617f86d9be29e550cc5ccc4/common/src/main/java/com/pockyl/rustling_leaves/sim/LeafSimulation.java#L882-L909) 引入摩擦。此为游戏中的近似，数值按其自身步长调节。

[Rustling Leaves 的森林、湖岸动图](https://github.com/Pocky-l/rustling-leaves#readme)中，风带走局部叶片，近景叶翻面时变成窄线，岸上仍有大片草色。该效果能提供运动参照，不能据此判断树种或何时落叶。另查了两份动画源码，未直接使用代码和贴图。

- [Godot 风吹落叶着色器](https://github.com/profesorshader/shader-wind-driven-falling-leaves-petals-feathers/blob/4b71810048bd86a9292b5b44b2cad0c7dd5d7956/shaders/falling-leaves.gdshader#L178-L233)按共享风速和各片前进速度调节翻转。采用 [MIT 许可](https://github.com/profesorshader/shader-wind-driven-falling-leaves-petals-feathers/blob/4b71810048bd86a9292b5b44b2cad0c7dd5d7956/LICENSE)。这里需要留下一些积叶，不能让所有叶片按固定寿命淡出。
- [A Tree Through the Seasons 的分批转色与地形落点](https://github.com/jmgrd98/a-tree-through-the-seasons/blob/0d9a4f2ccee38269258f7011d1f8b5712cda2810/src/tree.js#L232-L251)独立于[空中的横摆与触地姿态](https://github.com/jmgrd98/a-tree-through-the-seasons/blob/0d9a4f2ccee38269258f7011d1f8b5712cda2810/src/shaders.js#L42-L86)。该示例只跟踪约 11% 的飞行轨迹，未核实源码许可。近景使用各自的笔触密度决定飞行数量。

本库用解析位移在单株平面上演示重力、阻力、风漂与侧摆。用原始挂点和松脱时刻确定相邻小枝共同遇到的阵风，再给每片叶子独立的翻转节奏。离枝的落叶松针簇缩窄，阔叶保留较宽的翻面。落地前收住横摆，保留部分地表落叶。未采用游戏的积分参数和地形碰撞逻辑。

### 老化、光照、风损与死亡

- 美国森林资源清查 FIA 的 [树冠枯梢定义镜像](https://github.com/lowfloor-data/pyfia/blob/54ee686c17c8c67bb02fccb1f7ae00991e54be89/reference/fia_handbook/fia_section_3_1_tree.md#L704-L708) 看 “recent dead material in the upper and outer portion”，此处记录胸径或根颈径至少 5 英寸的活树。[幼树分级](https://github.com/lowfloor-data/pyfia/blob/54ee686c17c8c67bb02fccb1f7ae00991e54be89/reference/fia_handbook/fia_section_3_1_tree.md#L667) 明确排除正常遮阴导致的枯枝。建议把内下层受阴疏枝与上外冠局部退梢区分开，保留不对称存活的枝冠。调查指标不是所有老树必经的衰亡顺序。
- iLand [个体的光竞争](https://github.com/edfm-tum/iland-model/blob/48a41fcdd37f8cbb35207754cbf1a972eb865d22/docs/wiki/competition-for-light.qmd#L5) 以截获辐射影响初级生产，[基础死亡模型](https://github.com/edfm-tum/iland-model/blob/48a41fcdd37f8cbb35207754cbf1a972eb865d22/docs/wiki/base-mortality.qmd#L35-L41) 把碳收支当作压力的代理指标，[渐进衰退](https://github.com/edfm-tum/iland-model/blob/48a41fcdd37f8cbb35207754cbf1a972eb865d22/docs/wiki/base-mortality.qmd#L69) 将叶面积和储备下降与持续压力关联。光照改变可以即时改变画面明暗，生长受抑和退枝应依赖长期条件。高龄本身不指定死亡时刻。
- iLand [邻木遮护](https://github.com/edfm-tum/iland-model/blob/48a41fcdd37f8cbb35207754cbf1a972eb865d22/docs/wiki/wind-disturbance.qmd#L134-L156) 描述疏伐后受光提高、遮风减弱，[风害判别](https://github.com/edfm-tum/iland-model/blob/48a41fcdd37f8cbb35207754cbf1a972eb865d22/docs/wiki/wind-disturbance.qmd#L167) 分开计算连根倾倒和折干。在动画里普通风先动细枝和叶片，强风损伤单列事件。庇护作用是林分尺度假设，不能从单株亮度直接推断风害。
- iLand [自然死与采伐分流源码](https://github.com/edfm-tum/iland-model/blob/48a41fcdd37f8cbb35207754cbf1a972eb865d22/src/core/snag.cpp#L541-L559) 和 [GPL-3.0-or-later 许可](https://github.com/edfm-tum/iland-model/blob/48a41fcdd37f8cbb35207754cbf1a972eb865d22/src/core/snag.cpp#L6-L9)。自然死保留木质残体，采伐可按比例移走木材，留下剩材。[枯立木建模](https://github.com/edfm-tum/iland-model/blob/48a41fcdd37f8cbb35207754cbf1a972eb865d22/docs/wiki/snag-dynamics.qmd#L14) 将叶片转入凋落物，枯立干向倒木的转移受 [树种和分解气候](https://github.com/edfm-tum/iland-model/blob/48a41fcdd37f8cbb35207754cbf1a972eb865d22/docs/wiki/snag-dynamics.qmd#L39-L42) 影响。林分碳库按年核算，无逐枝动画。可让自然渐衰的树停止萌叶，逐步失枝、枯立，再折损或倒伏。人工砍伐另设切口、树桩和倒干过程。风倒也可能发生在活树，不能把所有死亡都表现成伐倒。

### 草本、林缘与田埂植株的衰老和残体

这 12 款把植株年龄、季节和生命末期分开。冬季有些植物休眠，有些常绿，过了冬仍可返青。生命末期则逐渐失绿、萎蔫和脱落，进度走到终点后，切换季节也不会再长出嫩叶或鲜花。多年生植物的一轮花谢或一季枯叶不代表整株死亡。死亡在这里是独立指定的情境，未用季节推断寿命。

- [叶片衰老研究的背景说明](https://github.com/vgupta123/sumpubmed/blob/c190db237ba5b8c01efd247e45d13cf0c8162842/text/text_341.txt#L1-L4)指出叶绿素降解伴随着绿色消退。[桂竹香属花朵的观察记录](https://github.com/vgupta123/sumpubmed/blob/c190db237ba5b8c01efd247e45d13cf0c8162842/text/text_10053.txt#L17-L19)区分了花瓣变暗、变软、卷垂和脱落。两处为公开论文文本语料，只借外观顺序。金色野菊的花头错开凋谢，羽扇豆按开花先后从花序下部开始，最后保留倾斜的枯秆。未假设两种野花具有与桂竹香相同的生理机制或凋谢时长。
- [ORNL DAAC 草地生物量资料](https://doi.org/10.3334/ORNLDAAC/654)的[数据说明](https://github.com/opengeos/NASA-CMR-STAC/blob/48fda842c0c6fee9de14a5361aec16df719c8c04/datasets/NPP_Grassland_31_654_2.json#L5)把地上活体、立枯物和地表凋落物分列。参考 [APSIM GenericOrgan 将衰老组织转入枯死部分](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/PMF/Organs/GenericOrgan.cs#L417-L441)及[随后单独处理脱落](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/PMF/Organs/GenericOrgan.cs#L532-L541)的做法，把褪色、姿态松垂和脱离枝条分开推进。细叶草留下较多立枯叶，蕨与低矮草本贴近土面，垂带草失去叶弓，银边剑叶的叶心相对挺立，三款林缘灌木与田埂保留木质骨架。
- 季节间按器官连续过渡，叶片沿用同一批序，花苞、花瓣和花盘分别展开或收拢。所有批次和保留比例是视觉参数。未模拟枯落物的落地、分解、种子、地下根茎或真实死亡原因，未设定具体年龄和日数。

### 禾草的一生与季相过渡

- 文海燕等《黄土高原典型草原优势植物凋落物分解及养分释放对氮添加的响应》[论文](https://doi.org/10.5846/stxb201511112280)的[取样方法](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201704.00159V1.md#L44)记载，研究者于 12 月从 30 个处理小区收集了长芒草和阿尔泰狗娃花的立枯物。由此保留部分站立枯秆，不能据该试验推定自然倒伏比例或发生日期。
- APSIM Next Generation 的 [AgPasture](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/AgPasture/PastureSpecies.cs#L3365-L3387) 区分组织周转与枯死组织脱落，[地表残体模型](https://github.com/APSIMInitiative/ApsimX/blob/cdc0e430b173c1421a071d729129294367ef3cf4/Models/Surface/SurfOrganicMatterType.cs#L25-L32)另记直立与平卧残体。本次借用这种区分。草叶先失绿变干，草层随后变薄，茎秆以根部为支点向侧面弯倒。枯草仍遮住部分土面。
- 沿用《禾草季相依据》的陇东冬小麦和科尔沁北部温带草地参照。物候阶段、季节与衰老可分别调整。切季时从源季相向目标季相平滑插值，包含可见发育进度、叶色、穗色、草高、展幅和覆盖度。自动季相取当前年龄对应的原色。
- 一年生小麦按未收割的自然衰枯表现。多年生草甸演示的是这一茬地上茎叶枯死，地下根茎是否存活、翌年是否返青未作判定。弯曲角度、颜色和过渡长短均为视觉推演，未模拟气象、产量或分解速率。

## 森径表根与林下季相

树脚仅画出土面以上的根张、外露侧根和少量分支。接点、粗细和范围随原主干变化，沿局部坡面缓弯、变细并入土。受土层、缺氧、侵蚀和邻株影响，露根不能直接当作地下根系深度的量尺。

| 森径原型 | 查阅的生态依据 | 画面处理与限度 |
|---|---|---|
| 红枫 | [Gilman 和 Watson 的红花槭资料转录](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/acer_rubrum.txt#L128-L134)提及地表大根。 | 以红花槭作近缘参照，主根肩较宽，可见侧向分叉。无法仅凭红叶判定森径红枫的种。 |
| 栎树 | [白栎的根张](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/quercus_alba.txt#L9-L17)与[排水良好土壤中的深根](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/quercus_alba.txt#L113-L117)。 | 树基宽，外露侧根收得较早。以白栎为例，未测量森径土壤或推算主根长度。 |
| 云杉、冷杉 | [挪威云杉](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/picea_abies.txt#L16-L20)浅层细根多，[美国农业部香脂冷杉资料转录](https://github.com/ae86zhizhi/crawlPDF/blob/be3d4564820e7d593c1fa8e9c942bee19e9b0f56/crawlPDF/texts/fs_ABBA.txt#L27-L37)也描述浅根。 | 云杉用多条较细的贴坡根，冷杉稍短。蓝杉与黑松没有直接套用挪威云杉的分枝数。 |
| 其他林木、草本 | [草本基部居间分生组织](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66596/index.cnxml#L83)可作为禾草基部持续伸长的依据。 | 白桦、山樱、银杏、圆柏、蓝杉、黑松和落叶松的露根长度、方向与分枝概率是造型推演。林下按草、蕨、莲座叶与酢浆草区分伸长和留叶，未拟合具体种群的季节高度。 |

实现参考只借鉴思路。阅读 [CPlantBox 的根方向候选](https://github.com/Plant-Root-Soil-Interactions-Modelling/CPlantBox/blob/113259d9ae38fdb7332c018550cfbdbd4deb1d6e/src/structural/tropism.cpp#L113-L158)（GPL v3）后，以前一段为出发方向，逐段检查边界。森径直接采样现有坡高，没有移植地下向性求解。[Three.js r180 表面采样](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/math/MeshSurfaceSampler.js#L95-L130)和[局部贴花空间](https://github.com/mrdoob/three.js/blob/r180/examples/jsm/geometries/DecalGeometry.js#L52-L79)（MIT）帮助区分地面分布与朝向，单株采用局部坐标里的程序笔触，场景用坡面法线定向落叶。[GodotGrass 的草叶着色器](https://github.com/2Retr0/GodotGrass/blob/3785bec8e2567f57faf3b9a6c0e617af710d090a/assets/shaders/spatial/grass.gdshader#L57-L98)（MIT）把叶幅、弯曲和长度分开。这里保留林地的笔刷、根点与共享光照，按季节插值叶片尺寸。

### 林下枯落层

[OpenStax 的温带林和针叶林概述](https://github.com/openstax/osbooks-biology-bundle/blob/b015417337900ae8d3a6cce8df5cfedec673ed4d/modules/m66420/index.cnxml#L90-L96)描述了林地枯落层及针叶缓慢分解的情况。[马尾松凋落松针研究](https://doi.org/10.5846/stxb201609211906)在贵州龙里林场对三个林分密度连续观察 12 个月，记录到年内不同落针高峰。因此松杉下全年留有薄层旧针，不沿用马尾松的具体月份。[ORNL DAAC 草地数据](https://doi.org/10.3334/ORNLDAAC/654)区分活体、立枯和地表凋落物。森林里分别处理未完全枯去的植被、短秆和倒伏草束，没有套用草地样方的生物量。

叶片剪影参考同一组树种资料的[红花槭](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/acer_rubrum.txt#L54-L62)、[银杏](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/ginkgo_biloba.txt#L57-L65)、[垂枝桦](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/betula_pendula.txt#L47-L55)、[白栎](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/quercus_alba.txt#L50-L58)。在路肩和冠下，用掌裂红叶、金黄扇叶、短卵叶和圆裂褐叶分别成簇。眼高看叶面的透视很窄，笔触刻意放大。转色时序、草茎弯曲、积叶范围、路心踩踏和覆盖量都是这片示范林的画面参数。

阅读 [Three.js TerrainGenerator](https://github.com/mrdoob/three.js/blob/9f75186752b0f456519e854f49f326e368bfa956/examples/jsm/generators/TerrainGenerator.js#L425-L452) 和 [Tidewater Terrain](https://github.com/dgreenheck/tidewater/blob/4811ba48d795197de5621985f404e765c0b7c0ef/src/world/Terrain.js#L458-L473)（均为 MIT）后，借鉴枯草与褐色地表成片分布、远处并入大色块的思路。这里用固定种子的叶簇和路肩曲线控制聚集方向，复用林地原本的笔触图集与太阳。单株参考 [Three.js r180 CanvasTexture](https://github.com/mrdoob/three.js/blob/r180/src/textures/CanvasTexture.js#L26-L39)（MIT），贴图在创建素材时画一次，季节切换只调通道权重。

### 秋日森径的落叶来源与草丛倒向

[Fanin 等在松桦纯林和混交林的观测](https://doi.org/10.1016/j.foreco.2025.122827)按来源区分凋落量。[茂兰喀斯特森林的地形研究](https://github.com/DreamBlooms/ChinaXiv-201601-to-202209/blob/b13a740d2705c884af43414b8399202fbc996858/md/ChinaXiv-201908.00084V1.md#L128-L132)讨论坡地冲刷与洼地积聚。[徐霞等的草地风速综述](https://doi.org/10.5846/stxb201606161164)提到强风可使草本倒伏。这里借鉴来源混合、地形再分配和局部成丛倒伏，把原草根、朝向和坡面共同作为依据。没有模拟地表径流、风折或落定后的二次搬运。2.85 米的取样上限、针叶较短的飘移距离、路面踩踏和倒向变化幅度都是演示参数。

参考 UF/IFAS 树种资料存档的[观赏樱](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/prunus_serrulata.txt#L56-L64)、[垂枝桦](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/betula_pendula.txt#L47-L55)和[白栎](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/quercus_alba.txt#L16-L20)，用近缘树种的秋色范围区分山樱的铜橙、白桦的黄和栎树的红褐。山樱的粉色只在春花阶段出现。常绿树的枯针统一老化为土褐色，参照[黑松](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/inus_thunbergiana.txt#L8-L14)、[挪威云杉](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/picea_abies.txt#L49-L57)和[圆柏](https://github.com/njhaus/find-me-trees2/blob/2a7412b84c59bc5dd40701a1997a52370644879f/server/data/raw/juniperus_chininsis.txt#L46-L53)区分成对长针、短针与鳞叶。这些是风格化林地的形态参照，未鉴定具体栽培品种。

- [EcoLearn，EcoSynth 草地覆盖](https://github.com/jgain/EcoLearn/blob/eb0e3a3ffd68d7196bd697861b3423ba972f9bb9/EcoSynth/viewer/grass.cpp#L145-L176)（GPL-3.0-or-later）使用树冠范围和物种属性影响林下覆盖。森径直接从模型的挂点取样，按飘落终点建立空间索引，在相邻冠幅相交处按距离和局部密度选一棵来源树，保留各自笔刷。仅借鉴思路。
- [ObjectTalk 的草丛着色器](https://github.com/goossens/ObjectTalk/blob/743dac6e3f0f260ec022559af69a3b5ffd7085d0/shaders/grass/common.glsl#L95-L132)（MIT）将主风向和单丛偏转分开。这里地表枯秆按丛弯曲后固定在坡面，不再逐帧计算风摆。
- [Three.js r180 纹理上传](https://github.com/mrdoob/three.js/blob/r180/src/renderers/webgl/WebGLTextures.js#L878-L879)（MIT）用于核对画布行方向和预乘透明度。叶堆在建场时从树冠图集重取剪影，着色器再赋予该树种的秋色和枯化程度。

## 巨木溪谷的松根和林下群落

- `tree.black-pine-ink` 沿用日本黑松 *Pinus thunbergii*。关于向阳、排水良好的砂土或壤土，参考 [Thunderhead 栽培品种资料对 RHS 的转述](https://github.com/plantcards-app/Timber/blob/634d2da64f62e8b1eb78ab24892dcc21324c3a73/data/held-photos/2026-11-05/entry-0.json#L26)。[辐射松笔记](https://github.com/busterbenson/notes/blob/49e4d4f928eeac682caa9f778cefb4e069aeb8aa/archive/trees/trees/pinaceae.monterey-pine.yml#L232)只作同属侧根铺展的形态参考。未核实原始研究，不能据此推定黑松的根深、根幅或年龄。`tree.windswept-pine` 保留横枝崖松原型，种未定。
- 根颈与主干相接，外侧逐渐收细并没入支撑面。参考 [ProcThreeTree 的地表选路](https://github.com/SamG-Coder/ProcThreeTree/blob/bbe13c79278018be4f96082447a7b3b89479cad7/src/root-growth.js#L109-L145)（bbe13c7，[MIT](https://github.com/SamG-Coder/ProcThreeTree/blob/bbe13c79278018be4f96082447a7b3b89479cad7/LICENSE)）。溪谷保留原画骨架的水平走向，按每株实际坡面与岩台调整高度，各级网格共用相同落点。未引入其代码。根尖中心藏入表面的深度取末端半径加 5 厘米，背坡高岩下再加至多 13 厘米是消除悬空的画面余量，不推断实体岩石可被穿透或地下根系的真实深度。
- [蕨类园艺资料](https://github.com/toursodis/DS_proj/blob/da776fe85a25e07c4e9dcaf90029ea5a3c1525df/data/document_31966.txt#L2-L5)提供湿润、遮阴的生境参考。以 `plant.fern` 表现湿阴凹地，`plant.sorrel` 表现林下低矮地被，`plant.tuft` 留在较开阔的林缘和岸坡。均按生活型选材，未鉴定野生种。用树冠覆盖、溪岸高差、微地形和根间积土估计适生位置，避开常水位、通行带和木石占地。枯巨木根间有庇护，树冠遮阴另算。阈值和密度为构图参数，拖动光源只改变受光。
- 横枝崖松单株保留六个不等粗的根张，其中三条从主根截面分出较细的侧根。根颈底面与地面齐平，幼株期以同一根颈为中心伸展。轮廓取自风口岩松的画面设计，分叉数量、转折点和斜伸方向不作为树种鉴定依据。长枝上的松针归并为层层错开的短枝簇，针束仅在末端点出。沿用林间集的长枝骨架与干笔，横向笔触的形状来自原画风格，未模拟逐针分生或长期风损。

## 白墙巷口的红叶树

- `tree.maple-ink` 复用掌裂叶笔刷。原画可见曲干分叉、向巷内横伸的红橙色树冠和铺地上的落叶。叶序与果实无法辨认，暂借鸡爪槭 *Acer palmatum* 的栽培成树作造型参照。森径里红枫的其他候选和城市冠幅样本见[同一高度段的树冠](#同一高度段的树冠)。
- [北卡州立大学推广资料](https://plants.ces.ncsu.edu/plants/acer-palmatum/)列出株高约 4.6–7.6 米、冠宽约 3.0–7.6 米，单叶对生，长约 5–13 厘米，掌状 5–9 裂。这些是园艺参考范围，资料未列样本量。植株生长较慢至中等，宜疏荫、土壤均匀湿润且排水良好，干风与强光可能造成焦叶。原画所在地、根域水土和邻株竞争均待核。
- [佛罗里达大学推广资料 ST023](https://ask.ifas.ufl.edu/publication/ST023/pdf)记有多干、圆形或杯形树冠和下垂枝，庭院栽培可修去低枝供行人通行。巷树的主枝分层探出，细梢留空。干身转折、偏冠与枝下净空按画面推演，无法据此推定树龄或修剪史。此处取橙红秋色，品种间春夏叶色也有差别。幼株分叉时间、当地萌芽落叶日期和衰亡进程沿用素材库的演示假设。
- 查阅 [EZ-Tree 的子枝挂点](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/tree.js#L468-L517)和[叶片挂点](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/tree.js#L563-L605)（dcf309b，[MIT](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/LICENSE)）。借鉴沿母枝分段定位侧枝与叶簇的思路，巷树按原画安排主枝方向，保留林间集的叶形和受光。未引入外部代码。

## 青瓦雨巷的春树与苔痕

- 「青瓦雨巷」`jade-alley` 的两段巷道复用 `tree.maple-ink`。院门前选疏枝探巷（`courtyard: 2`），院门后选倚墙曲干（`courtyard: 1`）。春景原画无法鉴定树种。[中科院植物所](https://ib.cas.cn/2019gb/kepu/yuandi/201310/t20131026_3963121.html)记载鸡爪槭生于低海拔林边或疏林，树皮深灰、小枝细瘦，叶径 7–10 厘米，常有 7 裂。庭院树沿用上节的外展枝和掌裂叶簇，偏冠幅度与疏密取自构图。
- [南京中山植物园访谈](https://www.jib.ac.cn/article/70/198.html)和 [RHS 季相表](https://www.rhs.org.uk/plants/225/acer-palmatum/details)支持春夏绿叶、秋转黄橙至红、落叶越冬的表现。固定成年枝架，春季嫩叶陆续展开，夏季加深，秋季分批转色离枝，冬季露枝，次春从枝上再萌。各批次时长、色阶和留叶量为演示参数，未拟合当地物候。
- [扬州何园调查](https://nldxb.njfu.edu.cn/CN/10.12302/j.issn.1000-2006.202603008)在 15 处建筑立面和屋顶边缘记录到 12 种苔藓，暗湿、通风差处生长更旺。[南京 11 座公园的 64 个样地](https://zlxb.zafu.edu.cn/article/doi/10.11833/j.issn.2095-0756.2019.03.008)显示地面苔藓分布与湿度和人为干扰密切相关。由此推演墙脚、瓦缝和少踩踏的石缝间断积苔，路心留出通行带。未确定苔藓种类或覆盖率。
- 阅读 [ArborGen 的叶片展开与离枝](https://github.com/nifets/ArborGen/blob/f303ef6bb3ad32ceb328d7d201c201669cb91781/tree_gen.py#L439-L475)（f303ef6，[GPL v3](https://github.com/nifets/ArborGen/blob/f303ef6bb3ad32ceb328d7d201c201669cb91781/LICENSE)），借鉴分别控制展叶、叶绿素衰减和延迟脱落的思路。这里复用林间集的枝叶挂点，按种子错开各簇的季相，未引入外部代码。

### 鸡爪槭的冬芽和枝序

- **冬态**　[弗吉尼亚理工大学](https://dendro.cnre.vt.edu/DENDROLOGY/syllabus/factsheet.cfm?ID=272)记载鸡爪槭 *Acer palmatum* 小枝纤细、无毛，芽呈宽圆锥形。[伊利诺伊大学](https://woodyplants.nres.uiuc.edu/plant/acepa20)描述枝端的芽常成对，长约 1/8 英寸（约 3.2 毫米）。[三河植物观察](https://mikawanoyasou.org/data/irohamomiji.htm)将这两个芽称为假顶芽，指出通常缺少真顶芽。[市民之森的冬芽观察](http://www.st.rim.or.jp/~naganuma/araisawa/fuyume.html)也可见枝中部对生的侧芽。芽的位置可供布枝参考，无法由此断定每对芽都长成等长的枝条。
- **延长与分枝**　[Critchfield，1971](https://www.fs.usda.gov/psw/publications/critchfield/psw_1971_critchfield001.pdf)对槭属的比较中，鸡爪槭所在的 *Acer* sect. *Palmata* 没有截然分开的长、短枝类型。[Funnell 等，2015](https://www.actahort.org/books/1104/1104_22.htm)对六个日本枫栽培品种进行单主梢栽培试验，观察到当季侧枝的疏密和位置因品种而异。‘Sango Kaku’有两段分枝密集区，‘Orangeola’主要在母枝基部出侧枝。摘要未列样本株数，不能据此推算巷中成树的节距、分枝角或萌芽率。
- **造型推演**　为 `tree.maple-ink` 的两种庭院树形安排裸枝时，可让一支承接母枝走势，另一支侧出，也可留出没有分枝的节段。相邻节之间有长有短，侧梢渐细，弯曲分散到连续数节。共用算法检查挂点是否在母枝上、同一节是否挤出过多枝梢、出枝后是否立刻折返。保留自然下垂和老干转向。芽序、每节分枝数和枝势按树种处理。
- **实现参考**　阅读 [tree-gen 的互生与对生位置](https://github.com/friggog/tree-gen/blob/01e872182a0f955349e51bb1a68ed4dfd665f81c/parametric/gen.py#L903-L917)及[母枝曲线的局部切线](https://github.com/friggog/tree-gen/blob/01e872182a0f955349e51bb1a68ed4dfd665f81c/parametric/gen.py#L1195-L1225)（01e8721，[GPL v3](https://github.com/friggog/tree-gen/blob/01e872182a0f955349e51bb1a68ed4dfd665f81c/LICENSE)），并复核上文 EZ-Tree（dcf309b，MIT）的分段取样与半径插值。借鉴先沿母枝选节、再按挂点附近的走向确定子枝方向的思路。保留林间集的手绘主枝轮廓，避免从叶团中心向四周直接连线。未引入外部代码。

## 雪野归途的冬季树形

- 参考图只足以判断一棵孤立、无叶的阔叶树。地点、树龄、物种、积雪深度及枝条是否存活均不确定。场景使用 `tree.maple-ink` 模拟成株冬季休眠，远处沿用 `tree.spruce-ink` 的针叶簇。篱下只做露出雪面的细枝和宿存草秆。没有为它们指定物种或生长过程。
- [加拿大自然资源部的糖槭资料](https://tidcf.nrcan.gc.ca/en/trees/factsheet/86)提到林中树干下部可有三分之二以上无枝。此图树侧没有可见的竞争树冠，按空旷田边补低位伸展的侧枝。[Mura 等的冬季休眠与抗冻研究](https://academic.oup.com/treephys/article/45/1/tpae167/7933731)用于区分落叶后的休眠与枯死。借用近缘树形，未据此认定照片中为糖槭。低枝起点约 1.9 米、树高约 9 米、挂雪厚度是构图推演。
- 对照 [EZ-Tree 的分枝实现](https://github.com/dgreenheck/ez-tree/blob/dcf309bd86bd521083d9c70f01f2de45fdc7c457/src/lib/tree.js#L477-L515)（MIT）。用相邻截面上的方向与半径约束枝接。实际生成沿用本项目的 `attachment`、`scaffold`、`shoot` 和 `laterals`，从当前枫树截面接出，避免同点放射。雪条沿同一批承重枝段的上表面落座。场景固定在冬季，未改动图库树种的生命周期或庭院换季。
