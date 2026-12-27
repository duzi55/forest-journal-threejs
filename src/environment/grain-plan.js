import {MathUtils} from 'three'

const {sin,cos,min,max,floor,imul}=Math
const {smoothstep:smooth}=MathUtils

// A metre of crop contains nine little sheaves. The central one carries
// the distant mass. At a cut or a drain, keep the smaller sheaves separate
// so a broad brush cannot bridge a gap. All three passes address the same
// planting by integer coordinates, independent of tile and traversal order.
export function grainPlan({seed,sowing,margin,height,inside,sown,lodging,lane,ground}){
 const [left,start,right,end]=ground.bounds
 let state=0
 function row(i,j){
  let a=seed^imul(i,0x1f123bb5)^imul(j,0x5f356495)
  a=imul(a^(a>>>16),0x7feb352d)
  state=a^(a>>>15)
 }
 const rand=()=>((state=(imul(1664525,state)+1013904223)>>>0)/4294967296)

 function sample(x,z,emit,core,loose=false){
  const d=margin(x,z)
  if(d<-.25||loose&&d>.31)return
  const cover=sown(x,z)
  if(cover<.134||rand()>=cover)return
  if(d<.28&&lane.clearance(x,z)<.045+.185*rand())return
  const y=ground.heightAt(x,z)
  if(y==null)return
  const clear=inside(x,z),shoulder=smooth(cover,.13,.93)
  const full=min(shoulder,smooth(d+.11*cos(6.4*x+4.1*z),-.142,.317))
  const h=height(x,z,d)*(.899+.181*rand())*(.27+.29*cover+.44*shoulder)
   *(.73+.27*smooth(clear,.04,.78))*(loose?.38+.64*rand():1)
  const a=rand()*6.2831853,ax=cos(a),az=sin(a)
  const bend=max(-.527,-.205-.261*lodging(x,z)+.055*sin(4.32*x)+.068*cos(1.38*x)
    +.112*sin(x*5.53+z*2.93)+.096*sin(7.59*z)-.139+.264*rand())
  const drift=h*(bend+(1-full)*az*.37)
  const rank=rand(),variant=floor(rand()*65536)
  const open=clear<1.06+.61*rank||cover<.921||d<.57+.21*rank
  // The high central strokes survive into the more distant overlap.
  const width=core?(1.04+.344*rand()):(.353+.195*rand())*(.55+.45*full)
  emit(x,y,z,h,ax,az,drift,core?.26*rank:rank,variant,open,width,loose||rank>.84*full*full&&full<1)
 }

 function sheaves(x0,z0,span,distant,emit){
  for(let j=z0;j<z0+span;j++)for(let i=x0;i<x0+span;i++){
   const core=inside(i+.5,j+.5)>.91&&margin(i+.5,j+.5)>1.53
   const broad=distant&&core
   for(let k=broad?4:0;k<(broad?5:9);k+=distant?2:1){
    const ix=3*i+k%3,iz=3*j+floor(k/3)
    row(ix,iz)
    const x=(ix+.047+.906*rand())/3,z=(iz+.047+.906*rand())/3
    sample(x,z,emit,k===4&&core)
   }
  }
 }

 // Emit the original root first, then resolve its own remaining blades.
 // Head density and loose wisps change independently of the parent seed.
 function stems(parents,emit){
  for(let i=0;i<parents.length;i+=10){
   const x=parents[i],z=parents[i+2],ix=floor(x*3),iz=floor(z*3)
   row(ix,iz)
   const variant=floor(rand()*65536),d=margin(x,z)
   const loose=d<.22&&rand()>smooth(d,-.16,.22)
   emit(x,parents[i+1],z,parents[i+3],parents[i+4],parents[i+5],parents[i+6],rand(),variant,loose)
   const extra=floor((3.18+.86*(1-smooth(d,.31,1.8)))*sowing+rand())
   const wisps=Math.abs(d)<.93?floor(14*sowing+rand()):0
   for(let k=0;k<extra+wisps;k++){
    const u=(ix+rand())/3,v=(iz+rand())/3
    if(u<left||v<start||u>=right||v>=end)continue
    sample(u,v,blade,false,k>=extra)
   }
  }
  function blade(x,y,z,h,ax,az,drift,rank,variant,open,width,loose){
   emit(x,y-.042,z,h,ax,az,drift,rank,variant,loose)
  }
 }
 return {sheaves,stems}
}
