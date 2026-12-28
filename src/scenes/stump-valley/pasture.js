import {waterMargin} from './land.js'
import {channel} from './gullies.js'

// Rasterize just the pasture footprint before frustum culling changes
// the index. The highest visible shelf wins over buried folds of rock.
export function pastureMap(g){
 const {position:p,geology:soil}=g.attributes,indices=g.index.array
 const x0=-198,z0=-352,width=397,depth=258
 const levels=new Float32Array(width*depth).fill(-Infinity)
 const cover=new Float32Array(levels.length)
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2]
  const x=p.getX(a),z=p.getZ(a),u=p.getX(b),v=p.getZ(b),r=p.getX(c),t=p.getZ(c)
  const det=(u-x)*(t-z)-(v-z)*(r-x)
  if(det>=-1e-6)continue
  const left=Math.max(x0,Math.ceil(Math.min(x,u,r))),right=Math.min(-x0,Math.max(x,u,r))
  const top=Math.max(z0,Math.ceil(Math.min(z,v,t))),end=Math.min(z0+depth-1,Math.max(z,v,t))
  for(let j=top;j<=end;j++)for(let k=left;k<=right;k++){
   const l=((k-x)*(t-z)-(j-z)*(r-x))/det,m=((u-x)*(j-z)-(v-z)*(k-x))/det
   if(l< -1e-6||m< -1e-6||l+m>1.000001)continue
   const y=(1-l-m)*p.getY(a)+l*p.getY(b)+m*p.getY(c)
   const index=(j-z0)*width+k-x0
   if(y<=levels[index])continue
   levels[index]=y
   const field=d=>(1-l-m)*soil.getComponent(a,d)+l*soil.getComponent(b,d)+m*soil.getComponent(c,d)
   cover[index]=.47+.56*field(2)-.63*field(1)-.39*field(0)
  }
 }
 return (heightAt,write)=>{
  let state=357
  const r=()=>((state=Math.imul(state,1664525)+1013904223)>>>0)/4294967296
  const at=(x,z)=>(z-z0)*width+x-x0
  function top(x,z){
   return Math.max(levels[at(x,z)],heightAt(x,z)??-Infinity)
  }
  for(let z=-345;z< -102;z++)for(let x=-190;x<=190;x++){
   const k=at(x,z),y=top(x,z)
   if(!Number.isFinite(y)||y<.65||y>33)continue
   const density=levels[k]>=y?cover[k]:.53
   // Long sweeps are broken at the rim of a ravine and by the
   // cross-slope of the underlying plane. Keep some quiet clearings.
   const phase=.11*x+.31*z+.74*y
   const group=.34*Math.sin(phase)+.23*Math.sin(.052*x-.133*z+y*.24)
   if(r()>(density+group)*.48||r()>(z< -245?.4:.84))continue
   const reach=channel(x,z)
   if(reach&&reach.d<reach.w+3.25)continue
   if(z> -120&&waterMargin(x,z)<2.6)continue
   // Widen the clump gradually, never the height of the plants.
   // Sample integer terrain cells so both ends stay on the same slope.
   const w=r()<.42*Math.max(0,(z+266)/164)?1:2,tilt=r()<.48?0:Math.sign(Math.sin(phase))
   const left=top(x-w,z-tilt),right=top(x+w,z+tilt)
   const dx=(right-left)/(2*w),dz=(top(x,z+1)-top(x,z-1))*.5
   if(!Number.isFinite(dx+dz)||Math.abs(left+right-2*y)>.46||Math.hypot(dx,dz)>.51)continue
   write([[x-w,left,z-tilt],[x,y,z],[x+w,right,z+tilt]],dx,dz,
    (.43+.43*r()),.32+.23*group+.23*r())
  }
 }
}
