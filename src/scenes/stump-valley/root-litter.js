import {V,tri,litSolids,capture,palette,r,resetSeed,TAU} from '../../materials/batches.js'
import {slateBed} from '../../../library/models/slate.js'

const {sin,cos}=Math
const wood=palette('242329 413433 685042 90755b c1a577')

// Small slate chips exposed by the heaving soil and wind-broken wood.
// A pocket follows the surface at each stone, not just at its centre.
export function rootLitter(parent,hero,heightAt,occupied,soil){
 capture(parent,()=>{
  resetSeed(3427)
  const {x:x0,z:z0}=hero.position,chips=[]
  function pocket(x,z,radius,angle){
   for(let j=0;j<5;j++){
    const u=x+(j?r(-1.73,1.97)*radius:0),v=z+(j?r(-1.42,1.51)*radius:0)
    if(occupied(u,v))continue
    const w=radius*(j?r(.14,.53):1),d=w*r(.42,.84),h=w*r(.53,.93)
    chips.push([u,heightAt(u,v)+h*r(.38,.57),v,w,h,d,angle+r(-.69,.74),
     Math.floor(r(0,10000)),r(-.26,.26),r(-.31,.33),0,r(-.17,.17)])
   }
  }
  // A bent twig touches the bank at the fork and falls back into the
  // grass at the far end. A shorter snapped spur rises off the ground.
  function twig(x,z,span,bearing){
   const point=(t,k,h)=>{
    const u=x+span*(t*cos(bearing)-k*sin(bearing))
    const v=z+span*(t*sin(bearing)+k*cos(bearing))
    return V(u,heightAt(u,v)+h*span,v)
   }
   // Shared sections close the elbow; the fork starts buried inside it.
   function stick(path){
    const sides=6
    let prev
    for(let k=0;k<path.length;k++){
     const [p,w]=path[k]
     const axis=path[Math.min(path.length-1,k+1)][0].clone()
      .sub(path[Math.max(0,k-1)][0]).normalize()
     const u=axis.clone().cross(V(0,1,0)).normalize(),v=axis.clone().cross(u)
     const ring=Array.from({length:sides},(_,i)=>{
      const a=(i+.1*k)*TAU/sides,rad=span*w*(1+.15*cos(4*i+3*k))
      return p.clone().addScaledVector(u,rad*cos(a)).addScaledVector(v,rad*sin(a))
       .addScaledVector(axis,rad*sin(i*3.67+k)*.61)
     })
     for(let i=0;i<sides;i++){
      const j=(i+1)%sides
      if(prev){
       const tone=wood(.29+.12*cos(4.1*i+k))
       tri(prev[i],prev[j],ring[i],tone,tone,wood(.39))
       tri(ring[i],prev[j],ring[j],wood(.39),tone,tone)
      }else tri(p,ring[j],ring[i],wood(.57))
      if(k===path.length-1)tri(p,ring[i],ring[j],wood(.76))
     }
     prev=ring
    }
   }
   const joint=point(.39,.021,.038),bend=point(.76,-.059,.068)
   stick([[point(0,0,-.01),.039],[point(.16,-.023,.029),.031],[joint,.036],
    [point(.57,-.043,.054),.022],[bend,.026],[point(1,-.152,.009),.011]])
   stick([[joint,.022],[point(.47,.11,.109),.015],[point(.53,.203,.146),.007]])
   stick([[bend,.013],[point(.86,.017,.097),.004]])
  }
  // Split shelves and creases on the front foot.
  for(const [x,z,w,angle] of [[-8.74,19.68,.26,-.56],[-6.19,18.48,.22,-.16],
   [-5.99,18.62,.123,-.4],[-4.25,17.57,.342,.53],[-4.07,17.68,.143,.61],[-3.45,17.47,.18,.24],
   [-.64,16.14,.37,.4],[1.46,17.98,.27,.34],[4.47,18.7,.17,-.38]]){
   pocket(x+x0,z+z0,w,angle)
  }
  twig(x0-5.87,z0+18.51,1.33,-.33)
  twig(x0-8.91,z0+19.58,.91,.51)
  twig(x0-.28,z0+16.32,1.15,.81)
  // In the other bays keep the litter in interrupted patches of bare soil.
  for(let i=0;i<428;i++){
   const x=r(-31,27),z=r(-20,19)
   if((z>14&&x> -10&&x<6)||soil(x+x0,z+z0)<.57||occupied(x+x0,z+z0))continue
   pocket(x+x0,z+z0,r(.12,.36),r(-1,1))
   if(r()<.31)twig(x+x0,z+z0,r(.65,1.14),r(0,TAU))
  }
  litSolids()
  parent.children.at(-1).name='根畔枯枝'
  const stones=slateBed(chips)
  stones.name='根畔碎石'
  parent.add(stones)
 })
}
