import * as T from 'three'
import {valleyPines,valleyThickets,valleyOverhang} from '../../../library/scenes.js'
import {fieldVegetation} from '../../environment/vegetation.js'
import canopies from './canopies.json'
import {recipe,byId} from '../../../library/catalog.js'
import {rivenStump} from '../../../library/models/riven-stump.js'
import {slateBed} from '../../../library/models/slate.js'
import {plantRockShelves} from '../../environment/rock-habitat.js'
import {understory} from '../../environment/understory.js'
import {V,palette,scene,r,resetSeed,capture} from '../../materials/batches.js'
import {bole,trail,waterMargin,platform} from './land.js'
const {sin,cos,abs}=Math

// Anchor each local root on the same triangulation as the camera, including
// tilted snags planted on the distant knolls.
export function deadwood(heightAt){
 const root=new T.Group()
 root.name='断木与倒木'
 function place(id,x,z,yaw,scale,seed,offset=0,width=1,lean=0){
  const ref=recipe('nature.'+id,seed?{seed}:{})
  const variant=byId[ref.id].form
  const y=heightAt(x,z)+offset,c=cos(yaw),s=sin(yaw)
  const timber=rivenStump({variant,seed:ref.params.seed,heightAt:(u,v)=>{
   const q=heightAt(x+scale*(c*u*width+s*v),z+scale*(c*v-s*u*width))
   return q===null?0:((q-y)/scale-u*width*sin(lean))/cos(lean)
  }})
  timber.position.set(x,y,z)
  timber.rotation.set(0,yaw,lean,'YXZ')
  timber.scale.set(scale*width,scale,scale)
  timber.userData.recipe=ref
  root.add(timber)
  return timber
 }
 const hero=place('riven-stump',bole[0],bole[2],0,1)
 const logs=[
  place('windfall',-17.45,-56,.27,.86,432,-.23,.99),
  place('windfall',18.98,-34.7,.39,.794,984,-.12,1.38),
  place('windfall',45.1,-102,2.85,.58,421,-.48),
  place('windfall',-41,-19,2.16,.72,775),
  place('windfall',-14.8,8.4,-.62,.79,720),
  place('windfall',-56.2,-91,1.25,.71,155)
 ]
 const snags=[]
 for(const [x,z,k,angle,tilt,w] of [
  [-24.2,-73,1.005,0,-.31,.93],[-47,-95,.38,.78,-.19,.68],
  [-7.9,-96.4,.53,2.9,.026,.88],[-.4,-116,.33,1.1,-.15,.75],
  [5,-134,1.15,.6,-.14,.87],[44.7,-114,.44,2.02,-.25,.82],
  [51,-113,.697,2.7,-.036,.82],[54.35,-91.5,.83,1.2,-.07,.85],
  [69,-137,.254,.9,-.24,.86],[76.7,-108,.256,.68,.08,.71],
  [47.4,-72,.48,.9,.09,.8],[45,-82,.31,2.22,.04,.87],
  [-53,-78,1.15,.41,.11,1],[56,-114,.21,-1.17,-.24,.79],
  [9.4,29,1.12,3.14,.23,1],[-28,23,.98,.61,-.22,1],
  [46,-2,.72,2.36,-.18,1],[52,-33,1.42,1.44,-.12,1]
 ])snags.push(place('snag',x,z,angle,k,278+snags.length*177,-.22,w,tilt))
 scene.add(root)
 return {hero,logs,snags}
}

export function crags(heightAt){
 const cuts=[
  [...platform,3.51,1.86,1.71,-.14,817,.019,.17,.16,.024],
  [-3.6,2.29,-27.46,1.29,1.87,1.44,.306,883,.181,.18,.39],
  [-7.21,2.56,-28.64,1.54,.84,.75,.22,731,.11,.17,.31],
  [-13.82,10.45,-17.41,4.57,7.3,4.28,.39,77,.26,.32,.69,.217],
  [-12.6,9.39,-14.8,4.53,6.37,3.48,.26,111,.29,.31,.72,.282],
  [-10.27,8.05,-16.4,3.31,5.95,2.97,.16,372,.41,.24,.67,.173],
  [-10.59,7.08,-20.8,2.45,4.31,2.46,.64,384,.28,.119,.63,.32],
  [-11.1,6.85,-11,3.13,4.3,2.46,-.24,984,.44,.16,.64,.088],
  [-4.49,5.353,-11.33,4.32,3.34,1.84,-.225,354,.17,.16,.225,undefined,'slab'],
  [-1.48,4.23,-10.94,1.58,2.45,1.04,-.36,415,.207,.14,.29],
  [.47,3.33,-13.53,1.14,1.69,1.31,.29,781,.12,.15,.37],
  [16.4,3.33,-25.45,1.67,1.18,.92,.22,219,-.185,.19,.106,.137,'wedge'],
  [7.68,2.495,-32.76,1.23,1.18,1.24,.47,114,.218,.139,.417,.157],
  [6.33,2.39,-32.42,.68,.62,.53,-.26,318,-.15,.17,.28,.11],
  // A broken sill hides the downstream end of the channel among rocks.
  [32.48,2.41,27.19,2.35,3.13,2.6,-.26,517,.192,.138,.79,.19],
  [36.33,2.14,27.52,1.93,2.84,2.31,.391,584,-.236,.167,.66,-.214],
  [35.53,1.12,26.32,1.68,1.81,1.32,.221,923,-.169,.196,.559,-.107],
  [33.92,.44,24.39,.89,1.08,.66,.34,934,.119,.157,.195,.09]
 ]
 resetSeed(6284)
 const scatter=(x,z,radius,k=4)=>{
  for(let i=0;i<k;i++){
   const dx=x+(i?r(-1.63,1.5)*radius:0),dz=z+(i?r(-.83,1.32)*radius:0)
   const t=i?radius*r(.18,.63):radius,h=t*r(.45,.96)
   if(abs(dx-trail(dz))<t+.9||waterMargin(dx,dz)<.4)continue
   const block=[dx,heightAt(dx,dz)+h*.72,dz,t,h*1.86,t*r(.58,1),r(-1.6,1.6),Math.floor(r(4,1330)),r(-.3,.21),r(.09,.41),r(.17,1.06)]
   // Keep the upper right sunlit grass crest open. Filter after drawing
   // the recipe so the seed sequence for distant ledges remains stable.
   if(dx>11&&dx<19&&dz>-29&&dz< -24.4)continue
   cuts.push(block)
  }
 }
 for(const site of [[-.84,-13.41,1.12],[1.5,-11.9,.97],[-2.86,-26.9,.45],[14.48,-24.16,.32,3],
  [-13.53,-34.2,.4],[-18.42,-48,.79],[-11,-28,.84],[-4.98,3.1,1.9]])scatter(...site)
 for(let i=0;i<54;i++){
  const x=r(-63,63),z=r(-143,25)
  if(z< -33&&z> -113&&x> -27&&x<39)continue
  scatter(x,z,r(.25,1.14),3)
 }
 const cliffs=slateBed(cuts)
 cliffs.userData.recipe=recipe('nature.slate-ledge')
 scene.add(cliffs)
 return cliffs
}

const woodland=palette('0d1b1f 20352b 394a2d 626733 899044 b8b656 c3bc6d')
export function frameTrees(heightAt,request,bindMaterial){
 const id='tree.black-pine-ink'
 const rows=valleyPines.map(([x,z,h,yaw])=>({id,x,z,scale:h/canopies[id].size[1],yaw}))
 rows.unshift(valleyOverhang)
 for(const [index,[x,z,hedgeLength,bushHeight,yaw]] of valleyThickets.entries()){
  rows.push({id:'plant.hedgerow',x,z,yaw,params:{hedgeLength,bushHeight,density:.91,seed:1417+index*751}})
 }
 const stand=fieldVegetation(rows,heightAt,request,canopies,{impostors:true,rooted:true,bindMaterial})
 stand.root.name='松林与溪岸灌丛'
 scene.add(stand.root)
 resetSeed(1147)
 const herbs=understory(woodland,true,true)
 for(let i=0;i<348;i++){
  const x=r(-15,8),z=r(-32,8)
  if(abs(x-trail(z))<.99||waterMargin(x,z)<.42)continue
  if(x>-.89&&z<0)continue
  const y=heightAt(x,z)
  if(i%3)herbs.turf(V(x,y,z),r(.27,.48),r(.143,.27))
  else herbs.rosette(V(x,y,z),r(.21,.39),r(.13,.38),true)
 }
 // Use the persistent trunk and the actual supporting facets even when
 // the camera currently has a finer mesh or a distant panel in front.
 capture(scene,()=>plantRockShelves(scene,herbs,heightAt))
 return {trunk:stand.trunk(0),stand,ferns:herbs.finish(27,{metresPerUnit:1,shrinkAtDistance:true,pixelsPerMetre:36})}
}
