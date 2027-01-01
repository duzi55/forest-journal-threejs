// Scene-specific visual provenance, separate from the asset library's licenses.
// A publisher is not asserted to be the copyright owner. No original image
// is bundled or hotlinked. Update the matching docs/SCENE_CREDITS.md entry.
const pending=(detail)=>({status:'source-pending',detail,permission:'未核实'})
const watermark=(account,detail)=>({status:'watermark-verified',platform:'小红书',account,detail,permission:'未核实',verifiedOn:'2026-12-31'})
const undocumented=(detail)=>({status:'no-specific-source-recorded',detail,permission:'不适用（未记录特定外部原画）'})
export const sceneCredits={
 'snow-lane':pending('用户提供的雪路与木屋竖图。右下角有小红书水印，账号、原帖、创作者及授权待核实。'),
 'jade-alley':{
  entrance:pending('院门前的青瓦、粉墙、湿石路和绿枫取自用户提供的参考图。原帖、标题及作者待核实。'),
  status:'post-verified',title:'街角花树！',publisher:'李小果hub',platform:'小红书 / rednote',
  url:'https://xhslink.com/o/27CjDpqoTbO',noteId:'6b35ddf8000000000a03db4e',verifiedOn:'2026-12-31',
  detail:'院门后的白巷与枫树参考下方原帖。已核实笔记发布者，原画创作者及授权范围待确认。',permission:'未核实'
 },
 'golden-field':watermark('Yezzzi_','麦田、土径、海湾与山城参考原图右下角账号已核实；原帖、作者昵称及权利人待核实。'),
 'giants':pending('已复查两张原始巨树林道竖画幅参考图，未发现可读水印；原帖、创作者及授权待核实。'),
 'stump-valley':watermark('94177799043','裂冠巨木、溪谷与旅人构图参考原图右下角账号已核实；原帖、作者昵称及权利人待核实。'),
 'camp':pending('用户指定的白底溪畔营地参考；原画作者及授权待核实。'),
 'forest':undocumented('采用项目既有树木、草地与光照算法构建林径；未找到对应的独立外部原画记录。'),
 'trees':undocumented('展示项目程序化白桦与松树形态；方法与素材来源另见视觉参考及素材许可。'),
 'meadow':undocumented('展示项目程序化苔石、草地与溪水；方法与素材来源另见视觉参考及素材许可。'),
 'shrine':pending('四季山门场景的原始画面来源未完整登记；若参照外部原画，应补作者及许可。')
}
export const creditLabel=credit=>credit?.entrance?'门后原帖 · '+credit.publisher:
 credit?.status==='post-verified'?'参考原帖 · '+credit.publisher:
 credit?.status==='watermark-verified'?'原图水印 · '+credit.account:
 credit?.status==='source-pending'?'参考原画 · 来源待核实':'创作与参考说明'
export const creditDocument='https://github.com/duzi55/forest-journal-threejs/blob/main/docs/SCENE_CREDITS.md'
