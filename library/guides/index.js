import {treeGuides} from './trees.js'
import {plantGuides} from './plants.js'
import {landscapeGuides} from './landscape.js'
import {objectGuides,musicNotes} from './objects.js'

const guides={...treeGuides,...plantGuides,...landscapeGuides,...objectGuides}

function lastStages(asset){
 if(asset.category==='tree')return [
  ['衰老','树冠外缘的枝梢渐渐稀疏，叶片分批失绿、干枯，松脱后随风飘落。'],
  ['枯立','最后一批叶片落地，枯干和枝架留下。切回春天，枯死的树也不再萌芽。']
 ]
 if(asset.category!=='plant')return
 if(asset.kind==='grassland')return [
  ['衰老','草叶逐渐失绿，秆向一侧倾斜。不同位置的植株先后枯黄。'],
  ['枯秆','这一茬茎叶已干枯。部分草秆仍站立，其余伏在地面。']
 ]
 if(['plant.copper-bush','plant.shade-spray','plant.lime-mound','plant.hedgerow'].includes(asset.id))return [
  ['衰老','枝头的叶片渐渐失去绿色，分批离枝，随风翻落。'],
  ['枯枝','枯枝留在原处，地面还散着一些落叶。换季也不会再长出新叶。']
 ]
 return [
  ['衰老','叶片分批失绿，叶尖下垂，柔软的部分先萎蔫。'],
  ['枯萎','地上部分枯干，留下残叶或茎秆。地下根茎的状态需另行判断。']
 ]
}

// Leaf studies keep the ecology of their base tree and their own catalogue notes.
export function guideFor(asset){
 if(asset.kind==='audio'){
  const note=musicNotes[asset.id]
  if(note&&asset.description)return {intro:asset.description+'。'+note}
  return
 }
 const guide=guides[asset.baseId||asset.id]
 if(!guide)return
 const ending=lastStages(asset)
 if(ending)return {title:'一生的变化',...guide,stages:[...guide.stages,...ending]}
 return {title:'生长过程',...guide}
}
