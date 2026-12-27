import * as T from 'three'
import {grassFans} from './grass-fans.js'
import {standPaint} from '../materials/grain-stand.js'

const {cos,sin,min,max,floor}=Math
const {smoothstep:smooth}=T.MathUtils

// One permanent set of rooted fans. Their silhouettes are progressively
// simplified by grassFans, without changing the locations of the plants.
export function grainStands(ground,{seed,size,margin,sown,outerFloor,plan}){
 const paint=standPaint(seed,ground.mesh.material.uniforms)
 const [left,start,right,end]=ground.bounds
 const cells=[]
 const floorY=(x,z)=>ground.heightAt(x,z)??outerFloor?.(x,z)
 const cell=16,border=outerFloor?80:0
 for(let x0=left-border;x0<right+border;x0+=cell)for(let z0=start-border;z0<end+border;z0+=cell){
  const blocks=max(0,left-x0,x0+cell-right,start-z0,z0+cell-end)/cell
  const steps=[16,11,8,6,5,4][blocks]??4
  const spacing=cell/steps
  // Small, exposed brushes settle into their six-triangle shape
  // earlier than the full field. Keep their conservative footprints
  // separate. They still upload through the same two draw calls.
  const groups=[],v=new T.Vector3()
  function tuft(x,y,z,h,ax,az,drift,rank,variant,open,w){
   const dx=((floorY(x+w,z)??y)-(floorY(x-w,z)??y))/(2*w)
   const dz=((floorY(x,z+w)??y)-(floorY(x,z-w)??y))/(2*w)
   const grade=Math.hypot(dx,dz)
   if(grade>1.19)return
   w*=1-.31*smooth(grade,.49,1.17)
   const outside=max(left-x,x-right,start-z,z-end,0)
   const size=min(1.42,Math.sqrt(h*w))
   const quadrant=blocks?0:floor((x-x0)/8)+floor((z-z0)/8)*2
   const key=quadrant*4+(size<.48?0:size<.77?1:size<1.08?2:3)
   const group=groups[key]??={box:new T.Box3(),size:0,data:[]}
   group.data.push(x,y,z,h,w*ax,w*az,dx,dz,drift,1.4*rank-.7,variant%16,1-smooth(outside,0,4))
   group.box.expandByPoint(v.set(x,y,z))
   group.size=max(group.size,size)
  }
  if(!blocks)plan.sheaves(x0,z0,cell,true,tuft)
  else{
   // Only the inaccessible hills *outside* the planted lattice use
   // larger footprints. Continue the same field and its drainage cuts.
   let state=(seed^Math.imul(x0,297713)^Math.imul(z0,16507349)^0x4746ac)>>>0
   const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
   for(let i=0;i<steps*steps;i++){
    const x=x0+(i%steps+rand())*spacing,z=z0+(floor(i/steps)+rand())*spacing
    const outside=max(left-x,x-right,start-z,z-end,0)
    const cover=sown(x,z)
    if(cover<.68||rand()>cover)continue
    const d=z>=start&&z<=end?margin(x,z):100
    if(d<.99)continue
    const y=floorY(x,z)
    if(!Number.isFinite(y))continue
    const edge=min(cover,sown(x-.91,z),sown(x+.91,z),sown(x,z-.91),sown(x,z+.91))
    const stand=smooth(d,.76,2.49)*(.27+.73*edge)
    if(stand<.14)continue
    const a=.57*sin(z*.33+x*.34)+.39*cos(x*.15-z*.08)+rand()*.64-.32
    const h=size*(.872+.084*sin(x*1.71-z*.73))*(.34+.6*stand)*(1-.46*smooth(outside,2,border))
    const w=min(d*.57,spacing*(.902+.402*rand())*(.35+.65*stand))
    tuft(x,y,z,h,cos(a),sin(a),-.31*h+.071*sin(x*.78+z*1.8),rand(),floor(rand()*16),false,w)
   }
  }
  for(const group of groups){
   if(!group)continue
   group.roots=group.box.clone()
   group.box.expandByScalar(spacing*1.8+1.62)
   group.data=new Float32Array(group.data)
   cells.push(group)
  }
 }
 return grassFans('连绵麦丛',cells,paint)
}
