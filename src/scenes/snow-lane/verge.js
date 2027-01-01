import {V,r,scene,capture,resetSeed,branchOwner,solids} from '../../materials/batches.js'
import {barks,wood} from '../../../presets/风格化的树/trees.js'
import {shoot,laterals} from '../../../presets/风格化的树/shoots.js'
import {trackX} from '../../environment/snow-track.js'

// The uncovered tips by the gate use the maple's shoot and collar rules.
// Each long cane starts below the local snow surface, at its own root.
export function verge(y){
 capture(scene,()=>{
  resetSeed(938)
  branchOwner(0)
  function stem(path,coat,n=4){
   wood(path.map(([p,w])=>[...p,w]),false,n,.064,coat)
  }
  function copse(x,z,h,count){
   for(let i=0;i<count;i++){
    const dx=r(-.13,.19),a=x+dx,b=z+r(-.31,.31)
    const point=V(a,y(a,b)-.195,b),axis=V(dx*1.36+r(-.14,.21),1,r(-.45,.45)).normalize()
    const length=h*r(.51,1.16),w=r(.0034,.0093)*h
    const main=shoot({point,axis,radius:w*2},axis,length,w,w*.14,11)
    const tone=i%3?barks.cherry:barks.pine
    stem(main,tone,6)
    laterals(main,7,length*.35,(seat,d,l)=>{
     d.y+=.88
     const side=shoot(seat,d.normalize(),l,w*.38,.0018,6)
     stem(side,tone)
     laterals(side,3,l*.46,(s,t,k)=>{
      t.y+=.47
      stem(shoot(s,t.normalize(),k,w*.161,.00094,4),tone)
     })
    })
   }
  }
  copse(1.72,-5.81,1.79,14)
  copse(1.38,-6.66,1.12,7)
  copse(-2.28,-6.13,1.29,5)
  copse(-7.14,-42.74,1.91,8)
  for(const [side,z0,span,clusters] of [[-1,-8,5,16],[1,-8,7,9],[1,-19,12,11],[-1,-29,13,10]]){
   for(let i=0;i<clusters;i++){
    const z=z0-r()*span,x=trackX(z)+side*r(1.28,2.07),h=r(.058,.31)
    for(let j=0,n=r(2,6);j<n;j++){
     const u=x+r(-.075,.075),v=z+r(-.091,.091),w=r(.003,.008)
     const p=V(u,y(u,v)-.031,v),q=p.clone().add(V(r(-.08,.08),h*r(.56,1.29),r(-.06,.056)))
     const mid=p.clone().lerp(q,.69)
     q.x+=r(-.036,.036)
     stem([[p,w],[mid,w*.6],[q,.0013]],barks.ginkgo)
     if(r()<.22)stem([[mid,w*.79],[q.clone().add(V(.026,-.009,0)),w*1.3]],barks.pine)
    }
   }
  }
  copse(1.52,-6.53,1.62,7)
  const twigs=solids(true)
  twigs.name='篱下冬枝'
  twigs.material.uniforms.air={value:.002}
  twigs.material.defines.RIGID_BOLE=1
 })
}
