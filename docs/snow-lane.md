# 雪野归途

单一场景。入口沿车辙向前约 41 米，右侧木屋朝院子开门。太阳、木屋、雪路和云共用一个光向。默认 09:00 的太阳高度和方位取自构图，未反推拍摄坐标或日期。拖动光源后使用手动光向。

## 先看雪路

- [Richmond，1995，附录 B，图 B3](https://hdl.handle.net/11681/9271)用粉笔标孔观察轮下、前缘与两侧的变形。一次试验中雪深 19 厘米，雪温 −10 °C，轮陷 11 厘米。变形随雪况和车辆而变。[Shoop 等，2014，第 2.2 节](https://erdc-library.erdc.dren.mil/jspui/bitstream/11681/5482/1/ERDC-CRREL-TR-14-9.pdf)以未扰动雪面为基准，分开测辙深、宽度和旁边的堆雪。本作按旧路被多次压过后又覆薄雪来画，近景 3 至 12 米内，辙底比路心低约 2 至 4 厘米，左右雪沿比辙底高约 21 至 47 厘米。这是场景网格的实测范围。
- 参看 [Jrosenberry1 的薄雪胎印](https://commons.wikimedia.org/wiki/File:Tire_tracks_in_the_snow.jpg)、[冬日晴晨](https://commons.wikimedia.org/wiki/File:Sunny_winter_morning.jpg)和 [Kochanski 等，2019，图 2](https://tc.copernicus.org/articles/13/1267/2019/#section3)。薄雪里胎纹清楚，松雪上有成片的留白。高山风成雪的尺度不能直接搬到农道，只参考风蚀短边与缓坡的衔接。图片只作观察，项目不打包原图。
- [Bourgeois 等，2006](https://doi.org/10.1029/2006JD007296)在格陵兰观测太阳天顶角 49° 至 85° 时干雪的定向反射。低太阳角下，较平滑的干雪前向散射更显著。[Nguyen 等，2024](https://doi.org/10.3390/geosciences14020035)分别量化雪面闪点的对比度和密度。这里仅据此调整受光趋势，颜色、明暗和微粒密度均为笔触取舍。
- 阅读 Thomas Newlands 的 [Snow.shader](https://github.com/thnewlands/unity-deformablesnow/blob/ae1397bf1ec866a4bf904121a973bfef002a6b91/Assets/Snow/Snow.shader#L45-L103) 及 [SnowAggregation.shader](https://github.com/thnewlands/unity-deformablesnow/blob/ae1397bf1ec866a4bf904121a973bfef002a6b91/Assets/Snow/SnowAggregation.shader#L44-L58)（[MIT](https://github.com/thnewlands/unity-deformablesnow/blob/ae1397bf1ec866a4bf904121a973bfef002a6b91/LICENSE)）。参考印痕同时影响表面位移与材质的思路。这里用既有 Three.js 地形网格直接采样旧车辙，法线取最终三角面，光照使用林间集共享太阳和阴影图。未复制源码或引入额外相机、引擎与动态印痕贴图。

## 为什么把小笔触画进坡面

[Warren、Brandt 与 Hinton，1998](https://doi.org/10.1029/98JE01898) 在南极点测量粗糙雪面。太阳天顶角 67° 至 90° 时，雪脊与入射光的夹角会影响前向反射峰值，掠视时尤其明显。极地雪脊和乡间车辙的尺度不同，这里只参考方向性。

[斯瓦尔巴冰川表面激光剖面研究](https://www.cambridge.org/core/journals/journal-of-glaciology/article/in-situ-measurements-of-snow-surface-roughness-using-a-laser-profiler/378C43255C608BA15288AE20977ED2A9)在 2006 年 4 月的采样中记录到 0.5 至 9.2 毫米的雪面均方根高度。冰川测线与压实车道的形成条件不同。这里借鉴的是把大尺度雪坡和小尺度雪壳分开处理的思路，落笔的大小和疏密按画面决定。

参考 [Barré-Brisebois 的 GDC 2014 讲稿](https://colinbarrebrisebois.com/wp-content/uploads/2022/06/gdc2014-deformable_snow_rendering.pdf)中区分新雪与压雪的做法，并阅读 Three.js r180（[MIT](https://github.com/mrdoob/three.js/blob/r180/LICENSE)）的[法线变换](https://github.com/mrdoob/three.js/blob/r180/src/renderers/shaders/ShaderChunk/normal_fragment_maps.glsl.js#L19-L29)和[法线变化与粗糙度](https://github.com/mrdoob/three.js/blob/r180/src/renderers/shaders/ShaderChunk/lights_physical_fragment.glsl.js#L5-L10)。按观察方向与表面粗糙度调整低角度散射。雪被压实、刮起和堆积后，先改变可见的物理表面，再用局部笔向修正受光。笔触尺寸、反射强度和颜色为美术设定，没有使用屏幕滤镜。

## 生成与验收

[雪路](../src/environment/snow-track.js)沿用[秋日森径的分区方法](valley-terrain.md#地形笔触)。用[连续笔触](../src/environment/terrain-strokes.js)分别控制堆雪的厚度、断面和边缘。左右路肩、压实槽、薄台阶和田坡都在同一张地形网格上。步行眼高、种植、投影和明暗都依照真实三角面。

[雪壳](../src/materials/snow-crust.js)调用[地形笔刷](../src/materials/ground-strokes.js)。松雪先铺宽笔，压实的车辙留长擦痕，路中央横向收笔，堆雪切面上用成组斜笔。笔跟、断边和细碎的笔尖共用一笔颜料。每笔记录厚度、色差和笔锋倾斜量。网格采样厚度改写顶点，材质沿同一断面的展开长度读取颜料和笔锋。几何法线随变形更新，太阳深度图包含实际的雪沿。跟[秋日森径](../src/scenes/forest/grove.js)共用 `paint()` 的 16 种笔锋。每组先用 `dryStroke` 铺色，再用同一组色阶交替压出断边和飞白。阴影里也能看清每笔的形状。车辙内压低碎笔，坡肩和路心各留出一部分整面。外侧雪田复用 `groundPigment` 的大笔，过滤后取样改变网格高度，宽笔和雪沿互相穿插。转动镜头时，笔触随地表透视缩短。

## 雪与声音

右上角的天气面板默认「初晴」。选择「飘雪」或「风雪」，约 2.4 秒过渡到新状态。雪花复用[降水实例](../src/environment/precipitation.js)，采样雪道和两座坡屋面的高度，落在地面或屋顶时淡出。变化只影响飘移、云层、空气和受光，积雪厚度保持不变。高云和天际的厚云复用素材库的随风碎云与阔笔积云。四种云 `sky.swept`、`sky.cumulus`、`sky.stratus`、`sky.fractus` 在素材库的「云层画法」里可切换原色、雪野低云、雪野薄云，分别对应配方参数 `cloudStyle` 的 0、1、2。雪野场景用同一组参数生成云，风向、云的位置及暴雪强度由场景提供。

[《雪照归途》](../library/music/snowlight.mp3)为 84 秒的钢琴与大提琴配乐，已登记为 `music.snowlight`。[旷野风声](../library/music/snow-wind.mp3)为独立的 36 秒循环环境音。用 `createAsset('music.snow-wind')` 取用。它在素材库中可试听、下载，并且独立于配乐播放列表。两段声音均由 Sound 生成。风力与天气共同决定环境声强弱，音乐和风声可分别播放、静音与调节音量。环境声随场景暂停，录制时静音。网页和离线场景共用音频素材，运行 `node scripts/check-soundtrack.mjs` 复查。

## 木屋与回归检查

[木屋与木栅](../library/models/hamlet/snow-farm.js)复用村落生成器、双坡屋架、墙框、木板和彩绘材质。依照参考图标出的轮廓，主屋左侧接一间横向矮屋。两组双坡屋顶各有完整的木板和雪层，在高低屋脊之间形成屋谷。进深、坡度和雪厚按透视推定。檐底整面封板，墙顶梁伸进屋面。积雪与木板共用屋脊、山墙边缘和檐角采样点，再沿屋檐向外探出并翻折收边。枝形见[植物记录](plant-ecology.md#雪野归途的冬季树形)。天空复用晴日积云、阔笔积云、天际层云和随风碎云。远处林带从云杉叶簇抽样，批量放置在飞行范围外。

单件和实景调用同一个 `buildHouses`。覆雪木屋复用[红瓦石屋的近景笔触和出檐木作](../presets/风格化的房屋/README.md#近景笔触与树影)。在同一檐下机位，关闭独立的厚涂笔触，保留木板、雪层、底色和光照再读回像素，确认近距离能看见刮刀和笔锋。

[树影](../src/lighting/branch-shadow.js)用场景太阳的深度图。近景屋面一个深度像素约为 2.25 厘米。每个接受投影的点按自身坡度比较周围 7 × 7 个深度样本。紧贴墙面的木作使用小范围，树枝与墙面沿光线分开数米时使用大范围。画面和材质本身保持清晰。复查使用机位 `[-4.62, 1.6, -42.4]` 和光向 `[-0.88, 0.492, 0.36]`，固定木屋和镜头，只开关冬树投影，再转动太阳。差值图用于检查主枝、半影、相邻像素跳变和树影移动。

运行 `npm run test:snow`。在主屋和矮屋各用 72 条垂直射线检查雪层、下方木屋面与降雪遮挡，沿路取 150 个横断面，测两侧雪沿和车辙。另核对太阳位置、明暗分布、步行眼高、飞行接管、五向换光、投影、夜间、三档天气、中途切换和返回原位。用 `node scripts/check-levels.mjs nature.snow-track house.snow-farm house.rail-fence` 单独复查三档缩略模型。
