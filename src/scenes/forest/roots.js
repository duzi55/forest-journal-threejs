import * as T from 'three'
import {scene,palette} from '../../materials/batches.js'
import {paletteRow} from '../../lighting/light.js'
import {growth} from '../../../library/models/tree-habits.js'
import {barks} from '../../../presets/风格化的树/trees.js'

// Art direction for the exposed part of mature roots only. Count, reach
// in bole radii, shoulder width, chance of a fork. Red maple has prominent
// surface roots, Norway spruce has finer, more numerous shallow laterals.
const habits={
 maple:[4,6.8,.63,.58],oak:[3,4.55,.71,.26],birch:[3,5.8,.44,.18],
 cherry:[2,4.8,.53,.16],ginkgo:[2,4.35,.57,.08],juniper:[2,4.3,.46,.07],
 spruce:[5,6.6,.41,.44],'blue-spruce':[3,4.9,.46,.13],fir:[4,5.8,.48,.28],
 larch:[4,6.1,.42,.29],'black-pine':[3,4.85,.55,.28]
}
const humus=palette('30252b 43322c 564333 675739 837348 a5945a c0b86d')
const {cos,sin,hypot}=Math
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b)

// Read the woodland's existing buttresses before extending them. The
// outer rings stand clear of the trunk and are identifiable from position
// alone, even where the birch has extra painted triangles in its bark.
function sockets(wood,trees,floorY){
 const {position,flex}=wood.geometry.attributes
 for(let i=0;i<position.count;i++){
  const {x,z,y,h,r,spire,tips}=trees[flex.getX(i)]
  const v=position.getY(i)
  if(v>y+h*.17)continue
  const u=position.getX(i),w=position.getZ(i),d=hypot(u-x,w-z)/r
  if(d<1.1||d>3.9)continue
  const ground=floorY(u,w)
  if(spire){
   // The five short roots from spire() were drawn on a horizontal plane.
   // Drape their outer rings, leaving the attachment to the bole fixed.
   if(v>y+.035*h)continue
   const grip=smooth(d,1.1,1.8)
   position.setY(i,v+grip*(ground-y))
  }
  if(d>2.5&&Math.abs(v-(spire?y:ground))<(spire?.12:.43*r)){
   tips.push({angle:Math.atan2(w-z,u-x),d})
  }
 }
 position.needsUpdate=true
 for(const tree of trees){
  tree.tips.sort((a,b)=>b.d-a.d)
  for(const {angle} of tree.tips){
   if(!tree.axes.some(a=>cos(a-angle)>.90))tree.axes.push(angle)
  }
 }
}

// Open undersides and both ends are buried. The narrower, broken bank
// of root soil meets the turf on either side instead of forming a disc.
const section=[[-1,-.48],[-.87,.25],[-.38,.86],[.12,1],[.71,.51],[1,-.46]]
const bank=[[-1,-.54],[-.62,.54],[0,.78],[.54,.46],[1,-.63]]

export function forestRoots(grove,floorY,inBounds){
 const wood=scene.children.find(o=>o.userData.treePart==='wood'&&o.material.defines.WOODLAND_BARK)
 if(!wood)return
 const trees=grove.map(([,x,z,h,,spec])=>({
  x,z,h,y:floorY(x,z),r:h*growth[spec.foliage].girth,key:spec.foliage,
  spire:spec.form==='spire',tips:[],axes:[]
 }))
 sockets(wood,trees,floorY)
 const points=[],colors=[],owners=[],indices=[]
 const soil=paletteRow(humus)
 for(const [id,{x,z,key,r,axes}] of trees.entries()){
  const [count,length,width,split]=habits[key],bark=paletteRow(barks[key])
  // Keep the woodland's placement stream unchanged, including ground
  // brush marks, by deriving all variation from the existing root socket.
  let seed=(Math.round(x*1739+z*3167)^0x1ef695)>>>0
  const roll=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  const start=Math.floor(roll()*axes.length)
  for(let k=0;k<Math.min(axes.length,count);k++){
   const angle=axes[(start+k)%axes.length]
   const reach=Math.min(1.32,r*length*(.82+.36*roll()))
   const thick=r*width*(.83+.27*roll())
   const swing=(roll()-.5)*.85
   const track=[]
   // Keep the direction of the existing flare at the joint, then turn
   // a little each step. Sample both banks to stay inside the terrain.
   let u=x+.88*r*cos(angle),v=z+.88*r*sin(angle),bearing=angle
   const steps=7
   for(let j=0;j<=steps;j++){
    const t=j/steps
    if(j){
     bearing+=swing*t*.46+(roll()-.5)*.31
     u+=cos(bearing)*(reach-.88*r)/steps
     v+=sin(bearing)*(reach-.88*r)/steps
    }
    const w=thick*(1-.87*t)*(.93+.14*roll())
    if(!inBounds(u,v,(w*2.1+.025)/9.55))break
    track.push({u,v,bearing,w})
   }
   if(track.length<4)continue
   strip(track,bank,soil,true)
   strip(track,section,bark,false)
   if(roll()<split&&track.length>=7){
    const first=track[3],fork=[{...first,w:first.w*.51}]
    let turn=first.bearing+(roll()<.5?-1:1)*(.62+roll()*.44)
    for(let j=1;j<=4;j++){
     const prev=fork.at(-1),step=reach*.098
     turn+=(roll()-.5)*.36
     const u=prev.u+step*cos(turn),v=prev.v+step*sin(turn)
     if(!inBounds(u,v,(first.w+.032)/9.55))break
     fork.push({u,v,bearing:turn,w:first.w*(.52-.11*j)})
    }
    if(fork.length>=4)strip(fork,section,bark,false)
   }
  }
  function strip(track,profile,row,soil){
   const n=profile.length
   for(const [i,{u,v,bearing,w}] of track.entries()){
    const t=i/(track.length-1)
    const sink=smooth(t,.65,1)*(.041+w)
    const span=soil?1.98*w:w
    const rise=soil?Math.min(.078,w*.71):w*1.16
    for(const [j,[s,h]] of profile.entries()){
     const x=u-sin(bearing)*s*span,z=v+cos(bearing)*s*span
     const y=floorY(x,z)+rise*h-sink
     const a=owners.length
     if(i&&j)indices.push(a-n-1,a-n,a-1,a-n,a,a-1)
     points.push(x,y,z)
     const tone=soil?.27+.12*Math.abs(s):key==='birch'?.24:.37
     colors.push(row,tone+.09*roll()-.115*t-.085*Math.max(0,-h),soil?.24:.39)
     owners.push(id)
    }
   }
  }
 }
 if(!indices.length)return
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geometry.setAttribute('flex',new T.Float32BufferAttribute(owners,1))
 geometry.setIndex(indices)
 geometry.computeVertexNormals()
 // Share solar shading, local bark bounce, fog and wolf visibility. One
 // additional static draw, without a second set of tree picking targets.
 const roots=new T.Mesh(geometry,wood.material)
 roots.name='林下表根与根颈土'
 roots.userData.solidOccluder=true
 roots.userData.fixed=true
 roots.layers.enable(1)
 scene.add(roots)
 return roots
}
