import {MathUtils} from 'three'
import {V,resetSeed} from '../../materials/batches.js'
import {canopyGaps} from '../../environment/habitat.js'
import {bankAt} from './course.js'
import {bole,trail,waterMargin} from './land.js'
import {valleyPines,valleyThickets,valleyOverhang} from '../../../library/scenes.js'

const {smoothstep:s}=MathUtils
const {hypot,cos,sin,abs,max,min}=Math

// The same microsite survives a change of camera, light or season. These
// are relative habitat scores, not a measurement of soil water content.
export function valleySites(heightAt,chart,bed){
 const gap=canopyGaps([
  ...valleyPines.map(([x,z,h])=>({x,z,radius:.32*h})),
  {x:valleyOverhang.x+1.9,z:valleyOverhang.z,radius:4.8},
  ...valleyThickets.map(([x,z,w,h])=>({x,z,radius:min(w*.59,h*1.62)}))
 ])
 function site(x,z){
  const margin=waterMargin(x,z)
  if(margin<.27||abs(x-trail(z))<1.08||bed.cover(x,z)<.38)return
  const y=heightAt(x,z)
  if(y==null||(chart.surface(x,z)?.y??-Infinity)>y-.025)return
  const west=heightAt(x-.42,z),east=heightAt(x+.42,z)
  const north=heightAt(x,z-.42),south=heightAt(x,z+.42)
  const grade=hypot(west-east,north-south)/.84
  if(grade>.64)return
  const lift=y-bankAt(z).y
  if(margin<3&&lift<.13)return
  const wet=(1-s(margin,.46,3.6))*(1-s(lift,.32,1.7))
  const shelter=s(max(west,east,north,south)-y,.07,.28)
  const hollow=s((west+east+north+south)*.25-y,-.04,.1)
  const shade=1-gap(x,z)
  // A dead bole has no crown. Its root bays trap litter and runoff
  // but do not shade an entire meadow like a living tree.
  const pocket=s(bed.stature(x,z),1.04,1.45)
  const damp=min(1,.72*wet+.26*shade+.25*hollow+.28*pocket+.17*shelter)
  const lee=min(1,shade+.53*shelter+.41*pocket)
  if(wet>.27)return {y,zone:'bank',kind:lee>.35&&damp>.53?'fern':'turf'}
  if(pocket>.24)return {y,zone:'root',kind:damp>.43?'fern':'sorrel'}
  if(shade>.51)return {y,zone:'shade',kind:damp>.42?'fern':'sorrel'}
  if(shade>.065||shelter>.54)return {y,zone:'edge',kind:damp>.34?'sorrel':'turf'}
 }
 return site
}

export function plantValley(herbs,site){
 const counts={bank:0,shade:0,edge:0,root:0,fern:0,sorrel:0,turf:0}
 let state=10921
 const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 resetSeed(1147)
 const taken=new Set()
 function patch(cx,cz,a,span){
  for(let i=0;i<7;i++){
   const u=(random()-.5)*span,v=(random()-.5)*.93
   const x=cx+u*cos(a)-v*sin(a),z=cz+u*sin(a)+v*cos(a)
   const spot=site(x,z)
   if(!spot)continue
   const {y,zone,kind}=spot
   const cell=Math.floor(x*4)*2048+Math.floor(z*4)
   if(taken.has(cell))continue
   taken.add(cell)
   const p=V(x,y-.018,z),tone=.27+.19*random()
   const size=(.7+.49*random())*(1-.28*abs(u)/span)
   if(kind==='fern')herbs.rosette(p,tone,.38*size,true)
   else if(kind==='sorrel')herbs.sorrel(p,tone,.22*size)
   else herbs.turf(p,tone,(zone==='bank'?.27:.19)*size)
   counts[zone]++
   counts[kind]++
  }
 }
 for(const [x,z] of [...valleyPines,[valleyOverhang.x,valleyOverhang.z]]){
  for(let i=0;i<12;i++){
   const a=i*2.4,d=1.5+5*random()
   patch(x+d*cos(a),z+d*sin(a),a+1.57,2.37)
  }
 }
 for(let z=-57;z<9;z+=1.48+random()*1.89){
  const {x,half,slope}=bankAt(z)
  patch(x+(half+.59+random()*1.16)*(random()<.5?-1:1),z,Math.atan2(1,slope),2.83)
 }
 for(const [x,z,w,h,a] of valleyThickets)if(z> -64){
  patch(x-h*.63*sin(a),z+h*.63*cos(a),a,w)
 }
 for(let i=0;i<74;i++){
  const a=2.4*i,d=8+random()*17
  patch(bole[0]+d*cos(a),bole[2]+d*sin(a),a,2.92)
 }
 return counts
}
