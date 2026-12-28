// Cases belong to the example panel only. A term can reference any number
// of cases from different scenes. Each photo pair loads on first use.
const valley={scene:'stump-valley',sceneName:'巨木溪谷'}
export const photos={
 bias:{aspect:'610/224',alt:'约 11° 斜光下，坡面的地形阴影由一排灰纹恢复为连续受光面'},
 overlap:{aspect:'610/224',alt:'低角度逆光下，草丛投影淡出时保留了后方山坡和灌木的阴影'},
 farcloud:{aspect:'1330/788',alt:'照向远山的低角度阳光，远云经过时坡肩的透光率变化'},
 drift:{aspect:'16/9',alt:'太阳不动，低云漂移时右岸变亮，坡肩转暗'},
 cookie:{aspect:'16/9',alt:'同一机位转动太阳，右岸和溪弯的日照移动'},
 grassshadow:{aspect:'16/9',alt:'逆光时的远处草甸与细碎投影'},
 rock:{aspect:'727/296',alt:'前景岩块的顶面、削角和受光'},
 moss:{aspect:'353/635',alt:'树下岩台的苔藓和岩面笔触'},
 bank:{aspect:'502/193',alt:'溪流右岸的草坡、倒木与岩石'},
 grass:{aspect:'462/272',alt:'巨木根部到溪流间的远坡'},
 cliff:{aspect:'430/422',alt:'背光岩壁转角处的细纹'},
 terrain:{aspect:'16/9',alt:'山谷坡肩、河岸和浅滩'},
 faceting:{aspect:'800/661',alt:'同一几何与机位的灰模，右侧岩面从规则三角形明暗变为连续受光'}
}
export const examples={
 slopeBias:{
  ...valley,image:'bias',location:'低角度侧光',topic:'shadow-acne',
  title:'光线擦过草坡时，地面出现一排暗纹',
  test:'固定约 11° 的太阳，只让地形投影。把地表显示成黑白，白色表示受光。看右边石头旁边的缓坡，一块斜面被误切成一排灰线。',
  change:'按每个采样点所在的坡面修正比较深度。缓坡重新受光，陡坎下方的遮挡仍然保留。'
 },
 overlappingShadows:{
  ...valley,image:'overlap',location:'树影下的草',topic:'level-of-detail',
  title:'草影淡出时，树影里漏出亮纹',
  test:'两张图都把太阳压到约 11°。看溪弯上方的树影，旧版淡出细草投影时也擦掉了后面的实体阴影。只关闭细草投影，亮纹就消失。',
  change:'先保存坡面和树木到光源的深度，再画草丛投影。远处的草影逐渐淡出时，底下的阴影依然连续。'
 },
 drift:{
  ...valley,image:'drift',location:'云层移动',topic:'volumetric-cloud-shadows',
  title:'太阳不动，云影移过溪岸',
  test:'固定上午九点和同一机位。对照右岸靠水的一块草地，再看它左上方的坡肩。调整后只把头顶的低云向前推了 30 秒。',
  change:'右岸从阴影里露出来，坡肩同时转暗。实际遮光取决于每条光线穿过的云层，正面看见的远云要等太阳降低并转向山谷时才会挡光。'
 },
 mountainCloud:{
  ...valley,image:'farcloud',location:'远山积云',topic:'volumetric-cloud-shadows',
  title:'头顶无云，为什么地面还有云影？',
  test:'把太阳降到约 11° 并朝向远山，移开低云。固定机位看左上方云峰和松枝的间隙。右图从坡肩仰视太阳，十字标出光线经过的位置。',
  change:'只让远云随风移动 30 秒，云边越过光线，同一点的直射光透过率随之变化。太阳升高后，这片靠近地平线的云就会退出光路。'
 },
 sunbreak:{
  ...valley,image:'cookie',location:'早期灯光遮罩试验',topic:'light-cookie',
  title:'太阳换了方向，亮草也换位置',
  test:'两张图都停在上午九点。看右侧倒木下方的草，再看靠近水的河岸。两处共用同样的草色和笔触。',
  change:'只转动太阳。亮带掠过草坡，移到溪弯，原先的亮草重新露出阴面。这次试验使用单独绘制的遮罩。现在的场景使用三维云层，见「体积云阴影」。'
 },
 tuftShadow:{
  ...valley,image:'grassshadow',location:'草丛投影',topic:'level-of-detail',
  title:'草叶退远了，草影还在',
  test:'看巨木脚下发暗的草坡。叶尖已经并入地色，细碎的投影却还像黑点一样留在远处。',
  change:'保存大物体的投影深度，随草叶细节一同淡出细小草影，保留巨木和岩石的投影。'
 },
 rock:{
  ...valley,image:'rock',location:'前景岩块',topic:'bevel',
  title:'保住大岩面，只在边角转折',
  test:'留意前景岩石的顶面和近侧棱线。新版把顶面做成倾斜的大面，在部分棱角切出小斜面，再按整块面的面积和朝向调整法线。',
  change:'这组图同时改变了岩形、法线和表面笔触。外轮廓的变化来自几何，法线影响的是面内的明暗。'
 },
 moss:{
  ...valley,image:'moss',location:'岩壁苔藓',topic:'texture-directionality',
  title:'苔色和石纹被梳向同一边',
  test:'看松树下方的岩台和画面底部。旧版大量笔触沿同一个斜向延伸，苔藓也跟着拉成长丝。',
  change:'保留原岩形，单独调整表面笔触和苔色分布。苔藓聚成大小不同的斑块，短笔随岩面转折。'
 },
 log:{
  ...valley,image:'bank',location:'右岸倒木',topic:'mesh-terrain-intersection',
  mark:[260,21,40,17,218,25],
  title:'倒木末端齐刷刷地切进草坡',
  test:'沿断面核对地面高度，木头已经插入坡里。木纹和草色同时中断，切边过于整齐，远看像悬空。',
  change:'按倒木离地的高度，让近地木纹沾上一点草色。用几簇短草打断交线，保留断木的棱角。'
 },
 shore:{
  ...valley,image:'bank',location:'岸壁',topic:'texture-stretching',
  mark:[71,137,64,30,34,105],
  title:'岸壁的笔触被抹成横条',
  test:'单独看地表固有色，左下的横纹仍在。单独关闭岩层笔触后才消失。投影在斜坡上变形，侧面笔触又过扁。',
  change:'让顶面和侧面分别取样。缩短过扁的横笔，沿坡折穿插断笔，保留少量岩层走向。'
 },
 verge:{
  ...valley,image:'bank',location:'草岩交界',topic:'terrain-layer-blending',
  mark:[216,123,74,53,280,88],
  title:'草丛和岩石之间露出一块绿斑',
  test:'隐藏草丛后，石头上方的绿斑仍在。草丛在陡坡处已变稀，地面却依然保留了大片草皮色。',
  change:'让草皮权重和草丛分布共同参考坡度与岸距。陡处露出岩面，坡肩留成组短草，交界穿插苔色。'
 },
 meadow:{
  ...valley,image:'grass',location:'远处草坡',topic:'level-of-detail',
  title:'退到远处仍能数出一根根草尖',
  test:'对照灌木和坡面。远处的叶尖仍然明暗交替，草尖比坡向和受光形成的色带还显眼。',
  change:'近处让少量斜向叶尖接住亮光，阴影里少画细叶。中距离把明暗收拢到整簇，远处让草丛融入坡面色带。'
 },
 cliff:{
  ...valley,image:'cliff',location:'左侧岩壁',topic:'texture-aliasing',
  title:'背光岩壁出现一排细密梳齿',
  test:'关闭投影、只留一块岩石、只看固有色，梳齿都在。旧版先混合投影坐标再取样，转角处坐标剧变。只改取样顺序，梳齿便消失。',
  change:'三个方向分别取样，再按法线混合结果。颜色贴图配合多级渐远纹理和各向异性过滤，苔藓边缘按像素宽度过渡。'
 },
 slope:{
  ...valley,image:'terrain',location:'谷底地形',topic:'terrain-smoothing',
  title:'坡地像一层揉圆的橡皮泥',
  test:'隐藏草木和散石，从侧面看河岸。两岸都卷成相似的圆边，坡顶到谷底只剩连续的明暗渐变。',
  change:'在弯道安排长缓坡、短陡坎和浅滩。冲刷岸露出岩脚，堆积岸放低，沿溪交替变化。'
 },
 boulderFacet:{
  image:'faceting',asset:'nature.boulder',sceneName:'覆苔岩',location:'右前侧岩面',topic:'triangulation-artifacts',
  title:'右前侧岩面露出一排规则的三角形',
  test:'固定模型、相机和光照，隐藏苔藓和纹理。看主岩右前侧那一列三角形，明暗分界正好落在网格对角线上。轮廓边缘的像素锯齿是另一个问题。',
  change:'本例只平滑 32° 以内的法线转角，保留主要棱脊的硬边。规则三角分界明显减弱，但未完全消失，岩面受光更连续，外轮廓保持不变。'
 }
}
