# 巨树主线 · 开发交接与待办

> 恢复记录（2026-12-28）　已从原工作区恢复源码。提交 `1eb10dc` 包含巨木溪谷、术语页、树种库和秋日森径。下文保留恢复前的快照，主线收录情况可在获取最新远端记录后用 `git merge-base --is-ancestor 1eb10dc origin/main` 核实。

更新：2026-12-28。范围仅为「巨树主线」的巨木溪谷（stump-valley）、树种库与专业术语页，以及它所依赖的已发布素材。此文档是状态快照，不代表未推送源码已经备份或上线。

## 一、当前保存状态（换机器先读这里）

- GitHub：`duzi55/mygames`，线上入口 [林间集](https://duzi55.github.io/mygames/)。
- 核对时远端 main 为 `ebf33d7`。已含 `47d05a4` 素材库 LOD、`ac51a02` 六款林缘植物、`11a9d9b` 岩石、`b610b3e` 裂冠巨木素材，也已含金穗原野 `c093939`。不需要重新实现或再推这些提交。
- 「巨树主线」原 Codex 云工作区保留的两处 checkout 记录为 `/workspace/leaf-library`、`/workspace/mygames`。前者最后记录在本地分支 `ready/autumn-stump-valley`；曾有本地提交 `88f9a39`（溪谷、手绘草坡、云影、术语图解）、`c55ab8e`（合入当时主线素材分级和林缘植物）。最后一次日志显示还有合并状态、已暂存修改和未跟踪文件。**远端没有这两个提交，亦没有溪谷场景入口及术语页源码。不能把本地版本当作已推送。**
- 因额度耗尽，整库最后一轮构建/复测未完成，新的代码尚未提交到远端。下次优先回到**原巨树主线云工作区**恢复内容；在别的机器仅 clone main 不会获得该工作区的未提交文件。不要重置、删除或重建原工作区。

## 二、主线已做的内容（云工作区，非发布证明）

| 子系统 | 当前阶段 |
| --- | --- |
| 巨木溪谷 | 已搭建真实 3D 场景，溪流、远山、巨木与倒木、树根岸石、草坡和旅人尺度及横竖机位，横竖屏使用同一场景。主视觉与远近层次已迭代。 |
| 草坡与地形 | 新的谷地草簇/手绘草坡方式；目标是连成有体积的草丛，不是孤立的单根草，不是光滑塑料地面。地形、坡草、路径与溪岸使用共享光影。 |
| 树种与 LOD | 新树种叶形、松树树皮和笔触、崖松及林缘树木；保留树冠剪影、分叉及近处纹理；使用屏幕投影尺寸渐变切换，近中远景共享根和轮廓。 |
| 云、溪水与光影 | 远近三维云、云体透光率与太阳投影、天空散射、溪水笔触/反射；随风及太阳方向更改，保持材质固有色。 |
| 专业术语 | 19 项带图解的术语，入口在「我的收藏」之后，有菜单、搜索、案例跳转和触控；原对话报告这些功能通过本地检查。**尚未推送。** |
| 素材库与文档 | 原对话报告更新溪谷封面并重新生成 96 件三维素材分级、40 件植被多角度贴图；补充了树种、布景、光照和场景制作说明，182 个文档本地链接得到检查。末次构建和整库复测尚未完成。 |
| 色板 | 本地报告由 32 行按需扩容至 512 行，旧行号、颜色读回正常；仍需完整材质库回归验证。 |

## 三、专业术语页为什么线上看不到

远端 main 查不到 `library/ui/glossary-terms.js`；原工作区与 main 的差异记录显示这些文件仍在待提交的改动里：

- `library/ui/glossary.js`、`glossary-terms.js`、`glossary-diagrams.js`、`glossary-examples.js`
- `library/ui/app.js`、`icons.js`、`style.css` 的入口、分类与样式
- `scripts/check-glossary.mjs`、`scripts/export-glossary.mjs`、`scripts/web.mjs`、`package.json` 及对应图解资源

下次应保存原文件并正常推送，不另起一套术语页。检查网站「我的收藏」后可见专业术语分类、19 条图解、搜索、项目案例跳转、桌面和移动端触控；检查离线构建与 Pages 路径。

## 四、未完成清单（优先级从上到下）

### P0 保存、合流、发布
- [ ] 回到上述原云工作区，分别查看两个 checkout 的 `git status --short --branch`、`git log --oneline -8`、`git diff --stat`、`git diff --cached --stat`、未跟踪文件和 MERGE_HEAD；不要把旧 checkout 盲目覆盖到较新主线。确认原先独立留存的版本也仍存在。
- [ ] 将真正需要提交的场景、术语页、模型、材质、预设、缩略图、清单与文档完整保存为一个 Git 快照。排除临时渲染、测试录像、缓存、node_modules、个人资料和凭据。可先推独立 `draft/stump-valley-handoff` 保存快照；draft 不会自动合并。继续使用项目已有授权发布分支和流程，禁止直接强推覆盖 main。若合并未结束，先核对冲突和较新的 main。
- [ ] 补做最小必要验证：确认构建完成、`git diff --check` 无错误、术语功能测试、巨木溪谷入口/素材加载正常，确认与既有场景相容。若原全库测试未完成，明确记录未测项目，不假报通过。
- [ ] 按用户本次发布要求推送已完成的巨树主线内容，未完成工作以本清单保留；后续改动仍需用户确认才推。让仓库原有自动检查、合并和 Pages 发布流程工作，不额外循环跑长时间测试或录制。

### P1 场景和素材联调
- [ ] 树、倒木、松根大岩体：采用已合入主线的裂冠巨木与岩石材料，检查真实接入而非重复生成。五向光、低云移动/复位、木脊天光、树根贴坡、断面和岩石笔触；不要用人造黑色固定压暗。保留已确认造型，松根大岩体待美术确认。
- [ ] 草丛：以用户参考的连接草簇为新素材风格（`plant.valley-grass`），近看保留弯叶和体积，中景成为连贯色块，远景保留地形质量；避免逐根碎草、重复刺形、靠近突然长高变密。不能替换已发布风草、连绵草甸或金穗材料。用同光、同风、同焦距近/中景和短步行验收。
- [ ] 溪谷布局：保持原参考横屏构图和竖屏适配；巨木根、倒木与溪石自然贴合地形，水线、草地、远山、云色相互协调。确认草与所有实体有真实受光和正确阴影。保持其他场景（特别是溪畔营地）不变。
- [ ] LOD：与主线 `47d05a4` 合流，确保远、中、近景中树枝叶、植被根和总体覆盖不漂移、不突然变浓。比较正常走路和返回，不仅静态截图。原金穗原野的回归需单独保留，不要因本场景改造替换原来的表现。
- [ ] 术语与新素材注册：名称/分类/独立预览/缩略图/参数/案例引用完整；新树种、岩石、草、云和水遵循七模块架构和制作手册。来自照片的植物只用形态和组合描述，不写具体地点，不把公园人工种植当作原生生态结论。

### P2 测试与性能（下轮按需要，避免重复跑长任务）
- [ ] 复查整库色板扩容以后旧素材的颜色，分级/多角度贴图的生成完整性。
- [ ] 复核新版巨木溪谷与秋日森径等原有场景：横竖屏、自由视角、自动运镜、进入/退出与资源释放，正常移动和固定机位光照；确认录制器继续支持原来的录制入口。
- [ ] 在独立显卡和手机真机测稳定帧时、显存、画面闪烁、草与树的 LOD；云端 Chromium 截图/模拟触屏不是物理手机性能证明。
- [ ] 实景反馈优先一张干净图，遇到运动问题再提供短连续视频；不以反复截图、长时间渲染替代用户要求的推送。

## 五、接续入口与文件地图

已在 main 的文档：[裂冠巨木交接](riven-stump.md)、[溪谷岩石交接](valley-rocks.md)、[LOD 说明](../library/levels/README.md)、[架构](../ARCHITECTURE.md)、[性能](../PERFORMANCE.md)。

原「巨树主线」本地文件（需恢复后才可读）：
- `docs/scene-workflow.md`、`docs/valley-study.md`、`docs/valley-terrain.md`；另更新 `LIGHTING.md`、`PERFORMANCE.md`、`README.md`。
- `src/scenes/stump-valley/`（index、terrain、grove、footing、horizon、clouds 等）；场景注册 `src/scenes/registry.js`、`library/scenes.js`。
- `src/environment/valley-grass.js`、`valley-brook.js`、`valley-clouds.js`、`dale.js`、`slope-levels.js`、`graded-meshes.js`；`src/core/projected-size.js`。
- `src/lighting/sun-filter.js`、`cloud-density.js`；`src/materials/sward.js`、`gouache.js`、`creek-reflections.js`、`plant-transition.js`。
- `library/models/tree-foliage.js`、`leaf-brushes.js`、`pine-bark.js`；`presets/风格化的树/`；`library/catalog.js`、`library/manifest.json` 及缩略图。
- `scripts/check-valley.mjs`、`check-foliage.mjs`、`check-glossary.mjs`、`valley-study.mjs`、`valley-plugins.mjs`。

**恢复顺序：先找到原工作区 → 保存代码快照 → 对齐最新 main → 依照 P0 最小验证并发布 → 再处理 P1/P2。** 本文件不包含丢失的源码，不能拿它替代原工作区。
