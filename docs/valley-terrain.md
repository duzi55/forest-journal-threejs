# 林间集 · 地形制作与验收

**先看地形有没有结构，再看笔触和光照。** 「橡皮泥」描述整体观感。造成它的因素可以分开修。连续圆坡属于造型问题，岩壁梳齿常来自纹理采样，光下露出三角面要查法线。三者的排查入口不同。

**高度场**（heightfield）按平面位置记录单个高度。[平滑笔刷](https://github.com/TokisanGames/Terrain3D/blob/main/src/terrain_3d_editor.cpp#L286-L291)让相邻高度往平均值靠拢。过度平滑（over-smoothing）和反复使用相同半径的软圆笔刷，都可能抹掉坡肩，留下相近的圆弧。单看一张图无法证明创作者用了哪种工具。初版溪谷用程序生成高度，多个平滑变化叠在一起也出现了类似的观感。高度场仍可用于宽坡，岩檐和挑出的岩板需要独立体积。见 [Godot HeightMapShape3D 的适用范围](https://github.com/godotengine/godot-docs/blob/master/classes/class_heightmapshape3d.rst#L22-L26)。

## 地形怎么做

1. **画轮廓。** 锁定参考机位。画出山脊、坡肩、长缓坡、坡脚、谷底和留白，再从侧面画横截面。用长短不同、彼此穿插的面组织高差。宽缓草坡可以保持安静，靠近溪岸或露岩才加局部转折。
2. **定成因。** 在弯道上选几处横断面。冲刷岸退让并露出岩脚，堆积岸留下浅滩。上下游换边，渡口降低，台面在出水处有缺口。水位、根点、相机和石块共用实际网格取高。需要悬挑、负坡或洞穴时加结构岩体，单值高度场表达不了同一位置的两个高度。
3. **先验素模。** 固定相机和光向，关闭水、散石、草和树。保留撑起轮廓的岩体。用单色侧光看全景、近岸或坡脚、俯视，再反向走一遍。若只剩等大的圆包、两岸等宽卷边或整坡只有一条亮暗渐变，回到剖面和轮廓。均匀加噪、撒碎石和全坡硬切同样会重复。
4. **再画裸地。** 先摆大块固有色。草坡、湿土、岩层各有方向，在坡折处用局部断笔穿插。以坡度、湿度、侵蚀和笔触蒙版决定材质占比。区分世界海拔与材质内部的相对高度。Unity 的 [TerrainLitPasses](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.universal/Shaders/Terrain/TerrainLitPasses.hlsl) 中 `HeightBasedSplatModify` 用的是后者。受光方向随太阳变化。
5. **最后植被。** 草色默认承接脚下色块，长短和朝向成簇，保留裸地。近景加细叶，远景保留成片的形。镜头接近时保持根点与实际生长参数，轮廓连续过渡，横移看密度和轮廓。避免用近景草遮挡失败的地面。

## 地形笔触

把[秋日森径](../src/scenes/forest/grove.js)切到步行视角，分别观察黄色路面和绿色坡边。两者的用笔分开验收。

- 黄土路先有路床、拱起的路心与两侧坡肩。看 `onSoil` 如何采样落点前后的高差，如何把同一簇宽短笔放到坡面上。大笔决定色块，边上允许少量重叠和断笔。转向跟随局部地形。路的中段要留出安静的面。
- 绿坡的大色块来自坡面，草簇在不同高度改变轮廓。看[林下层](../src/environment/understory.js)的根部落点、簇内扇形展开和相邻簇的遮挡。换成雪、泥或沙时要重新判断什么东西在堆积、受压、滑落，按成因定形。
- 需要把笔触压进地面时，用 [groundStrokes](../src/materials/ground-strokes.js) 组织 [paint](../src/materials/brush.js) 和 [dryStroke](../src/materials/dry-stroke.js)。种子决定每笔的边缘，`height` 读取网格可以表达的起伏，`map` 保留小于格距的笔尖。两者使用相同坐标。分开控制宽笔、断笔和空白，勿用一张噪声图等强度铺满。背光和压实处留整块固有色，把最清晰的断笔留给堆积、切面和光影转折。缩小到入口画幅后若只见灰斑，先减去多余的色差和法线扰动。
- 连续的堆积物可用 [terrainStrokes](../src/environment/terrain-strokes.js) 沿脊线落笔。笔与笔首尾相接，分开调整厚薄、转折位置及收笔长度。把这些变化写进实际断面，再统一三角化、取高和投影。禁止在平坡上排放椭圆块来冒充雪堆。例子见[雪地剖面](../src/environment/snow-track.js)与[断雪](../src/environment/snow-drifts.js)。若确实需要悬挑，再单做与地形连接的结构。
- 关掉固有色和小纹理，贴地看前沿和背坡，横移看遮挡顺序，左右换光查投影。再恢复颜色，检查近处能分辨单笔、中景合为簇、远处读得出坡形。若一关颜色就只剩平面，回到断面与承重网格。

## 岩层和草坡如何分区

判断一处颜色变化是否合理时，沿坡从山脊看到沟口。能否指出这条亮边属于哪一层岩台，这片碎石从哪里落下，草为什么在这里连成片？如果只能看出均匀的碎斑，先关掉笔刷扰动，检查大面和分区。

- **岩层和节理**。岩层沿倾向延伸，节理切断岩层。主断面内共享法线，在大的转折处分开法线。侧光下应能看到厚度，旁边仍需留出宽缓的坡面。
- **冲沟和崩积物**。沟头收窄，沟口展开，两侧长度可以不同。碎石主要落在陡坎下和沟口。岩层笔触沿层面走，冲刷痕迹沿沟向下，细笔只在局部打断边缘。
- **土层和草地**。坡度限制土层能否留住，沟边湿度、岩台宽度、上风侧遮挡和新落石共同影响覆盖范围。找两个坡度相近的位置，检查岩台与碎石坡能否呈现不同的地表。

巨木溪谷的西侧山口取自[分水岭白模](../scripts/watershed/relief.js)。调整山脊、岩层或水系后，先运行 `node scripts/watershed/check.mjs`，确认四处源沟向下汇入两个出口。再运行 `node scripts/watershed/bake.mjs`，以三米间距采样岩体下面的地表和汇水面积。[断崖生成器](../scripts/watershed/headwall.js)和地形共用一条主脊剖面。西侧沿走向连接相邻断面，局部岩檐在沟口收窄。山脚的斜坎直接从草坡折下。离线用 meshoptimizer 减面，西侧主脊与东侧岩台的绝对误差参数分别为 0.34 米和 0.65 米。减面后检查西侧岩壁连通，整组岩壁上限为 5,500 个三角形。[远景断崖](../src/scenes/stump-valley/headwall.js)在投影后按面积合并相邻小面的法线，保留岩檐下方的面和断口两侧独立的法线。用 `npm run test:valley` 检查面数、法线分裂和主断口。若把岩顶并入高度场再整体平滑，岩檐会变成圆坡。用 `node scripts/watershed/bake.mjs --check` 检查结果是否同步。运行时[西侧山口](../src/scenes/stump-valley/western-pass.js)复用远山材质和场景光照。[河道](../src/scenes/stump-valley/course.js)沿用白模的源沟、汇口和纵断面，与山体共用高程变换。山脚扇面压缩到谷内，两股水在西侧坡脚汇合。低地沿断木西侧的鞍部走，顺谷底转入原溪流。站点间只平滑平面弯道，水位沿下游递减。水面纹理沿累计弧长推进，汇口和旧溪接缝共用相位及光照。

[源沟切坡](../src/scenes/stump-valley/gullies.js)只加密紧邻水道的三角形。谷底可以抬升形成冲积地，叠在上面的岩台只向下切。近处的岸线、水面、行走高度和植被读取同一断面。运行 `npm run test:valley` 从上方按实际三角面检查源沟连通、下游落差、中心水深、谷底两岸与前景接口。调整山体后重新检查，防止新增坡肩截断水流。

其余山坡在[岩层剖面](../src/scenes/stump-valley/strata.js)中定义沟槽和岩台。[远山材质](../src/scenes/stump-valley/horizon.js)读取顶点的沟槽深度、崩积物和积土权重。近坡沿横断面向西检查最多 18 米的遮挡。湿度和土层是画面所需的近似值，未模拟实际水流或长期侵蚀。

远景只在坡折和天际线保留关键采样，最远两层用宽笔触、场景主光、云影和雾。整组山地网格的回归检查上限为 23.5 万个三角形。山坡草带每簇高 0.43 到 0.86 米，合并草簇时只扩大覆盖宽度。与近草共用镜头投影尺度，在参考尺寸 3.9 到 1.35 像素间渐隐。以 1440 × 810 主机位复查西坡 164 米以外的草，记录无风、未渐隐时的最大露出高度，往返行走时同一机位应选中同一批草簇。

## 雾带两侧的山体怎么验收

固定同一机位，先关闭雾和植被，单独检查山脚、雾下支脊、山口和背后的远峰。再恢复雾，换两次相反的侧光。主机位合格后横移，避免只在正面成立。

- **地形过度平滑（terrain over-smoothing）**。检查雾下支脊的剖面。长缓坡、短陡坎和坡脚应能在单色侧光下区分。山脊前后两坡的法线若相互抵消，会把整个棱线误判成可以长草的平地。
- **遮挡轮廓（occluding contour）**。对着横线两侧各取一次射线首个交点。若前后相差几十米，先检查是否两条山脊在画面上重叠。自然遮挡应保留。若前坡把后山拦腰齐平切开，改山口的高差和走向。若深度连续而底色跳变，检查材质覆盖与雾量衔接。
- **着色伪影（shading artifacts）**。侧光下关闭纹理，若条纹还在，查看三角边和法线。狭长三角形沿径向铺开时，用按实际距离选取的相邻点估算法线，再检查切面是否保留。条纹随贴图一起消失时，按下表检查投影。
- **分区和受光**。草坡、裸岩和碎石在转动光源时应留在原地。看向阳岩台能否变亮、背坡能否回到冷色，再恢复谷底雾，检查雾带是否盖住所有坡折。

[溪谷检查脚本](../scripts/check-valley.mjs)记录山口三层距离、横线两侧深度差、雾下坡度变化、岩缝处的法线差、相近坡度下的堆积区和左右光照差。数值只用来捕捉回退，分区形状和笔触还要看实际画面。

## 岩壁条纹如何定位

把机位、分辨率、光向、时钟和风固定。每次只改一项，记录结果。以下左侧岩壁的对照使用《巨木溪谷》初版主机位，1440 × 810，09:00，截取左上角为 (0, 265) 的 430 × 422 区域。

| 看到的现象 | 验证办法与本例证据 | 修法 |
| --- | --- | --- |
| 转角出现梳齿、密线，斜看更明显 | 关投影、显示固有色、仅留一块岩石，三种情况下细线都在。只调取样顺序，原来那排细纹消失。属于**着色器产生的纹理混叠**（shader-induced aliasing / texture aliasing）。出现重复干涉图样时也称摩尔纹（moiré）。 | 三向投影分别取样，按法线混合结果。对颜色贴图生成 mipmap，斜看配合各向异性过滤。纯公式噪声需独立限频，按像素足迹衰减过细层。苔藓边界用屏幕导数拓宽过窄的阈值。 |
| 笔痕被拉成长条，镜头不动时也明显 | 单独看固有色。把规则小方格投上去，观察其比例。陡壁沿单一平面投影会发生**纹理拉伸**（texture stretching）。 | 展开专用 UV，或在顶面和侧面分别投影。单纯提高贴图分辨率无法修正投影方向。 |
| 一块岩面内有无意的三角分界 | 用单色显示法线与主光的点积。原岩石把 75% 的面法线混入受光，能看出网格对角线。这种现象常称**分面感**（faceting）。 | 小折角共享平滑法线，大折角保留硬边。用 [Three.js 的 toCreasedNormals](https://github.com/mrdoob/three.js/blob/dev/examples/jsm/utils/BufferGeometryUtils.js#L1396) 或手绘法线组。检查背光面和近距离。 |
| 静止、放大也像头发梳到一边 | 先看原始笔触图，再关闭苔色、换方格，最后对准岩面看。若方格比例合理，笔尖仍朝同一侧，检查**纹理方向性**（texture directionality）。斜视下方格投影变窄本身符合透视。 | 岩石用不同角度的短笔。苔斑单独取样。固定原模型对照前后，再检查新模型。各向异性过滤能改善斜视缩小的采样，不能改变图案的主方向。 |
| 细暗纹随光向移动，关闭投影后消失 | 观察单独的阴影项。深度比较误判会产生**阴影痤疮**（shadow acne / erroneous self-shadowing）。本例中关闭投影后梳齿仍在。 | 收紧阴影相机范围，按世界尺度和斜率调整深度、法线偏移与过滤。过量偏移会使影子离地。见 [Microsoft 图例与原理](https://learn.microsoft.com/en-us/windows/win32/dxtecharts/common-techniques-to-improve-shadow-depth-maps#shadow-acne-and-erroneous-self-shadowing) 与 [Godot 调参示例](https://docs.godotengine.org/en/stable/tutorials/3d/lights_and_shadows.html#tweaking-shadow-bias)。 |
| 两张几乎共面的表面随镜头争相出现 | 分别隐藏其中一层。若仅在两层同时出现时发生，查**深度冲突**（Z-fighting）。 | 清理重面和共面，给贴花明确的深度关系，合理设置近远裁剪面。见 [Godot 3D 渲染限制](https://docs.godotengine.org/en/stable/tutorials/3d/3d_rendering_limitations.html)。 |

### 这次转角为什么会出条纹

旧岩面先算两套投影坐标，再按法线插值坐标，最后取一次噪声。即使相邻像素的世界位置几乎没变，斜率变化也可能让坐标在两个相距很远的位置间快速跳动。一个像素跨过多个笔触，明暗和苔藓就会变成密线。修正时先分别采样每个方向，最后只混合样本。采样改对以后，再处理剩下的高频细节。

- **术语与适用范围**　[Godot Viewport](https://github.com/godotengine/godot-docs/blob/master/classes/class_viewport.rst#L1617) 明确列出两类混叠和 MSAA 的局限。[Microsoft 纹理过滤](https://learn.microsoft.com/en-us/windows/win32/direct3d9/texture-filtering) 解释一个像素覆盖多个纹素时的失真。
- **投影实现**　[Unity Shader Graph 的 Triplanar 节点](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.shadergraph/Documentation~/Triplanar-Node.md) 与 [Three.js](https://github.com/mrdoob/three.js/blob/dev/src/nodes/utils/TriplanarTextures.js) 都按三个平面各取一次样，再加权。社区实现可读 [Keijiro 的 StandardTriplanar](https://github.com/keijiro/StandardTriplanar/blob/master/Assets/Triplanar/Shaders/StandardTriplanar.shader#L73-L79)。
- **抗混叠**　[WebGL2 Fundamentals 中文教程](https://github.com/gfxfundamentals/webgl2-fundamentals/blob/master/webgl/lessons/zh_cn/webgl-3d-textures.md#L225-L264) 有移动中的缩小过滤对比。[Khronos fwidth](https://registry.khronos.org/OpenGL-Refpages/es3.0/html/fwidth.xhtml) 和 [glsl-aastep](https://github.com/glslify/glsl-aastep) 演示如何按像素估算阈值过渡宽度。边缘抗锯齿不能取代纹理预过滤。

### 岩台如何保住斜顶和钝角

![旧版圆石](../library/ui/examples/rock-before.webp)

![早期削面岩台对照](../library/ui/examples/rock-after.webp)

1. **先定剪影。** 前景参考图有一个延伸很长的斜顶，前缘折过几次，下面大块背光。把石头草图缩到巴掌大，顶面、断面和底面还能分别读出来。圆环逐层缩小容易让肩部处处一样圆。
2. **按地貌选择体块。** 见[岩石生成规范](valley-rocks.md#新岩石生成规范)。大板岩保留主要斜断面，下缘叠入倾角各异的短岩层。岸壁以主岩、岩肩和低阶构成。溪流磨圆的卵石单独生成，拱顶收底。两类石头都可接触水面，湿带和白沫按实际岩面与局部水位计算。
3. **分开处理形体与明暗。** 倒角（bevel / chamfer）改变轮廓，法线决定现有轮廓内的受光。大折角断开法线，小角按整个多边形的面积和夹角混合。大面权重更高，三角剖分的对角线不参与决定权重。参考 Blender 的[倒角实现](https://github.com/blender/blender/blob/main/source/blender/bmesh/tools/bmesh_bevel.cc)及[加权法线修改器](https://github.com/blender/blender/blob/main/source/blender/modifiers/intern/MOD_weighted_normal.cc#L373-L445)。上面两张图同时调整了造型、法线与笔触。
4. **分开画石与苔。** [溪谷岩面](../src/materials/slate.js)以局部坐标作三向投影，按切面法线混合矿物短笔。[苔床](../src/environment/valley-rocks.js)嵌入岩壳，边缘与石面共用轮廓，中央略隆起。地衣只占零星矿物斑点。[湿石](../src/environment/valley-brook.js)按溪流的局部水位控制水痕和草苔。水面笔触仍沿溪流。旧版材质实验可对照[只换材质之前](../library/ui/examples/moss-before.webp)与[之后](../library/ui/examples/moss-after.webp)可排除剪影变化。方向性可参考 [OpenCV 对结构张量方向与一致性的说明](https://github.com/opencv/opencv/blob/4.x/doc/tutorials/imgproc/anisotropic_image_segmentation/anisotropic_image_segmentation.markdown#L17-L35)。
5. **让石块能走近。** 对树根沿岩顶安排露出的主根与成簇低草，用向下的射线找到实际岩面。岩台形状变化后，重新采样玩家眼高和碰撞。主路线经岩板低端下坡，避免在台阶边突然下沉。

### 右岸三个标记分别怎样查

![右岸处理前](../library/ui/examples/bank-before.webp) ![右岸处理后](../library/ui/examples/bank-after.webp)

| 位置与术语 | 同机位检查 | 处理与公开参考 |
| --- | --- | --- |
| 1　上方倒木，网格与地形相交 | 断端已经进入坡面，木色和草色齐刷刷地断在交线上。 | 用木头离地高度控制近土色，再用短草打断交线。也可参考社区的 [Mesh Blend](https://github.com/realdegrees/meshblend#mesh-blend)。 |
| 2　左下岩岸，纹理拉伸与方向性 | 隐藏草后横带仍在，关闭岩层笔触才消失。 | 侧壁单独采样，避免过扁的笔触。参考 [Terrain3D 的陡坡投影处理](https://github.com/TokisanGames/Terrain3D/blob/main/doc/api/class_terrain3dmaterial.rst#L577-L584)。 |
| 3　中下绿色块，地形图层混合 | 陡坡不再长草，底下的草皮权重仍高，关草后绿块还留在原处。 | 地表与草丛共用坡度和岸距条件，按笔触和露岩打破交界。可对照 [Unity 的高度混合](https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.universal/Shaders/Terrain/TerrainLitPasses.hlsl#L245-L266)。 |

### 风草怎样退到远处

![旧版草尖](../library/ui/examples/grass-before.webp) ![新版草坡](../library/ui/examples/grass-after.webp)

- [风痕草甸](../src/environment/wind-swath.js)把临近的根点组织成疏密不一的小簇，簇内的倾向、色调与高度相关。[草丛笔触](../src/materials/sward.js)用 16 张形状各异的图案叠在弯曲的双层草面上。亮叶只在部分位置伸出，阴面保留较大的橄榄绿色块。
- 中距离先降低叶尖细节和明暗反差，再收高度。保持草簇铺开的宽度，让其渐渐融入同色地表。默认 44° 镜头下，一般草簇从约 15 米开始收细节，到约 36 米保留整片色调，约 40 米融进坡面。高草和不同视场角会修正距离。相机裁切不改变过渡。详见 [Godot 的可见距离与淡出](https://github.com/godotengine/godot-docs/blob/master/tutorials/3d/visibility_ranges.rst#L117)和 [GodotGrass 的环境取色](https://github.com/2Retr0/GodotGrass#environmental-factors)。
- 检查同一片坡的远、中、近和回程，地表上的高光不能粘着镜头。固定 09:00、风和种子，切换五个光向，观察相同位置的草尖、阴影和底色。天空中的云有自己的体积明暗。用[同一批三维云](../LIGHTING.md#太阳穿过云层)计算主光透过率。固定刻度移开云层，再锁定云转太阳，确认亮部随实际遮挡变化。

## 成熟项目里可以借鉴的做法

以下时间按 GDC 公开演讲的[社区机器转写](https://github.com/dklassic/GDC-transcript)定位，可能相差几秒。右栏是本项目的设计选择。各游戏没有公开要求使用同一套制作规范。

| 开发团队公开分享 | 分享内容 | 在溪谷怎么用 |
| --- | --- | --- |
| [《孤岛惊魂 5》· 18 分 07 秒](https://www.youtube.com/watch?v=JBp8zvLVsgg&t=1087s) | 用坡度筛选崖面，重建拉长的网格，分层并调厚度和倾角，再打断过于规整的层线。 | 手工安排高差、坡脚与背坡长度。集中河岸采样，远处保留大片安静缓坡，关键岩台有独立体积。 |
| [《看火人》· 20 分 58 秒](https://www.youtube.com/watch?v=SdxQ3HlhTE8&t=1258s) | 看强光下岩块的棱角和剪影，少量可旋转模块组合出不同形态。 | 左壁、旅人岩台与远处露岩各有轮廓。先验多角度大形，再给受光面补笔触。 |
| [《原神》· 20 分 51 秒](https://www.youtube.com/watch?v=-JFyAdI_rO8&t=1251s) | 用地表染色扩展色彩，草默认对应地色，支持美术调色。 | 草与裸地共用色带和区域色场，近处分簇、留缺口。 |
| [《对马岛之魂》· 5 分 54 秒](https://www.youtube.com/watch?v=Ibe1JBF5i5Y&t=354s) | 描述整齐草坪的问题，用共同簇点影响草叶参数和方向。 | 相邻草叶有共同倾向和色差，植被成片组织，避免整坡等密。 |
| [《地平线 零之曙光》· 20 分 06 秒](https://www.youtube.com/watch?v=wavnKZNSYqU&t=1206s) | 在植被着地时考虑底下的高程，处理穿插和悬空。 | 使用碰撞和地面绘制共用的三角形插值，草根按局部坡度偏移。 |

## 可重复的检查

运行 `npm run test:valley` 检查岩块封闭性、入水边界、沿路眼高、草点往返一致性、五向光照和场景释放。构建后运行 `npm run test:glossary` 确认每个术语都有一张独立图解。录制和人眼对照另做。

日常在正式场景检查地形，按[画面反馈约定](../AGENTS.md#画面反馈)只发一张实景图。只有任务完成且用户明确要求离线对照页时，才在仓库根目录运行 `node scripts/valley-study.mjs`，打开 `dist-offline/valley-study.html`。它与正式场景共用[地形组装](../src/scenes/stump-valley/terrain.js)。素模暂时关掉水石与草，再次点击恢复原来的图层。选择晨光旁的菜单切换五个光向。

- [ ] 全景看远坡、低处看横断面、俯视看弯道宽度，松开相机后画面稳定。
- [ ] 裸地先过形，再过色。用俯视和贴地斜视复查草岩交界的笔触尺度。
- [ ] 岩壁拿主视、掠射角、贴近、远离各一张，切换左右、前后、顶光，另留一次连续横移。移动时不应出现密纹爬动、闪点或跳动的暗缝。
- [ ] 恢复水和植被，核对坡脚、岸边、空台、渡口与树根。用同一路线回看密度和角色眼高。换光不能改变形体或草根位置。
- [ ] 诊断图、自动检查和设备信息分别记录。自动数值检查无法替代人眼对静帧和移动画面的验收。

实现入口见[河岸与坡肩](../src/scenes/stump-valley/land.js)、[裸地](../src/environment/dale.js)、[岩体](../library/models/slate.js)、[投影与笔触](../src/materials/gouache.js)及[风痕草甸](../src/environment/wind-swath.js)。

## 巨木溪谷的绘制量复查

在 Chromium 软件 WebGL 2 下运行 `npm run test:valley -- --system-gl`，对照同一 448 × 252 初始机位的 dawn 采样。以 `6a2e6a4` 为基准，主画面从 809,943 降至 774,373 个三角形，阴影从 697,712 降至 635,384 个。合计减少约 6.5%。这是单机位的绘制量，真机交互帧率仍需单独测量。

复查时保留完整地表作为松根接触基准。坡地投影网格独立于镜头，简化后各采样点的高差小于 18 毫米。远坡草带按视角修正距离，整组淡出后才裁剪。切换焦距和返回初始机位时，重点检查岸线、坡肩和草带交界。
