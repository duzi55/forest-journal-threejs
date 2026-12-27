import {scene,resetSeed,r,palette,V,TAU,litSolids} from '../../materials/batches.js'
import {paint} from '../../materials/brush.js'
import {sampleLand,meadowGreen} from '../../environment/land.js'
import {fieldVegetation} from '../../environment/vegetation.js'
import {hillOrchard,hillHedges} from '../../../library/scenes.js'
import {understory} from '../../environment/understory.js'
import {grassMargin,swale,west,east,crossSlope,headgate,terrace} from './country.js'
import {cultivated,rootable,headland,trail,strandGrass,town} from './landscape.js'
import canopies from './canopies.json'

export function orchard(ground,sites,request,outerFloor){
 const rows=[],rootBeds=[]
 const plantable=(x,z,margin)=>cultivated(x,z,margin)&&rootable(ground.heightAt,x,z,.286)
 const standards=[...hillOrchard,
  ['apple',-.377,25.96,2.39,1.18],['apple',9.084,25.956,2.7,1.26],
  ['juniper',20.209,23.539,3.86,.84],['oak',29.69,19.69,3.376,1.37],
  ['juniper',-11.51,9.84,3.89,.71],['oak',-13.6,26.61,2.26,.91],
  ...headland.map(p=>['oak',...p]),
  ['oak',swale(81),81,3.46,1.57],['oak',swale(79),79,2.1,1.17],
  ['apple',27.93,east(27.93),2.48,1.28],['oak',-52,west(-52),3.9,1.98],
  ['apple',-5.973,22.077,3.066,1.29],['juniper',4.61,14.56,4.663,.94],
  ['apple',8.337,24.143,2.829,1.129],['juniper',19.072,14.887,4.274,1.01],
  ['oak',-9.72,36.01,3.967,1.459],['apple',29.775,30.029,2.61,1.21]]
 // Break the inland crest with little stands above the arable boundary.
 for(const [cx,cz,h] of [[-84,99,4.31],[-104,123,4.88],[-82,58,3.71],
   [-104,24,3.08],[-64,148,3.68],[16,162,3.98],[83,119,3.87],[92,34,4.93]]){
  for(let i=0;i<5;i++)standards.push([i===1?'juniper':'oak',
   cx+i*1.65+2.1*Math.sin(i+cz),cz+i*1.58,h*(.54+.43*Math.cos(i*.71)**2),1.84])
 }
 // Sparse windbreaks on the low land beyond the inlet. Carry the
 // irregular dark edge of the near fields into the haze in small groups.
 for(const [x,z,k] of [[-96,1,4],[-129,-18,3],[-108,-36,5],[-81,3,2],[-114,30,4]]){
  for(let i=0;i<k;i++)standards.push(['oak',x+1.67*i,z-.71*i+Math.cos(i*3.72),1.74+.85*Math.sin(.78*i+z),1.25])
 }
 for(const [i,[name,x,z,height,w]] of standards.entries()){
  if(z<44&&!cultivated(x,z,Math.max(.18,w*.736)))continue
  const id='tree.'+name
  rows.push({id,x,z,scale:height/canopies[id].size[1],yaw:(i*2.39)%TAU})
  if(ground.heightAt(x,z)!==null)rootBeds.push([x,z,w])
 }
 function hedge(x,z,yaw,bushHeight,hedgeLength,seed){
  if(z<44&&[-.46,-.23,0,.23,.46].some(f=>
   !plantable(x+f*hedgeLength*Math.cos(yaw),z+f*hedgeLength*Math.sin(yaw),.18)))return
  rows.push({id:'plant.hedgerow',x,z,yaw,params:{bushHeight,hedgeLength,seed,density:.88}})
  for(let i=-1;i<=1;i++)rootBeds.push([x+i*.34*hedgeLength*Math.cos(yaw),z+i*.34*hedgeLength*Math.sin(yaw),bushHeight*.81])
 }
 hillHedges.forEach((row,i)=>hedge(...row,4719+i*831))
 // The house study supplies planting beds only. Every visible shrub here
 // uses the gallery's shared roots, tips and full forked stems on approach.
 for(const [i,[x,z,radius,height]] of sites.entries()){
  if(!plantable(x,z,.18)||rootBeds.some(([px,pz,size])=>Math.hypot(x-px,z-pz)<size*.83))continue
  const axis=.46*Math.sin(2*i)
  // Fit a shortened hedge along the wall if a full bed would cross
  // the stone apron. Keep both the gate and the side lanes passable.
  for(let length=Math.min(6.85,Math.max(2,1.81*radius));length>=2;length=Math.max(2,length*.71)){
   const yaw=[axis,axis+1.24,axis-.93].find(a=>[-.45,-.22,.22,.45].every(f=>
    plantable(x+f*length*Math.cos(a),z+f*length*Math.sin(a),.27)))
   if(yaw!==undefined){
    hedge(x,z,yaw,Math.min(1.74,height*.84),length,6315+132*i)
    break
   }
   if(length===2)break
  }
 }
 for(const [line,rows] of [
  [crossSlope,[[-8.4,1.53,3.96],[-5.12,1.04,3.23],[-1.83,.64,2.38],[1.28,.76,2.74]]],
  [west,[[-48.7,1.21,5.31],[-57,1.82,5.66],[-39.71,.83,4.23],[-22.52,.95,3.53]]],
  [east,[[19.7,1.11,4.2],[27.5,1.7,3.8],[35.4,.83,6.21],[50.65,1.63,4.53]]],
  [terrace,[[-53.81,.86,3.62],[-42.88,.925,3.12],[-40.6,.57,2.45],[-24.5,.89,3.27]]],
  [headgate,[[-31.32,1.52,4.57],[-20.72,1.32,4.75],[-12.5,1.31,3.8]]]]){
  for(const [x,h,w] of rows)hedge(x,line(x),Math.atan2(line(x-1.2)-line(x+1.2),2.4),h,w,8972+rows.length*105+Math.round(x*8))
 }
 for(const z of [21,31,38,47,81,88,97,102,119]){
  hedge(swale(z),z,1.43-.08*Math.sin(z),.86+.53*Math.cos(z*.2),3.68,7311+z)
 }
 const plants=understory(t=>meadowGreen(t+.039),true,true)
 resetSeed(5819)
 for(const [x,z,radius] of rootBeds){
  ground.underpaint?.(x,z,radius*.82,.89)
  for(let i=0;i<7+radius*9;i++){
   const a=r(0,TAU),d=radius*r(.22,1.24),u=x+d*Math.cos(a),v=z+d*Math.sin(a)
   if(!plantable(u,v))continue
   const p=V(u,ground.heightAt(u,v)-.016,v)
   if(i%4===0)plants.rosette(p,r(.28,.63),r(.16,.33))
   else plants.turf(p,r(.26,.69),r(.087,.26))
  }
 }
 // The last full heads give way to cut straw, then the broad slope wash.
 // Keep the ground-locked turf atlas and its cupped leaves common to both.
 const straw=palette('503f22 75502a 987131 c19147 e1ad57 f3ce76 ffe6b3')
 resetSeed(1813)
 for(let i=0;i<4390;i++){
  const z=r(24,87),d=r(-14,14),x=trail(z)+d
  const band=.46*Math.sin(x*.81+z*.48)+.35*Math.cos(z*.92-x*.16)
  if(Math.abs(d)<1.09||r()>.52+band||!cultivated(x,z,.1))continue
  const shade=r(.37,.81),height=r(.08,.23)*(1+.24*band)
  ground.underpaint?.(x,z,height*1.6,.33)
  for(let j=0;j<r(2,5);j++){
   const u=x+r(-.36,.34),v=z+r(-.13,.14)
   if(!rootable(ground.heightAt,u,v))continue
   const p=V(u,ground.heightAt(u,v)-.014,v)
   plants.turf(p,shade,height*r(.65,1.05),straw)
  }
 }
 // Short, interrupted grazing patches below the walls. The village
 // has its own paving, lanes and planting beds instead of tall grain.
 resetSeed(961)
 const herbs=t=>meadowGreen(t+.07)
 for(let i=0;i<5100;i++){
  const x=r(-25,27),z=r(-6,38)
  const patch=.52*Math.sin(x*.712+z*.387)+.36*Math.cos(z*1.08-x*.75)
  if(z<5&&Math.abs(x)<15||!cultivated(x,z,.18)||r()>.56+patch)continue
  const h=r(.11,.29),t=r(.19,.69)
  ground.underpaint?.(x,z,h*1.26,.49)
  for(let j=0;j<4;j++){
   const u=x+r(-.366,.345),v=z+r(-.157,.175)
   if(!plantable(u,v))continue
   const p=V(u,ground.heightAt(u,v)-.014,v)
   if(j===0&&r()<.28)plants.rosette(p,t,h*1.24)
   else plants.turf(p,t,h*r(.6,1.06),herbs)
  }
 }
 // Let sorrel run in cool colonies, with a few flowering edges at
 // the drier shoulders. Avoid a regular distribution of isolated tufts.
 const bloom=[]
 const banks=palette('1d3837 38563f 637e42 8b9f4e b2b857 d9cb70')
 resetSeed(7701)
 for(let i=0;i<12300;i++){
  const z=r(1,134),x=r(-60,59)
  const wet=grassMargin(x,z)
  if(wet<.27||Math.abs(x-trail(z))<1.23||!cultivated(x,z))continue
  const patch=.5+.29*Math.cos(1.22*x-.65*z)+.24*Math.sin(x*.57+z*1.527)
  if(r()>.22+.81*patch)continue
  const width=r(.34,1.09),up=r(.14,.31),shade=r(.29,.61)+.16*patch
  const colony=r(),count=Math.floor(6+width*10)
  const bloomEdge=colony>.876&&wet<.989
  const az=r(-1.55,1.55)
  ground.underpaint?.(x,z,width*.58,.83)
  for(let j=0;j<count;j++){
   const a=r(0,TAU),d=Math.sqrt(r())
   const u=x+d*width*(Math.cos(a)*Math.cos(az)-.52*Math.sin(a)*Math.sin(az))
   const v=z+d*width*(Math.cos(a)*Math.sin(az)+.52*Math.sin(a)*Math.cos(az))
   if(grassMargin(u,v)<.11||Math.abs(u-trail(v))<.77||!plantable(u,v))continue
   const p=V(u,ground.heightAt(u,v)-.017,v)
   const h=up*(1-.59*d*d)*r(.68,1.25),t=shade+r(-.07,.1)
   if(colony<.21&&j%3===0)plants.sorrel(p,t,h*1.24)
   else if(colony<.39&&j%4===0)plants.rosette(p,t,h*1.36)
   else plants.turf(p,t,h,banks)
   if(bloomEdge&&j%3===0)bloom.push([p,t,h+r(.087,.152)])
  }
 }
 // Put the broadest leaves below the irregular line of the last
 // wheat stems. They catch the light outside and fall into olive
 // half-tones beneath the crop.
 const tussocks=palette('21302d 284336 425b35 687f37 939f42 b9b354 dcc464')
 resetSeed(51097)
 for(let j=0;j<36200;j++){
  const x=r(-61,57),z=r(4,136)
  const wet=grassMargin(x,z)
  if(wet<.038||wet>.69||Math.abs(x-trail(z))<1.18||!cultivated(x,z))continue
  const w=r(.21,.43),height=r(.141,.282),shade=.153+wet*.47+r(-.04,.133)
  for(let k=0;k<5;k++){
   const u=x+w*r(-1,1),v=z+w*r(-1,1)
   if(!rootable(ground.heightAt,u,v))continue
   const p=V(u,ground.heightAt(u,v)-.018,v)
   plants.turf(p,shade+r(-.053,.051),height*r(.68,1.23),tussocks)
  }
 }
 // Torn tufts grow across both sides of the last row. A bank of
 // lower leaves is visible among the culms even from a side view.
 resetSeed(542)
 for(let j=0;j<1260;j++){
  const z=j<932?r(34,116):r(34,47),side=r()<.5?-1:1
  const slope=(trail(z+.2)-trail(z-.2))/.4
  const span=z<47?r(1.12,2.48):r(.842,1.48)
  const x=trail(z)+side*span*Math.hypot(1,slope)
  const t=r(.27,.58)+.061*Math.cos(z*1.47-x*.64),h=r(.137,.272)
  for(let k=0;k<4;k++){
   const u=x+r(-.168,.154),v=z+r(-.216,.217)
   if(!plantable(u,v))continue
   const p=V(u,ground.heightAt(u,v)-.016,v)
   if(k===0&&r()<.26)plants.sorrel(p,t,h)
   else plants.turf(p,t+r(-.086,.091),h*r(.636,1.05),tussocks)
  }
 }
 // Short sedges grow inland of the wet sand, interrupted by gaps
 // along the high tide mark.
 resetSeed(386)
 for(let i=0;i<1800;i++){
  const x=r(-62,-37),z=r(-31,13)
  const wet=strandGrass(x,z)
  if(wet<.15||r()>.52*wet+.31*Math.cos(z+.41*x))continue
  const t=r(.32,.64),h=r(.12,.32)
  for(let j=0;j<7;j++){
   const u=x+r(-.61,.62),v=z+r(-.32,.31)
   const p=V(u,ground.heightAt(u,v)-.018,v)
   plants.turf(p,t+r(-.116,.112),h*r(.62,1.19),banks)
  }
 }
 // Small colonies in the sunny breaks along the footpath and below
 // the orchard. Reuse the camp's flower geometry and its shared brush.
 resetSeed(613)
 for(const [z0,side] of [[109,1],[106,-1],[104.6,1],[98,1],[88,-1],[79,1],[70,-1],[66.53,1],[55,1],[48,-1],[41,1],[39,-1]]){
  for(let i=0;i<9;i++){
   const z=z0+r(-.51,.45),slope=(trail(z+.2)-trail(z-.2))/.4
   const x=trail(z)+side*r(.652,.923)*Math.hypot(1,slope)
   bloom.push([V(x,ground.heightAt(x,z)-.013,z),r(.49,.73),r(.147,.289)])
  }
 }
 for(const [x0,z0] of [[-13.1,25],[-9.58,26.95],[-8.72,22.35],[-16.75,20.18],[-4.24,22.79],[17.41,13.3]]){
  for(let j=0;j<18;j++){
   const x=x0+r(-.92,.81),z=z0+r(-.41,.36)
   if(!plantable(x,z,.21))continue
   bloom.push([V(x,ground.heightAt(x,z)-.014,z),r(.51,.67),r(.196,.362)])
  }
 }
 // The upper yard is visible across the whole valley. Bed plants are
 // part of the wall silhouette. Keep their small batch resident even
 // when the surrounding fine meadow herbs stream out.
 const herbsOnStone=understory(herbs,true,true,32)
 resetSeed(5681)
 for(const [a,b,z,h] of town.beds){
  for(let x=a+.185;x<b-.135;x+=r(.109,.226)){
   const stem=V(x,h-.023,z+r(.194,.41))
   const size=r(.231,.517),shade=r(.21,.59)
   herbsOnStone.rosette(stem,shade,size,r()>.69)
   if(r()<.28)bloom.push([stem,r(.46,.83),Math.min(.316,size+.042)])
   if(r()<.52)herbsOnStone.trailing(V(x,h+.084,z+.63),1.49,shade,r(.264,.547))
  }
 }
 // Ivy grows in groups out of the joints. Anchor each stem at the
 // real course height, independently of the camera and the hillside.
 for(const [wall,x0,w,fall] of [
  [0,-3.59,.674,2.19],[0,-2.85,.564,1.37],[0,-1.79,.413,.742],[0,-.18,.55,1.77],[0,1.16,.826,2.02],[0,2.33,.26,1.183],[0,3.187,.466,1.278],
  [1,10.86,.495,2.314],[1,19.76,.715,2.81],[1,26.01,.786,2.156],
  [2,1.92,.559,1.568],[2,3.364,.38,1.147],[2,9.939,.695,1.758],
  [3,16.656,.478,1.472],[3,19.136,.773,1.011],[3,25.269,.778,1.69]
 ]){
  const line=town.retaining[wall]
  for(let i=-2;i<=2;i++){
   const len=fall*(1-.239*Math.abs(i))*r(.633,1.099)
   const start=x0+w*i*.441
   for(let j=0;j<len;j+=r(.101,.218)){
    const x=start+.091*Math.sin(i+6*j)+r(-.104,.104)
    const k=line.findIndex(([u])=>x<u)
    if(k<2||k>=line.length-1)continue
    const [a,z,y]=line[k-1],[b,,h]=line[k]
    const height=y+(h-y)*(x-a)/(b-a)
    const stem=V(x,height+.024-j,z+(j<.11?.066:.04))
    herbsOnStone.trailing(stem,1.44+r(-.32,.42),r(.252,.55),r(.246,.486)*(1-.371*j/len))
   }
  }
 }
 // A narrow bed of herbs between the two cheeks of the mill garden.
 const [[x1,z1,y1],[x2,z2,y2]]=town.stairGarden
 for(let i=0;i<26;i++){
  const t=(i+.5)/26,x=x1+(x2-x1)*t,z=z1+(z2-z1)*t,y=y1+(y2-y1)*t
  const p=V(x+.257,y-.021,z-.173)
  const h=r(.226,.487)*(.89+.23*Math.sin(13*t)),tone=r(.3,.626)
  herbsOnStone.rosette(p,tone,h,i%4===0)
  if(i%3===1)bloom.push([p,r(.51,.77),h*.948])
  if(i%4!==1)herbsOnStone.trailing(V(x-.036,y+.074,z+.042),2.53,tone,r(.276,.65))
 }
 // Leave planting gaps at the top. Lower pockets of sorrel break
 // the joint with the path without sending grass down the wall face.
 for(let i=0;i<39;i++){
  const t=(i+.5)/39,dx=x2-x1,dz=z2-z1
  const x=x1+dx*t-.267,z=z1+dz*t+.221
  const y=ground.heightAt(x,z)
  if(Math.abs(x-trail(z))>1.38)herbsOnStone.sorrel(V(x,y-.021,z),r(.23,.63),r(.156,.373))
 }
 for(let i=0;i<7;i++)for(let j=0;j<10;j++){
  const x=.52+.812*i/6+r(-.093,.097),z=30.06+.46*j/10+r(-.061,.063)
  herbsOnStone.rosette(V(x,ground.heightAt(x,z)-.014,z),r(.22,.48),r(.19,.387))
 }
 herbsOnStone.finish()
 if(bloom.length){
  sampleLand(paint(),({flower})=>{
   for(const [p,t,h] of bloom)flower(p,t,h,false)
  })
  litSolids()
 }
 const roots=plants.finish(22)
 const plantsByDistance=fieldVegetation(rows,(x,z)=>ground.heightAt(x,z)??outerFloor(x,z),request,canopies,{
  impostors:true,rooted:true,keepDetails:['tree.oak','tree.apple','tree.juniper']
 })
 scene.add(plantsByDistance.root)
 return {prepare:plantsByDistance.prepare,update(eye){
  roots(eye)
  if(plantsByDistance.update(eye))request?.()
 }}
}
