import * as T from 'three'
import {paletteRow} from '../../lighting/light.js'
import {scene,palette,capture,V,resetSeed,branchOwner,solids,r} from '../../materials/batches.js'
import {wood,barks} from '../../../presets/风格化的树/trees.js'
import {scaffold,attachment,shoot,laterals} from '../../../presets/风格化的树/shoots.js'
import {mason,roller} from '../../../library/models/hamlet/mason.js'
import {snowLight} from '../../../library/models/hamlet/snow-farm.js'
import {housePaint,CHALK} from '../../materials/house-paint.js'

// Extend the lane maple into the space on either side of a field tree.
// Coordinates are local to the actual trunk, before the planting transform.
export function openGrown(tree){
 const trunk=tree.content.children.find(o=>o.userData.treePart==='wood')
 const branches=trunk.userData.branchPaths.filter(b=>b.line.length>1&&b.line[0][3]>.018)
  .map(b=>b.line.map(([x,y,z,w])=>[V(x,y,z),w]))
 const stem=branches[0]
 const snow=mason(tree.content,snowLight(housePaint()),779,'枝头积雪')
 const mark=(path,n=5)=>wood(path.map(([p,w])=>[...p,w]),false,n,.084,barks.maple)
 function limb(y,...nodes){
  const i=stem.findIndex(([p])=>p.y>=y)
  const collar=attachment(stem,i-1+(y-stem[i-1][0].y)/(stem[i][0].y-stem[i-1][0].y))
  const start=[collar.point,Math.min(.765*collar.radius,1.28*nodes[0][3])]
  const {path}=scaffold([start,...nodes.map(([x,h,z,w])=>[V(x,h,z),w])],.16)
  branches.push(path)
  mark(path,9)
 }
 function fork(base,aim,length,order){
  aim.y=Math.max(.05,aim.y)+r(.19,.93)
  const path=shoot(base,aim.normalize(),length,Math.min(base.radius*.52,length*.026),.0025,order===2?7:4)
  mark(path,order?5:4)
  if(order)laterals(path,order===2?6:3,length*.54,(seat,d,l)=>fork(seat,d,l,order-1))
 }
 const twigs=capture(tree.content,()=>{
  branchOwner(0)
  resetSeed(1569)
  limb(1.93,[.57,2.39,.18,.107],[.83,2.89,.3,.078],[1.57,3.18,.23,.055],[1.94,3.71,.37,.041],[2.21,4.51,.24,.019],[2.35,5.35,.2,.007])
  limb(2.54,[-.21,2.77,-.28,.092],[-.64,3.1,-.52,.064],[-1.02,3.19,-.78,.04],[-1.4,3.07,-1.19,.022],[-1.97,3.25,-1.08,.007])
  limb(3.01,[.59,3.48,-.19,.094],[.76,4.24,-.23,.075],[1.14,4.92,-.46,.05],[1.49,5.41,-.54,.035],[1.75,6.44,-.42,.012])
  limb(3.64,[.21,4.2,1,.084],[.57,5.24,1.39,.061],[.71,5.65,1.31,.036],[.95,6.71,1.46,.014])
  limb(4.52,[-.59,5.01,.63,.069],[-.75,5.79,.74,.054],[-1.23,6.41,.52,.041],[-1.52,7.36,.74,.019],[-1.44,7.89,.81,.007])
  limb(5.04,[-.39,5.62,-.51,.066],[-.28,6.52,-.78,.057],[-.6,7.18,-1.08,.043],[-.71,7.98,-1.19,.017],[-.81,8.66,-1.22,.008])
  limb(3.91,[.43,4.41,.24,.071],[.95,5.01,.44,.044],[1.45,5.24,.49,.028],[1.92,5.94,.32,.021],[2.03,6.45,.3,.008])
  for(const path of branches){
   const [tip]=path.at(-1)
   if(tip.y<2)continue
   const count=Math.min(11,Math.floor(path.length*.43))
   laterals(path,count,1.27,(seat,d,l)=>{
    if(seat.point.y<2.31||seat.radius<.01)return
    d.x+=.28*seat.point.x
    fork(seat,d,l*(seat.point.y>4?.96:1.09),2)
   })
   // Collect snow only along the upper shoulder of a slanting limb.
   for(let i=1;i<path.length;i++){
    const [a,w]=path[i-1],[b,v]=path[i]
    const tangent=b.clone().sub(a).normalize()
    if(a.y<1.26||v<.018||Math.abs(tangent.y)>.985||snow.r()<.18)continue
    const top=V(0,1,0).addScaledVector(tangent,-tangent.y).normalize()
    const cap=(p,width)=>p.clone().addScaledVector(top,width*.895)
    snow.cyl(cap(a,w),cap(b,v),w*.52,v*snow.r(.36,.61),0xf2ede2,CHALK,6)
   }
  }
  return solids(true)
 })
 for(const mesh of [trunk,twigs]){
  mesh.material.uniforms.air={value:.00155}
  mesh.material.defines.RIDGED_BARK=1
  mesh.material.defines.RIGID_BOLE=1
 }
 snow.finish()
}

// At the field boundary the fine individual needles resolve into sprays.
// Keep a subset of the original spruce's crown, normals, brush atlas and
// pigment in one batch. The closest trunk is beyond the flight bounds.
export function shelterBelt(model,y){
 const mesh=model.content.children.find(o=>o.userData.treePart==='crown')
 const g=mesh.geometry,{anchor,shape}=g.attributes
 const names=['anchor','shape','leafNormal','ink','radial','direction']
 const data=Object.fromEntries(names.map(k=>[k,[]]))
 const row=paletteRow(palette('0f1016 18191d 212228 262629 2c2e2d 383939 444640'))
 const pick=roller(7712)
 for(let i=0;i<215;i++){
  const a=(i+pick(-.3,.3))*Math.PI*2/215
  const d=102+11*Math.sin(a*8.6)+pick(-7,6)
  const x=Math.sin(a)*d,z=-Math.cos(a)*d
  const size=pick(.689,.998)+.126*Math.cos(23*a)
  const scale=size*pick(1.11,1.94),base=y(x,z)-.587
  const stride=Math.max(1,Math.floor(anchor.count/115))
  for(let j=0;j<anchor.count;j+=stride){
   const k=Math.min(anchor.count-1,j+Math.floor(pick(0,stride)))
   data.anchor.push(x+scale*anchor.getX(k),base+size*anchor.getY(k),z+scale*anchor.getZ(k))
   data.shape.push(Math.max(.887,shape.getX(k)*5.11)*scale,Math.max(.735,shape.getY(k)*5.11)*size,shape.getZ(k),shape.getW(k))
   for(const key of ['leafNormal','ink','radial','direction']){
    const {array,itemSize:n}=g.attributes[key]
    data[key].push(...array.subarray(k*n,(k+1)*n))
   }
   data.ink[data.ink.length-3]=row
  }
 }
 for(const k of names)g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(data[k]),g.attributes[k].itemSize))
 g.instanceCount=data.anchor.length/3
 mesh.name='远处云杉林'
 mesh.userData.recipe=model.recipe
 mesh.material.uniforms.air={value:.00082}
 // The entire belt lies outside the sun camera. Do not add its draft to
 // the shadow pass or pass the forest wind to branches in the foreground.
 mesh.userData.shadowSource=false
 scene.add(mesh)
}
