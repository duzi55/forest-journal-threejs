// Build once in the browser, without a renderer. Capture indices before
// Three.js swaps in its per-camera draw list. Never export a frame's LOD.
import * as T from 'three'
import {scene,resetSeed} from '../../src/materials/batches.js'
import {compose,trail,lookout,eyeY} from '../../src/scenes/stump-valley/index.js'
import {buildGround,buildBanks,swathSite} from '../../src/scenes/stump-valley/terrain.js'
import {deadwood,crags,frameTrees} from '../../src/scenes/stump-valley/grove.js'
import {rootBed} from '../../src/scenes/stump-valley/root-bed.js'
import {uplands,mountainBrush} from '../../src/scenes/stump-valley/horizon.js'
import {footing} from '../../src/scenes/stump-valley/footing.js'
import {meadowStands} from '../../src/scenes/stump-valley/meadow.js'
import {swathPaint} from '../../src/materials/sward.js'
import {slopeWash} from '../../src/materials/slope-wash.js'
import {fillTiles} from '../../src/environment/wind-swath.js'
import {rainChart} from '../../src/environment/precipitation.js'
import {light} from '../../src/lighting/light.js'
import {levels} from './valley-levels.mjs'
import {packValley} from './valley-batches.mjs'

function walk(floors){
 const camera=new T.PerspectiveCamera(),route=[]
 // Same raised-cosine support and eye height as the source pathCamera.
 // Continue past the end of the web tour to the first exposed root.
 for(let i=0;i<=630;i++){
  const z=-i/10,x=trail(z)
  const y=eyeY(z,floors.floor)
  if(floors.blocked(x,z,y)||y-floors.floor(x,z)<1.)throw Error('Blocked route at '+z)
  camera.position.set(x,y,z)
  compose(camera)
  route.push([x,y,z,camera.rotation.y,camera.rotation.x].map(v=>Number(v.toFixed(5))))
 }
 return route
}

window.collect=async ()=>{
 resetSeed()
 const ground=buildGround(),wood=deadwood(ground.heightAt),bed=rootBed(ground,wood.hero)
 let hills
 uplands(ground,null,{add:mesh=>{hills=mesh}})
 const rock=crags(ground.heightAt),banks=buildBanks(ground,{add(){}})
 const trees=frameTrees(ground.heightAt,()=>{},null,banks.chart)
 const guests=lookout(rock,trees.trunks[0])
 const floors=footing(ground,[rock,wood.hero,...wood.logs,...wood.snags,...trees.trunks],guests)
 const soil=bed.plant(floors.occupied)
 const surface=banks.chart.surface
 const {position,pigments}=ground.mesh.geometry.attributes
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
  if(x< -14||x>19||z< -36||z> -8)continue
  const hit=surface(x,z)
  if(hit&&hit.y>y)pigments.setX(i,pigments.getX(i)-.24)
 }
 const site=swathSite(surface,soil)
 const params=banks.grass.userData.recipe.params
 const grass=fillTiles(ground,params,site)
 const optics=ground.mesh.material.uniforms
 const ink=swathPaint(params.seed,false,optics).uniforms.ink
 let stands
 meadowStands(ground,{add:mesh=>{stands=mesh}},ink,site.cover)
 const crownBrushes=[null,null,null]
 trees.stand.root.traverse(o=>{
  if(!o.isMesh||o.userData.treePart!=='crown')return
  const parent=o.parent?.name??''
  const group=parent.startsWith('tree.windswept-pine')?0:
   parent.startsWith('tree.black-pine-ink')?1:
   parent.startsWith('plant.hedgerow')?2:-1
  if(group<0)return
  const image=o.material?.uniforms?.brush?.value?.image
  if(!(image instanceof HTMLCanvasElement))return
  if(image.width!==768||image.height!==768)throw Error('Invalid crown brush '+parent)
  if(crownBrushes[group]&&crownBrushes[group]!==image)throw Error('Conflicting crown brush '+parent)
  crownBrushes[group]=image
 })
 if(crownBrushes.some(image=>!image))throw Error('Missing crown brush')
 const crownSheet=document.createElement('canvas')
 crownSheet.width=768
 crownSheet.height=2304
 const crownInk=crownSheet.getContext('2d')
 if(!crownInk)throw Error('Missing crown canvas')
 crownInk.drawImage(crownBrushes[0],0,1536)
 crownInk.drawImage(crownBrushes[1],0,768)
 crownInk.drawImage(crownBrushes[2],0,0)
 const brushes={
  valley_tufts:ink.value.image.toDataURL(),
  valley_paper:optics.brush.value.image.toDataURL(),
  valley_slope:slopeWash({bounds:[-48,-80,48,16],metresPerUnit:1,floorY:ground.heightAt,params:{seed:ground.mesh.userData.recipe.params.seed,strokeScale:0.48,groundStyle:0,ochre:35}}).image.toDataURL(),
  valley_mountain:mountainBrush().value.image.toDataURL(),
  valley_crowns:crownSheet.toDataURL()
 }
 const field=rainChart({west:-48,north:-96,step:.4,width:280,height:280,
  surface:floors.rainSurface,crowns:trees.crowns}).map.image.data
 scene.updateMatrixWorld(true)
 const route=walk(floors)
 const packed=packValley(T,ground,wood,rock,banks,trees,grass.tiles,hills,guests,stands)
 const {tiles,arrays}=await levels(packed,route)
 const swatches=light.swatches.value.image
 if(!(swatches?.data instanceof Uint8Array)||swatches.width!==256||!Number.isInteger(swatches.height)||
  swatches.height<=0||swatches.data.length!==swatches.width*swatches.height*4)throw Error('Invalid valley swatches')
 packed.extras.push(swatches.data)
 const chunks=[field]
 for(const data of packed.extras)chunks.push(new Uint32Array([data.byteLength]),data)
 for(const data of arrays)chunks.push(new Uint32Array([data.byteLength]),data)
 window.binary=new Blob(chunks)
 return {bytes:binary.size,brushes,manifest:{schema:3,route,tiles}}
}
