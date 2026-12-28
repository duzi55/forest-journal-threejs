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
