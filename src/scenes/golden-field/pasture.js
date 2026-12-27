import * as T from 'three'
import {palette,resetSeed} from '../../materials/batches.js'
import {meadowGreen} from '../../environment/land.js'
import {bankLeaves,minBankFootprint} from '../../materials/bank-leaves.js'
import {grassFans} from '../../environment/grass-fans.js'
import {sheafInk} from '../../environment/golden-awns.js'
import {light} from '../../lighting/light.js'
import {rootable,cultivated,sown,paddock,strandGrass,farmVerge} from './landscape.js'

const {sin,cos,min,max,abs}=Math
const {smoothstep:smooth,clamp}=T.MathUtils

// Colonies follow the ledges of the hill. Past the last fruit trees,
// low dry grass merges with taller grain and the uncut field margins.
function contour(x,z){
 const side=x+.41*z
 return (.58*sin(side*.83-z*1.34)+.36*cos(side*.69+z*2.18)
   +.28*cos(side*2.48+.42*z)+.15*sin(3.23*x+.94*z))
}
function extent(x,z,patch){
 const d=max(.79*abs(x+.72*sin(z*.83)),z-5.6,-z+4.8)-1.21*patch
 const slope=(1-smooth(d,19.8,27.1))*smooth(Math.hypot(x*.71,z-2)+patch,4.8,9.1)
 return max(slope,paddock(x,z)*(.94+.06*sin(.731*x-z*.42)))
}
export function pastureSoil(x,z){
 if(x< -35)return strandGrass(x,z)*.79
 const bank=farmVerge(x,z)
 if(z>35||z< -23||x>35||!cultivated(x,z,.06))return bank
 const patch=contour(x,z)
 return max(bank,extent(x,z,patch)*smooth(z+.15*x-.98*patch,2,9)
   *(1-smooth(z-.11*x-1.73*patch,16,26))*(.69+.18*patch))
}

// The mat below the taller grass reaches the same boundaries. It stays
// low in a dry hollow and grows stronger on the damp edge of the copse.
export function pastureTurf(x,z){
 if(x< -33)return strandGrass(x,z)*.73
 if(z>38||z< -22||x>33)return 0
 const patch=contour(x,z),area=extent(x,z,patch)
 return area>0?area*(1-sown(x,z))*(.28+.51*smooth(patch,-.71,.82)):0
}

const dryGrass=palette('233736 364d38 5d713b 879847 b1b250 cdbd60 ebd77f')
const sedge=palette('192e2a 244038 426046 6c813e a1a755 cea950 f1d585')
export function pastureTint(colour,x,z,tone){
 // Keep low blades close in value to the bank. Broad strokes of
 // sedge and flowering sorrel carry the colour through the hollows.
 if(z>38||z< -22||abs(x)>33){
  colour.lerp(sedge(tone-.014+.075*contour(x,z)),.81)
  return
 }
 const c=contour(x,z),amount=extent(x,z,c)
 if(amount>.02)colour.lerp(dryGrass(tone+.02+.076*c),min(.61,.59*amount))
}

export function pasture(ground){
 const green=t=>meadowGreen(t+.021)
 const hay=palette('534122 795729 957031 b78c3b d8a546 f3c366 f8d888')
 resetSeed(32611)
 const paint=bankLeaves(sheafInk())
 const cells=[],pos=new T.Vector3()
 const {heightAt}=ground
 // The same wild grass grows from the hollows into short pasture. A
 // near leaf unfolds from inside the tuft instead of rising out of the soil.
 for(let i=-6;i<6;i++)for(let j=-4;j<7;j++){
  let state=61913^Math.imul(i,91733)^Math.imul(j,1253)
  const r=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296)
  const box=new T.Box3(),data=[]
  let size=minBankFootprint
  for(let k=0;k<256;k++){
   const x=(i+(k%16+r())/16)*6,z=(j+(Math.floor(k/16)+r())/16)*6
   const patch=contour(x,z),area=extent(x,z,patch)
   if(area<.015||!cultivated(x,z,.29))continue
   const cover=area*(1-sown(x,z))*(.48+.52*smooth(patch,-.88,.41))
   if(cover<r(.045,.93))continue
   const y=heightAt(x,z)
   const dry=1-smooth(y+patch*1.37+.47*cos(z*.72),1.3,6.3)
   const height=r(.212,.401)*(.68+.37*cover)*(.94+.161*patch)
   const a=r(-1.3,1.3)+.56*sin(z*.89+x*.381),w=(.34+.637*height)*r(.88,1.24)
   const dx=(heightAt(x+w,z)-heightAt(x-w,z))/(2*w)
   const dz=(heightAt(x,z+w)-heightAt(x,z-w))/(2*w)
   if(Math.hypot(dx,dz)>1.12||!rootable(heightAt,x,z,w))continue
   const tone=.451+.071*patch+.065*paddock(x,z)+.092*sin(x*.67-z*.819)+r(-.09,.089)
   const color=green(tone).lerp(hay(tone+.086),dry*min(.63,.19+.19*sin(z*.376+patch*.4)+.135*paddock(x,z)))
   data.push(x,y,z,height,cos(a)*w,sin(a)*w,dx,dz,...color,r(0,16))
   box.expandByPoint(pos.set(x,y,z))
   size=max(size,Math.sqrt(height*w))
   if(patch>.15)ground.underpaint?.(x,z,.44*w,.37)
  }
  if(data.length)cells.push({roots:box.clone(),box:box.expandByScalar(2.3),size,data:new Float32Array(data)})
 }
 const update=grassFans('山坡草丛',cells,paint,5)
 // Preserve an eight-metre foreground even on the widest portrait lens.
 return eye=>update(eye,max(350,.5*clamp(light.canvasHeight.value,510,1250)*eye.projectionMatrix.elements[5]))
}
