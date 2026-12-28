// Stable term IDs are independent of any example or scene. Keep incoming
// links to the original six screenshots working after the index redesign.
export const aliases={
 bank:'mesh-terrain-intersection',stretch:'texture-stretching',layers:'terrain-layer-blending',
 grass:'level-of-detail',cliff:'texture-aliasing',terrain:'terrain-smoothing'
}
const godot='https://github.com/godotengine/godot-docs/blob/master/'
const blender='https://github.com/blender/blender/blob/main/source/blender/'
const terrain='https://github.com/TokisanGames/Terrain3D/blob/main/'
const three='https://github.com/mrdoob/three.js/blob/dev/'
const triplanar=['Unity · 三向投影节点','https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.shadergraph/Documentation~/Triplanar-Node.md']
const filters=['Godot · 纹理过滤模式',godot+'classes/class_basematerial3d.rst#L535-L560']
const talk=(title,id,seconds)=>[title,'https://www.youtube.com/watch?v='+id+'&t='+seconds+'s']

export const terms=[
 {
  id:'mesh-terrain-intersection',name:'网格与地形相交',english:'Mesh–terrain intersection',
  synonyms:'网格穿插 硬交界 硬切 接缝 模型穿模 悬空 硬边 hard intersection mesh blending',
  definition:'独立模型的表面与地表相交，形成一条交线。树根入土、岩石嵌进山坡都需要这种相交。问题常出在交线两侧的材质和光照过渡。',
  symptom:'模型边缘像被直尺切过，或像浮在地面上。贴地侧看，先确认底部有没有透光的缝。',
  practice:'先校准接地高度。沿接触带混入地色，或用短草、碎土打断过直的交线。换光后检查材质边界。',
  cases:['log'],related:['terrain-layer-blending','heightfield','z-fighting'],
  refs:[['Mesh Blend · 屏幕空间融合示例','https://github.com/realdegrees/meshblend#mesh-blend'],
   ['TerrainBlending · 模型与地形融合','https://github.com/bad3p/TerrainBlending']]
 },
 {
  id:'terrain-layer-blending',name:'地形图层混合',english:'Terrain layer blending',
  synonyms:'地表混合 地形材质混合 草岩混合 草皮 绿斑 texture splatting splatmap control map',
  definition:'用权重控制草皮、土壤、岩石等材质在每个位置的占比。常见做法是把多个权重存进控制图的不同通道，也称为 Texture splatting。',
  symptom:'颜色像喷枪一样糊成一片，草岩交界有光滑绿斑，或石头上残留一块不长草的草皮。',
  practice:'逐层检查灰度权重。让底色与植被分布参考同一组地形条件，再用材质自身的凹凸高度调整过渡。',
  cases:['verge'],related:['mesh-terrain-intersection','heightfield','triplanar-mapping'],
  refs:[['Unity · 按高度重算图层权重','https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.universal/Shaders/Terrain/TerrainLitPasses.hlsl#L245-L266'],
   ['Terrain3D · 地表混合与调试视图',terrain+'doc/docs/texture_painting.md#L26-L45']]
 },
 {
  id:'heightfield',name:'高度场',english:'Heightfield',
  synonyms:'heightmap height field 高度图 高程图 山洞 负坡 悬挑 碰撞',
  definition:'用水平位置查出唯一的地表高度。常见实现把高度存成二维网格，再把相邻采样点连接成三角形。',
  symptom:'可以连续塑造山坡和河床。同一水平位置只能有一个地表高度，单层高度场难以表现悬挑、石桥和洞穴。',
  practice:'让碰撞、种植和渲染共用同一条三角形对角线与取高方法。需要多层表面时，另建有体积的岩体和碰撞网格。',
  check:'沿陡岸连续取样，把草根与地表叠在一起看。若三角形中心贴地、跨过对角线却忽高忽低，检查插值是否一致。',
  related:['terrain-smoothing','mesh-terrain-intersection'],
  refs:[['Godot · 高度图与悬挑的限制',godot+'classes/class_heightmapshape3d.rst#L22-L26'],
   ['Terrain3D · 高度图与精度',terrain+'doc/docs/heightmaps.md']]
 },
 {
  id:'terrain-smoothing',name:'地形平滑',english:'Terrain smoothing',
  synonyms:'过度平滑 over-smoothing 地形笔刷 地形刷 橡皮泥质感 橡皮泥地形 圆包 塑料感 圆滑',
  definition:'让相邻地表高度趋近，削弱局部尖峰和凹坑。笔刷范围、强度和重复次数会影响保留哪些坡折。',
  symptom:'过度平滑会削弱坡肩和坡脚的转折。山包大小接近，两岸卷成等宽的圆边，容易产生俗称的「橡皮泥感」。',
  practice:'先用素模确认轮廓和横截面，再局部平滑突兀的尖峰。保留长短不同的坡段、陡坎和台面。',
  cases:['slope'],related:['heightfield','terrain-layer-blending','flat-shading'],
  refs:[['Terrain3D · 高度笔刷取平均值',terrain+'src/terrain_3d_editor.cpp#L286-L291'],
   talk('《孤岛惊魂 5》· 崖面分层','JBp8zvLVsgg',1087),talk('《看火人》· 岩块与剪影','SdxQ3HlhTE8',1258)]
 },
 {
  id:'texture-directionality',name:'纹理方向性',english:'Texture directionality',
  synonyms:'方向性纹理 纹理各向异性 笔触同向 毛发 拉丝 梳理 苔藓 directional texture anisotropy orientation',
  definition:'一块纹理里的线条或笔触偏向某个方向，换个方向看，纹理的疏密和长度就不同。这种方向差异属于各向异性，是图案本身的特征。',
  symptom:'平行细笔铺满整面时，岩石可能像被梳过，苔藓也像一缕缕毛发。少量顺向笔触则可以表现层理或风向。',
  practice:'先用色块交代材质，再让少量笔触顺着局部形体转折。调整长短、夹角和空白。各向异性过滤只改变取样方式，不能重画笔触。',
  cases:['moss'],related:['texture-stretching','anisotropic-filtering','triplanar-mapping'],
  refs:[['OpenCV · 图像方向与一致性','https://github.com/opencv/opencv/blob/4.x/doc/tutorials/imgproc/anisotropic_image_segmentation/anisotropic_image_segmentation.markdown#L17-L35'],
   ['scikit-image · 草地和天空的纹理特征','https://github.com/scikit-image/scikit-image/blob/main/doc/examples/features_detection/plot_glcm.py']]
 },
 {
  id:'texture-stretching',name:'纹理拉伸',english:'Texture stretching',
  synonyms:'UV 拉伸 纹理变形 贴图拉伸 笔触 横纹 一条条 模糊 条纹',
  definition:'贴图映射到表面后，各个方向的比例不再协调。把俯视纹理投到陡面上，原本短小的笔触就可能被拉成长条。',
  symptom:'笔触变扁或沿坡面被拖长，在静止画面里也很明显。换成方格贴图，可以直接看到局部的长宽失衡。',
  practice:'调整 UV 展开和纹素密度，或为顶面、侧面分别投影。对照正面与斜面，检查笔触比例是否稳定。',
  cases:['shore'],related:['triplanar-mapping','texture-aliasing','anisotropic-filtering'],
  refs:[['Terrain3D · 避免陡面纹理拉伸',terrain+'doc/api/class_terrain3dmaterial.rst#L577-L584'],triplanar]
 },
 {
  id:'triplanar-mapping',name:'三向投影',english:'Triplanar mapping',
  synonyms:'三平面投影 三轴投影 三向映射 三面投射 triplanar texture mapping',
  definition:'沿三个互相垂直的方向分别采样纹理，再按表面法线的朝向混合三个样本。常用于地形、岩体等朝向变化大的表面。',
  symptom:'单一平面投影容易在陡面上拉长。三向投影能缓解拉伸，过宽的混合区域也可能让两套笔触叠出重影。',
  practice:'分别取样后再混合颜色。检查转角处的权重和笔触尺度。与单方向投影相比，需要额外的纹理读取。',
  cases:['shore','cliff'],related:['texture-stretching','texture-aliasing','terrain-layer-blending'],
  refs:[triplanar,['Godot · 三向取样与开销',godot+'classes/class_basematerial3d.rst#L3787'],
   ['Three.js · 三方向样本的加权','https://github.com/mrdoob/three.js/blob/dev/src/nodes/utils/TriplanarTextures.js']]
 },
 {
  id:'texture-aliasing',name:'纹理混叠',english:'Texture aliasing',
  synonyms:'纹理走样 着色器混叠 莫尔纹 摩尔纹 锯齿 梳齿 伪阴影 moiré moire shader induced aliasing',
  definition:'像素采样不足以表达细密纹理时，画面可能出现原纹理中没有的条带和斑点。规律性干涉花纹也称为摩尔纹。',
  symptom:'斜视或缩小时出现密线，移动时细纹爬动。单看固有色仍有条纹，说明需要继续排查纹理和着色器。',
  practice:'先检查采样坐标能否连续变化，再按一个像素覆盖的范围过滤细节。程序生成的细纹也要限制频率。',
  cases:['cliff'],related:['mipmapping','anisotropic-filtering','temporal-aliasing','shadow-acne'],
  refs:[['Godot · 多重采样的局限',godot+'classes/class_viewport.rst#L1617'],
   ['Microsoft · 纹理过滤','https://learn.microsoft.com/en-us/windows/win32/direct3d9/texture-filtering'],triplanar]
 },
 {
  id:'mipmapping',name:'多级渐远纹理',english:'Mipmapping',
  synonyms:'多级纹理 纹理金字塔 贴图缩小 预过滤 mipmap mip map 三线性过滤',
  definition:'预先生成一组分辨率逐级降低的贴图。渲染时根据一个像素覆盖的纹理范围选择合适的层级，并可在两层之间插值。',
  symptom:'远墙、路面或树皮缩小时出现细密闪点。使用恰当的缩小过滤后，远处应当更稳定，近处仍保留原有笔触。',
  practice:'生成完整的纹理层级并启用缩小过滤。程序噪声没有现成的贴图层级，需要另外衰减过密的频率。',
  check:'同一张细纹贴图从近拉远，只切换缩小过滤方式。若远处变稳、近处保留细节，就能看出过滤的作用。',
  related:['texture-aliasing','anisotropic-filtering','level-of-detail'],
  refs:[filters,['Three.js · 生成多级纹理',three+'src/textures/Texture.js#L252-L258']]
 },
 {
  id:'anisotropic-filtering',name:'各向异性过滤',english:'Anisotropic filtering',
  synonyms:'各向异性滤波 斜视 掠射角 AF anisotropy',
  definition:'斜看地面时，一个像素在贴图上覆盖的区域可能又细又长。各向异性过滤会顺着这个区域取样，减少不必要的模糊。',
  symptom:'正看纹理清楚，贴地望远时却很快糊成一片，或出现成排闪纹。',
  practice:'先保证贴图层级正确，再逐档提高各向异性。比较清晰度与帧时间，保留合适的档位。',
  check:'在相同机位对比低档和高档过滤。若方格在正视图里已经变形，应当先检查投影或 UV。',
  related:['mipmapping','texture-stretching','texture-aliasing'],
  refs:[filters,['Three.js · 采样方向与成本',three+'src/textures/Texture.js#L154-L165']]
 },
 {
  id:'level-of-detail',name:'细节层次',english:'Level of detail · LOD',
  synonyms:'植被细节层次 层次细节 细节层级 远景草 叶尖 草刺 明暗 细叶 草簇 层级切换 LOD popping',
  definition:'根据物体在画面中的大小或与相机的距离，改变模型、材质和受光的复杂度。目的是让每个距离都保留最有用的形状。',
  symptom:'远处仍能数清每根叶尖，细碎亮点盖过大轮廓。走近时一整排物体突然换形，称为层级跳变（LOD popping）。',
  practice:'从大轮廓向细节逐级过渡。保持位置和主要色块稳定，在一段距离内逐渐收放几何、对比和受光细节。',
  cases:['meadow','tuftShadow','overlappingShadows'],related:['temporal-aliasing','mipmapping','texture-aliasing'],
  refs:[talk('《对马岛之魂》· 草丛分组','Ibe1JBF5i5Y',354),
   talk('《对马岛之魂》· 远草受光','Ibe1JBF5i5Y',890),
   ['Godot · 细节层级渐变',godot+'tutorials/3d/visibility_ranges.rst#L109-L126']]
 },
 {
  id:'temporal-aliasing',name:'时间混叠',english:'Temporal aliasing',
  synonyms:'时域混叠 帧间闪烁 细点爬动 植被闪烁 TAA temporal antialiasing',
  definition:'画面随时间变化得太快，连续帧的采样不足以稳定表达这些变化，于是出现错误的闪烁、跳动或运动方向。',
  symptom:'静帧里细节看起来正常，镜头慢慢横移时草尖或细线反复亮灭。单张截图无法确认时间混叠。',
  practice:'先稳定采样和植被位置，减少接近像素大小的高对比细节。需要时间抗锯齿时，检查运动信息和拖影。',
  check:'固定风与时钟，先静止，再以固定速度横移，最后只开风。逐帧观察亮点是否跳动，排除层级突然切换。',
  related:['level-of-detail','texture-aliasing','z-fighting'],
  refs:[['Godot · 植被闪烁示例',godot+'tutorials/3d/3d_antialiasing.rst#L14-L32'],
   ['Godot · 时间抗锯齿与拖影',godot+'tutorials/3d/3d_antialiasing.rst#L96-L120']]
 },
 {
  id:'bevel',name:'倒角',english:'Bevel / Chamfer',
  synonyms:'削角 切角 倒斜角 硬边 倒圆角 低模 岩石 锐边 硬光 beveling chamfering',
  definition:'把两个面直接相接的锐边切出一条过渡面。单段斜切常称为 Chamfer，增加分段后也能做出更圆润的边缘。',
  symptom:'毫无过渡的锐边在侧光下容易像纸片折痕。每条棱都倒成相同宽度的圆角，也会让石块像统一加工过的积木。',
  practice:'先确定大面的倾斜与剪影，再选几条重要棱边做宽窄不同的削角。用硬侧光检查斜面能否接住一线光。',
  cases:['rock'],related:['weighted-normals','flat-shading','texture-directionality'],
  refs:[['Blender · 倒角工具实现',blender+'bmesh/tools/bmesh_bevel.cc'],
   talk('《看火人》· 用硬光检查岩形','SdxQ3HlhTE8',1258)]
 },
 {
  id:'weighted-normals',name:'加权法线',english:'Weighted normals',
  synonyms:'面积加权法线 权重法线 顶点法线 法向量 大面发鼓 面积权重 法线加权 face area normals corner angle',
  definition:'法线是用来计算表面受光方向的向量。多个面共用一个顶点时，可按面面积、顶角或两者组合来决定每个面对法线的影响。',
  symptom:'宽面和小倒角影响相当时，本来平整的岩面可能显得鼓起。模型的外轮廓保持原样，明暗却像在弯曲。',
  practice:'让主要平面对受光方向有更大影响，保留必要的硬边。锁住模型和光线，只切换法线，再用灰色材质复查。',
  cases:['rock'],related:['bevel','flat-shading','shadow-acne','triangulation-artifacts'],
  refs:[['Blender · 面积与顶角权重',blender+'modifiers/intern/MOD_weighted_normal.cc#L373-L445'],
   ['Blender · 三种权重模式',blender+'makesrna/intern/rna_modifier.cc#L8145-L8162']]
 },
 {
  id:'flat-shading',name:'分面着色',english:'Flat shading',
  synonyms:'平面着色 平直着色 平面阴影 分面感 三角面 三角分界 面法线 平滑法线 faceting faceted shading',
  definition:'每个面采用统一的面法线来计算受光，因此交界处会出现清晰的明暗转折。这是一种着色方式，也可以是有意的造型选择。',
  symptom:'平缓表面能看到三角形对角线。若受光混入过多面法线，即使同时使用平滑法线，也可能出现分面感。',
  practice:'小折角处平滑顶点法线，大折角处保留硬边。用单色侧光检查哪些分界属于设计，哪些暴露了网格拓扑。',
  check:'隐藏纹理和投影，只显示法线受光。旋转光源时，观察明暗分界能否和网格对角线重合。分面感与纹理梳齿可以同时存在。',
  related:['weighted-normals','bevel','texture-aliasing','triangulation-artifacts'],
  refs:[['Three.js · 分面着色选项',three+'src/materials/MeshStandardMaterial.js#L394-L401'],
   ['Three.js · 按折角平滑法线',three+'examples/jsm/utils/BufferGeometryUtils.js#L1386-L1396']]
 },
 {
  id:'triangulation-artifacts',name:'三角面分面伪影',english:'Triangulation artifacts',
  synonyms:'规则三角形 三角网格 拓扑显形 伪节理 分面伪影 覆苔岩 triangulation faceting',
  definition:'非共面的四边形按固定方向三角化后，各三角面若分别采用面法线，网格对角线会以明暗分界露出。分面着色可以是有意的造型选择，问题在人为网格意外显形。',
  symptom:'岩面出现成排的三角明暗，像覆盖了一层规则网格。层理记录沉积层次，节理是两侧无明显相对剪切位移的裂面。节理也能成组规则出现。这里的明暗随网格重复，缺乏对应的岩层、裂隙或崩口，不能据此判定岩性。',
  practice:'小折角处平滑法线，保留主要棱脊。再单独检查剪影。覆苔岩的底圈连向同一个低点，形成了像切割宝石的倒锥形尖底。平滑法线无法改变轮廓，单独陈列时要重塑岩脚，放回场景时可让岩脚嵌入地面。',
  check:'锁定相机和灯光，打开线框，对比分面着色与平滑着色。看明暗分界是否贴住网格对角线。轮廓边缘的阶梯或锯齿则可能是剪影混叠，应与分面分开判断。',
  cases:['boulderFacet'],related:['flat-shading','weighted-normals'],
  refs:[['Three.js · 按折角平滑法线',three+'examples/jsm/utils/BufferGeometryUtils.js#L1386-L1396'],
   ['Blender · 面积与顶角权重',blender+'modifiers/intern/MOD_weighted_normal.cc#L373-L445']]
 },
 {
  id:'shadow-acne',name:'阴影痤疮',english:'Shadow acne',
  synonyms:'阴影粉刺 阴影条纹 阴影失真 自阴影 暗纹 阴影偏移 shadow bias self shadowing',
  definition:'阴影贴图的深度比较把本来受光的表面误判成被自身遮挡，于是表面出现不该有的暗斑或条纹。',
  symptom:'暗纹随光向或阴影贴图变化。关闭阴影投射以后，相关暗纹应该消失。',
  practice:'收紧阴影相机覆盖范围，再按场景尺度调整法线偏移、深度偏移与过滤。偏移过大会让影子离开物体。',
  check:'锁定相机，只关闭投影。若细纹仍在，就不能把这种自阴影误判当作唯一原因。继续检查固有色、纹理和法线。',
  cases:['slopeBias'],related:['texture-aliasing','z-fighting','flat-shading'],
  refs:[['Microsoft · 自阴影误判','https://learn.microsoft.com/en-us/windows/win32/dxtecharts/common-techniques-to-improve-shadow-depth-maps#shadow-acne-and-erroneous-self-shadowing'],
   ['Godot · 偏移量对照图',godot+'tutorials/3d/lights_and_shadows.rst#L138-L156']]
 },
 {
  id:'z-fighting',name:'深度冲突',english:'Z-fighting',
  synonyms:'深度争夺 Z冲突 Z打架 共面闪烁 重叠面 贴花 深度缓冲 z buffer',
  definition:'两个表面在深度缓冲区里难以区分。相机移动或深度精度变化时，画面会交替显示两者。',
  symptom:'几乎重合的表面闪出另一层材质，有时像碎片状条纹。距离增加时可能变得明显。',
  practice:'清理重复面，给贴花明确的层次。条件允许时适当增大相机近裁剪距离，并缩小无用的深度范围。',
  check:'逐层隐藏疑似重叠的物体。若每个单件都稳定，叠在一起才闪烁，继续核对几何间距与深度值。',
  related:['mesh-terrain-intersection','shadow-acne','temporal-aliasing'],
  refs:[['Godot · 深度冲突与示例图',godot+'tutorials/3d/3d_rendering_limitations.rst#L74-L102']]
 },
 {
  id:'light-cookie',name:'灯光遮罩',english:'Light cookie',
  synonyms:'光照遮罩 灯光投影 云隙 局部光 透光率 云影 光斑 光照贴图 光源 Light function Gobo',
  definition:'用一张纹理控制光束不同位置的透光量。白色放行，黑色挡光，灰色产生柔和的过渡。定向光可以用它表现云隙漏下的阳光。',
  symptom:'拖动太阳后，草地上原先的金黄色还留在原地。固定机位，单看草的固有色，检查亮斑是否画进了地表。',
  practice:'让草、地表、树干和水面沿同一光向取样。云隙决定直射光有多强，实际的树影和石影仍由阴影贴图计算。低角度与俯视都要检查。',
  cases:['sunbreak'],related:['volumetric-cloud-shadows','shadow-acne','level-of-detail'],
  refs:[['Unity URP · 定向光的投影坐标','https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.universal/ShaderLibrary/LightCookie/LightCookie.hlsl#L24-L44'],
   ['Unity URP · 主光遮罩与单通道取样','https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.universal/ShaderLibrary/LightCookie/LightCookie.hlsl#L78-L91']]
 },
 {
  id:'volumetric-cloud-shadows',name:'体积云阴影',english:'Volumetric cloud shadows',
  synonyms:'云层投影 云影 云隙光 光学厚度 云层遮挡 透光率 光线步进 太阳 穿云光 Cloud shadow map Transmittance',
  definition:'阳光穿过云层时，沿途的水滴会吸收和散射光线。把光路上累积的消光量称作光学厚度。它越大，直射到地面的光越少。云下仍有天空散射光。',
  symptom:'云走了，亮斑还钉在草地上。或者一转镜头，画面外的云就不再遮光。先核对太阳、云层和受光表面是否在用同一套世界坐标。',
  practice:'沿太阳方向对云的三维密度做分段采样，把剩余直射光的比例存入云影图。云层移动、变厚或太阳转向时更新这张图。树木和地形的投影另外计算。',
  cases:['drift','mountainCloud'],related:['light-cookie','shadow-acne','mipmapping'],
  refs:[['Unity HDRP · 体积云阴影、分辨率与覆盖距离','https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.high-definition/Runtime/Lighting/VolumetricClouds/VolumetricClouds.cs#L479-L505'],
   ['Unity HDRP · 光学厚度与透光率计算','https://github.com/Unity-Technologies/Graphics/blob/master/Packages/com.unity.render-pipelines.high-definition/Runtime/Lighting/VolumetricClouds/VolumetricCloudsUtilities.hlsl#L408-L446']]
 }
]
