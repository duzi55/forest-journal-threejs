import * as T from 'three'
import {plantValley,valleySites} from './habitat.js'
import {pineFooting} from './pine-roots.js'
import {valleyPines,valleyThickets,valleyOverhang} from '../../../library/scenes.js'
import {fieldVegetation} from '../../environment/vegetation.js'
import {treePlan} from '../../../library/models/tree-distance.js'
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
  // The two travellers share the stable heart. The joint and the lower
  // apron stay outside their feet, with a second bed on the river side.
  [...platform,2.39,1.39,1.46,-.14,824,.019,.17,.16,.024],
  [-3.93,2.461,-27.026,1.19,1.34,1.17,.33,519,.126,.17,.42,.038],
  [-5.62,2.416,-26.228,1.54,.89,.755,.207,132,.032,.19,.39,.089],
  [-6.91,2.679,-27.69,1.24,1.19,1.06,-.26,191,.093,.17,.31,.131],
  [-3.23,2.251,-27.55,.85,1.39,.89,-.117,883,.113,.24,.36],
  [-7.21,2.56,-28.64,1.54,.84,.75,.22,731,.11,.17,.31],
  [-13.82,10.45,-17.41,4.57,7.3,4.28,.39,77,.26,.32,.69,.217],
  [-12.6,9.39,-14.8,4.53,6.37,3.48,.26,111,.29,.31,.72,.282],
  [-10.27,8.05,-16.4,3.31,5.95,2.97,.16,372,.41,.24,.67,.173,'split'],
  [-10.59,7.08,-20.8,2.45,4.31,2.46,.64,384,.28,.119,.63,.32],
  [-11.1,6.85,-11,3.13,4.3,2.46,-.24,984,.44,.16,.64,.088],
  [-4.49,5.353,-11.33,4.32,3.34,1.84,-.225,354,.17,.16,.225,undefined,'slab'],
  [-1.48,4.23,-10.94,1.58,2.45,1.04,-.36,415,.207,.14,.29],
  [.47,3.33,-13.53,1.14,1.69,1.31,.29,781,.12,.15,.37],
  [16.56,3.345,-25.55,1.21,1.32,.97,.42,227,-.199,.19,.32,.157],
  [15.84,3.034,-25.355,.898,1.25,.79,.08,91,-.28,.22,.36,.11],
  [16.83,2.965,-24.97,.744,.88,.453,.59,708,-.023,.21,.29,.194],
  [7.76,2.642,-32.91,1.098,.98,.831,.13,271,.108,.155,.42,.25],
  [6.575,2.452,-32.574,.778,.88,.69,-.396,416,-.076,.146,.48,.13],
  [7.305,2.446,-32.22,.613,.66,.461,.08,587,.086,.19,.29,.123],
  // A broken sill hides the downstream end of the channel among rocks.
  [32.48,2.41,27.19,2.35,3.13,2.6,-.26,517,.192,.138,.79,.19],
  [36.33,2.14,27.52,1.93,2.84,2.31,.391,584,-.236,.167,.66,-.214],
  [35.53,1.12,26.32,1.68,1.81,1.32,.221,923,-.169,.196,.559,-.107],
  [33.92,.44,24.39,.89,1.08,.66,.34,934,.119,.157,.195,.09]
 ]
 resetSeed(6284)
 const scatter=(x,z,radius,k=4,kind)=>{
  for(let i=0;i<k;i++){
   const dx=x+(i?r(-1.63,1.5)*radius:0),dz=z+(i?r(-.83,1.32)*radius:0)
   const t=i?radius*r(.18,.63):radius,h=t*r(.45,.96)
   if(abs(dx-trail(dz))<t+.9||waterMargin(dx,dz)<.4)continue
   const block=[dx,heightAt(dx,dz)+h*.72,dz,t,h*1.86,t*r(.58,1),r(-1.6,1.6),Math.floor(r(4,1330)),r(-.3,.21),r(.09,.41),r(.17,1.06)]
   // Keep the upper right sunlit grass crest open. Filter after drawing
   // the recipe so the seed sequence for distant ledges remains stable.
   if(dx>11&&dx<19&&dz>-29&&dz< -24.4)continue
   if(Math.hypot((dx-platform[0])/2.36,(dz-platform[2])/1.49)<1)continue
   block[12]=kind
   cuts.push(block)
  }
 }
 for(const site of [[-.84,-13.41,1.12],[1.5,-11.9,.97],[-2.86,-26.9,.45],[14.48,-24.16,.32,3,'bed'],
  [-13.53,-34.2,.4],[-18.42,-48,.79],[-11,-28,.84],[-4.98,3.1,1.9]])scatter(...site)
 for(let i=0;i<54;i++){
  const x=r(-63,63),z=r(-143,25)
  if(z< -33&&z> -113&&x> -27&&x<39)continue
  scatter(x,z,r(.25,1.14),3)
 }
 // Debris at the foot of each fracture settles on the actual terrain.
 for(const [x,z,w,h,yaw] of [
  [-6.73,-10.41,.55,.29,.43],[-6.11,-10.39,.437,.22,-.26],[-5.866,-10.14,.23,.135,.34],
  [-4.643,-25.97,.41,.131,-.22],[-4.18,-26.162,.24,.109,.24],[-3.712,-26.18,.15,.075,.56],
  [15.351,-24.883,.337,.17,.267],[15.764,-24.72,.192,.105,-.36],
  [6.931,-32.202,.282,.137,.2],[6.657,-31.986,.174,.092,-.26],
  [8.392,-32.387,.375,.152,.4],[8.826,-32.691,.181,.118,.14]
 ])cuts.push([x,heightAt(x,z)+h,z,w,h*2.35,.68*w,yaw,Math.round(878*x),.132,.21,.26,.11,'bed'])
 const cliffs=slateBed(cuts,heightAt)
 cliffs.userData.recipe=recipe('nature.slate-ledge')
 scene.add(cliffs)
 return cliffs
}

const woodland=palette('0d1b1f 20352b 394a2d 626733 899044 b8b656 c3bc6d')
// Small breaks in the turf at load-bearing edges, plus the hanging sod
// on the high bank. Sample each root, not the centre of the whole bunch.
function seams(heightAt,chart){
 const grass=understory(palette('242824 494d2a 77823b a1a643 d6c95e fff38d'),true,true)
 resetSeed(71278)
 for(const [cx,cz,w,d,yaw,n,h,cap] of [
  [-5.61,-25.74,.82,.172,-.21,26,.134],[-4.272,-26.21,.51,.12,-.37,19,.132],
  [-6.78,-26.468,.452,.138,.37,17,.112],[-3.393,-26.741,.33,.13,-.63,13,.148],
  [14.297,-23.882,.38,.163,.67,13,.094],[15.28,-24.91,.482,.152,.45,25,.148],[16.55,-24.45,.623,.232,-.17,32,.166],
  [6.643,-31.998,.819,.214,-.24,41,.178],[7.52,-31.91,.496,.121,-.13,12,.116],[7.842,-32.24,.713,.205,.47,28,.172],
  [8.617,-32.962,.673,.225,-.61,22,.21],[6.198,-32.712,.39,.189,.5,13,.143],
  [15.03,-21.127,.71,.246,.1,60,.14,true],[15.414,-20.775,.42,.162,.63,21,.157,true],
  [14.143,-20.714,.42,.17,-.56,19,.136,true]
 ]){
  for(let i=0;i<n;i++){
   const u=r(-1,1),v=r(-.92,.92)*(1-u*u)+.34*sin(4*u)
   const x=cx+w*u*cos(yaw)-d*v*sin(yaw),z=cz+w*u*sin(yaw)+d*v*cos(yaw)
   const ground=heightAt(x,z),hit=chart.surface(x,z)
   const y=Math.max(hit?.y??-Infinity,ground)
   if(cap?(!hit||hit.face.up<.68||hit.clearance<.49):y-ground>.072)continue
   grass.turf(V(x,y-.027,z),r(.29,.57),h*r(.57,1.35)*(1-.33*u*u))
  }
 }
 return grass.finish(49,{metresPerUnit:1,shrinkAtDistance:true,pixelsPerMetre:16})
}

export function frameTrees(heightAt,request,bindMaterial,chart){
 const {fitWood,surface}=pineFooting(heightAt,chart)
 const id='tree.black-pine-ink'
 const rows=valleyPines.map(([x,z,h,yaw])=>({id,x,z,y:surface(x,z)-.016*h,scale:h/canopies[id].size[1],yaw}))
 rows.unshift(valleyOverhang)
 for(const [index,[x,z,hedgeLength,bushHeight,yaw]] of valleyThickets.entries()){
  rows.push({id:'plant.hedgerow',x,z,yaw,params:{hedgeLength,bushHeight,density:.91,seed:1417+index*751}})
 }
 function bind(material){
  // Open the lowest bark values on the cliff pine only. Its existing
  // lengthwise atlas still describes bark and every branch still relights.
  if(material.uniforms.paintAtlas&&material.defines.RIGID_BOLE){
   material.vertexShader=material.vertexShader.replace('ink=dye(color.r,color.g+',
    'ink=dye(color.r,.107+.923*color.g+')
  }
  // A vertical projection creates transverse bars on the black pine's
  // lateral roots. The three trees share their material at each level.
  if(material.defines.RIDGED_BARK&&!material.userData.rootGrain){
   material.userData.rootGrain=true
   const grain='varying float stemGrain;\n'
   material.vertexShader=grain+material.vertexShader.replace('void main(){',
    'void main(){stemGrain=smoothstep(.06,.26,position.y);')
   material.fragmentShader=grain+material.fragmentShader.replace('relief*(.58*cut','stemGrain*relief*(.58*cut')
  }
  bindMaterial?.(material)
 }
 const stand=fieldVegetation(rows,heightAt,request,canopies,{impostors:true,rooted:true,bindMaterial:bind,fitWood})
 stand.root.name='松林与溪岸灌丛'
 scene.add(stand.root)
 const trunks=rows.slice(0,valleyPines.length+1).map((_,i)=>stand.trunk(i))
 function plant(bed){
  const herbs=understory(woodland,true,true)
  const sites=plantValley(herbs,valleySites(heightAt,chart,bed))
  const rock=capture(scene,()=>plantRockShelves(scene,herbs,heightAt,chart))
  stand.root.userData.habitats={...sites,rock}
  const shade=herbs.finish(27,{metresPerUnit:1,shrinkAtDistance:true,pixelsPerMetre:36})
  const fringe=seams(heightAt,chart)
  return eye=>{shade(eye);fringe(eye)}
 }
 // The same packed pineneedle sprays as the permanent distant model.
 // Neither view-dependent LOD nor the time of year removes these evergreens.
 function crowns(stamp){
  for(const row of rows.slice(0,trunks.length)){
   const {position,yaw,scale,data}=treePlan(row,heightAt,canopies[row.id])
   const [w,h,d]=data.size,packed=atob(data.leaves),u=i=>packed.charCodeAt(i)/255
   for(let i=0;i<packed.length;i+=16){
    const x=(u(i)-.5)*w*scale,z=(u(i+2)-.5)*d*scale
    stamp(position.x+cos(yaw)*x+sin(yaw)*z,position.y+h*u(i+1)*scale,
     position.z+cos(yaw)*z-sin(yaw)*x,Math.max(.24,.42*u(i+3)*w*scale))
   }
  }
 }
 return {trunks,stand,plant,crowns}
}
