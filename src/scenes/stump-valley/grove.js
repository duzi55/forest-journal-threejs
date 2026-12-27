import * as T from 'three'
import {forestTrees} from '../../../presets/风格化的树/forest.js'
import {treeRow} from '../../../library/scenes.js'
import {recipe,byId} from '../../../library/catalog.js'
import {rivenStump} from '../../../library/models/riven-stump.js'
import {slateBed} from '../../../library/models/slate.js'
import {paletteRow} from '../../lighting/light.js'
import {canopyAtlas,renderMarks} from '../../materials/brush.js'
import {understory} from '../../environment/understory.js'
import {V,palette,capture,scene,r,resetSeed} from '../../materials/batches.js'
import {pineOverhang} from './pine.js'
import {bole,trail,waterMargin,platform} from './land.js'
const {sin,cos,hypot,abs}=Math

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
  [-28.7,-88,1.13,0,-.31,.87],[-47,-95,.38,.78,-.19,.68],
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
  [-4.49,5.353,-11.33,4.32,3.34,1.84,-.225,354,.17,.16,.225],
  [-1.48,4.23,-10.94,1.58,2.45,1.04,-.36,415,.207,.14,.29],
  [.47,3.33,-13.53,1.14,1.69,1.31,.29,781,.12,.15,.37],
  [16.4,3.33,-25.45,1.67,1.18,.92,.22,219,-.185,.19,.106,.137],
  [7.78,2.412,-32.76,1.27,1.1,1.1,-.114,114,-.095,.2,.16,.128],
  [6.33,2.21,-32.17,.68,.62,.53,-.26,318,-.038,.17,.28,.07],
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

const myrtle=palette('142324 1e2d29 303e30 414e32 54613a 6a7845 82904f a5a265')
const woodland=palette('0d1b1f 20352b 394a2d 626733 899044 b8b656 c3bc6d')
function shrubs(heightAt){
 const offsets=[],ink=[],direction=[],shape=[],normal=[],side=[]
 const row=paletteRow(myrtle)
 function bunch(x,z,w,h,tint){
  const y=heightAt(x,z)-h*.13
  for(let i=0;i<11;i++){
   const a=i*2.4,d=Math.sqrt(i*.1),width=w*r(.34,.69),size=h*r(.35,.69)
   const u=x+w*d*cos(a),v=z+w*d*sin(a)*.68
   const j=y+h*(.72-.46*d)*r(.61,1.08)
   const count=17+Math.min(43,width*size*49),l=r(-.051,.081)
   for(let k=0;k<count;k++){
    const b=k*2.396,c=r(-1,1),rad=Math.sqrt(1-c*c),dx=cos(b)*rad,dz=sin(b)*rad
    const p=u+width*dx,q=v+dz*width*.89
    const radius=r(.39,.82)*width
    offsets.push(p,j+c*size,q)
    ink.push(row,tint+l+.07*c+r(-.06,.065),r(-.04,.032))
    direction.push(cos(a),r(-.12,.35),sin(a),0)
    shape.push(radius,radius*r(.64,1.11),r(-.52,.52),Math.floor(r(0,16)))
    normal.push(dx,c,dz,0);side.push((p-x)/w,(q-z)/w)
   }
  }
 }
 resetSeed(1417)
 for(const [x,z,w,h,n] of [
  [-6.4,-21,.94,.68,6],[-6.4,-17,.75,1.01,3],[-5.22,-14.7,.81,1,5],[-7,-24.1,.64,.61,3],
  [-7.1,-11,1,1,5],[-8.8,3.1,1.02,.91,9],[-12.5,-36,.67,.61,5],
  [5.11,-39.18,.957,1.28,7],[3.28,-39.41,.56,.59,3],[6.72,-38.85,.65,.78,4],[8.38,-38.13,.47,.39,3],
  [14.72,-38.47,.94,.72,4],[16.85,-39.54,1.03,1.21,5],[12.8,-39.22,.58,.71,4],
  [-6.26,-44.87,.46,.46,2],[-9.52,-49,1.08,.61,4],[-6.26,-50,.69,.72,3],[-4.81,-48,.61,.41,3],
  [-30.8,-81.8,.93,2.57,6],[-32,-78,.94,1.11,4],[25.91,-57,1.21,.91,4],
  [27,-8,.91,.75,6],[8.73,8.1,1.04,1.16,6],[-35,-18,.81,1.02,10]
 ])for(let i=0;i<n;i++){
  const p=x+(i?r(-2.8,2.8)*w:0),q=z+(i?r(-1,1)*w:0),t=i?r(.36,.88):1
  if(abs(p-trail(q))<1.79||waterMargin(p,q)<.11)continue
  bunch(p,q,w*t,h*t,r(.032,.143))
 }
 // A low shadow clump behind the rock leaves the ledge itself clear.
 bunch(-7.31,-22.78,.75,1.374,-.187)
 bunch(-6.882,-22.22,.48,.73,-.245)
 bunch(-8.22,-21.91,.46,.771,-.194)
 const shrub=renderMarks(offsets,ink,direction,shape,canopyAtlas(),true,true,normal,side,true)
 shrub.name='岩缝矮灌'
 shrub.material.uniforms.air={value:.119}
}

export function frameTrees(heightAt,cliffs){
 const pines=new T.Group()
 pines.name='临溪黑松'
 function pine(x,y,z,height,radius,yaw,seed){
  const tree=new T.Group()
  const scale=radius/2.2
  const ref=recipe('tree.black-pine',{height:height/scale,radius:2.2,density:.76,seed})
  capture(tree,()=>forestTrees(()=>0,[treeRow({id:ref.id,...ref.params})],true))
  tree.position.set(x,y,z)
  tree.rotation.y=yaw
  tree.scale.setScalar(scale)
  tree.userData.recipe=ref
  pines.add(tree)
 }
 const trunk=pineOverhang()
 pine(-11.83,heightAt(-11.83,-7.32)-.39,-7.32,14,4.69,-.71,127)
 pine(-4.3,heightAt(-4.3,3.25),3.25,16.4,6.11,.63,282)
 pine(-13.5,heightAt(-13.5,5),5,13.7,4.81,1.67,277)
 scene.add(pines)
 shrubs(heightAt)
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
 // Low vegetation follows two seams alongside the pine roots. Raycast
 // only these pockets since the soil surface is hidden below the blocks.
 const ray=new T.Raycaster(V(0,16,0),V(0,-1,0),0,10)
 for(const [x,z,width,depth,n] of [[-10.48,-15.08,.78,.31,16],[-9.13,-16.21,.45,.23,9]]){
  for(let i=0;i<n;i++){
   const a=i*2.4,d=Math.sqrt(i/n)
   ray.ray.origin.set(x+width*d*cos(a),16,z+depth*d*sin(a)-.11*d*cos(a))
   const hit=ray.intersectObject(cliffs,false)[0]
   if(!hit||hit.face.normal.y<.61)continue
   hit.point.y-=.042
   herbs.turf(hit.point,r(.187,.38),r(.17,.32)*(1-.43*d))
  }
 }
 return {trunk,ferns:herbs.finish(27,{metresPerUnit:1,shrinkAtDistance:true})}
}
