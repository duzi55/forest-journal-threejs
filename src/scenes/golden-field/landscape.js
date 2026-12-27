import {grassMargin,swale,headgate} from './country.js'
import * as T from 'three'
import {ascent,laneDistance as laneClear} from '../../../library/models/hamlet/terraces.js'
import {town,rampart,streetDistance,streetLevel,staircase} from './village.js'
export {town}

const {sin,cos,abs,min,max,hypot}=Math
const {smoothstep:smooth,lerp,clamp}=T.MathUtils
// One curved shore in coast-local coordinates for the waves, wet sand,
// field margins and floor. The western inlet is accessible on foot.
export const coastZ=-99,seaLevel=-4.12,unit=4.25
export const shore=x=>.74*sin(x*.36)-1.3*cos(x*.152)-.46*cos(x*.91)
 +16.7*smooth(-x,5.5,14.3)-26*smooth(-x,16.5,42.5)+3.4*sin(x*.77)*smooth(-x,15,24)
 -9.7*smooth(-x,20.7,28.9)*(1-smooth(-x,28.9,41))
export const beach=(x,z,d)=>(.071+.011*sin(x*.79))*d+.016*sin(3*x+5*d)*smooth(d,.29,2.1)
export const coastDistance=(x,z)=>(z-coastZ)/unit-shore(x/unit)
// The inlet changes from wet sand to short salt grass before the
// first planted terrace. Keep the same broken contour at every LOD.
function saltLine(x,z){
 return coastDistance(x,z)+.23*sin(.85*x+z*.39)+.093*cos(1.83*z-.61*x)
}
export function strandGrass(x,z){
 if(z>18||x> -31)return 0
 const d=saltLine(x,z)
 return smooth(d,2.98,5.52)*(1-smooth(d,6.39,8.73))
}
function strand(x,z,y){
 const d=coastDistance(x,z)
 if(d>=9)return y
 const tide=seaLevel+unit*beach(x/unit,z/unit,d)
 return lerp(tide-.21,y,smooth(d,2.6,9))
}
// These trees stand on the uphill headland, behind the opening view.
// Their live shadows cross the path. Keep tilled soil off the root collars.
export const headland=[[5.29,110.07,6.21,2.22],[4.28,107.88,6.03,1.74]]
// Keep the enclosed strip above the lower hedge as pasture. The short
// contour between its thorn roots and the scarp is too narrow to plough.
export function paddock(x,z){
 if(z<14||z>40||x< -37||x> -2)return 0
 const width=smooth(-x,2.2,7.8)*(1-smooth(-x,23.1,33.7))
 const limit=headgate(x)+.28*cos(1.42*x+.86*z)+.12*sin(3.17*z+x*1.9)
 return width*smooth(z,14,21)*(1-smooth(z-limit,.32,2.05))
}
// At the foot of the hill the farm lane is wider than the footpath.
// Grass fills the setback defined by the same lane used by cultivated().
export function farmVerge(x,z){
 if(z<27||z>51||abs(x)>19)return 0
 const d=laneClear(x,z)+.194*cos(1.91*x+z)+.136*sin(2.82*z+.62*x)
 const banks=smooth(d,.38,1.12)*(1-smooth(d,1.87,2.67))
 return banks*smooth(z,27,33)*(1-smooth(z,46,51))
}
export function sown(x,z,stands=false){
 const border=stands?1:smooth(min(64-abs(x),z+48,144-z),1.5,7)
 const end=border*(z>18?1:smooth(saltLine(x,z),5.95,8.37))*(1-grassMargin(x,z))
 if(z<48){
  // Keep the orchards, rocky hillside, yards and the lanes between the
  // houses clear. Fields wrap around the dry-stone walls on either side.
  const bank=max(abs(x)*.83,z-7+1.3*sin(x*.65),-z+5.4)
  if(bank<21||!cultivated(x,z,stands?1.42:.63))return 0
  const limit=smooth(bank+.85*cos(x*1.63+z),stands?24:21,stands?33:26)
  const border=streetDistance(x,z)+.139*sin(x*1.8-z*.54)+.107*cos(z*3.4+.67*x)
  return end*limit*(1-paddock(x,z))*smooth(border,1.47,2.49)
 }
 if(z<106||x<1)return end
 let amount=end
 for(const [a,b,,size] of headland)amount*=smooth(hypot(x-a,z-b),size*.39,size*.99)
 return amount
}
// One continuous centre line from the high cornfield, down the valley and
// onto the exact switchbacks which the mason uses for the three stair runs.
const knots=[
 [2.3,146],[-4.8,131],[-2.8,121],[.44,115],[0,112],[.56,110.2],
 [.34,109.2],[-.37,107.8],[-1.27,105.73],[-2.05,104.28],[-2.23,102.35],
 [-2.85,99.6],[-5.9,95],[-7.61,90.5],[-7.4,87.4],[-6.62,82.5],
 [-6.93,80.1],[-8.51,76.2],[-11.21,70.5],[-13.14,65.4],[-12.69,60.4],[-9.33,54.3],
 ...ascent
]
function lane(z){
 const k=knots.findIndex(p=>p[1]<=z)
 if(k===-1)return knots.at(-1)[0]
 if(k===0)return knots[0][0]
 const [x0,z0]=knots[k-1],[x1,z1]=knots[k]
 const [ax,az]=knots[max(0,k-2)],[bx,bz]=knots[min(knots.length-1,k+1)]
 const dz=z1-z0,t=(z-z0)/dz
 if(z<=ascent[7][1])return lerp(x0,x1,t)
 const u=(x1-ax)*dz/(z1-az),v=(bx-x0)*dz/(bz-z0)
 return lerp(x0,x1,t*t*(3-2*t))+t*(1-t)*(u*(1-t)-v*t)
}
// The little cornfield bend from the verge study in metre coordinates.
// Fade the ends into the longer descent, keeping both tangents continuous.
export const hollow=z=>smooth(z,97,103)*(1-smooth(z,110,112))
export function trail(z){
 const t=hollow(z)
 if(!t)return lane(z)
 const u=(z-106.76)/5.75
 const bend=-.336+.554*max(0,u+.586)+.029*sin(7*u+.1)+.008*sin(15*u)-.071*smooth(-u,.323,.762)-.57*smooth(-u,.565,1.254)
 const knee=1.39*peak((z-103.45)/2.89)-1.112*smooth(z,107,109.38)
 return lerp(lane(z),.29+5.75*bend+knee-1.63*peak((z-104.11)/2.23),t)
}
export const route=Array.from({length:473},(_,i)=>{
 const z=137-i*(137-ascent[7][1])/472
 return [trail(z),z]
})
function peak(x){return Math.exp(-x*x)}
export function land(x,z){
 const d=112-z
 const a=x-trail(z),bank=abs(a)
 const incline=clamp(11.796-.2045*d+.224*sin(.21*d),.22,13.6)
 const folds=(1.64*sin(x*.143+z*.05+1.8)+.78*cos(.287*z-.225*x)+.228*sin(.64*x+.28*z))
 const waves=sin(x*.075+z*.041)+1.17*cos(z*.096-x*.037)+.32*sin(.35*z+.118*x)
 const dip=.95*peak((x+21)/17)*peak((z-88)/20)
 const shelf=-.087*(112-z)*smooth(z,61,94)*(1-smooth(z,112,115))
 const meadow=incline+shelf+folds*smooth(bank,1,22)+.24*waves*smooth(bank,2,37)-dip
 const low=.3+.48*waves+.27*folds+.32*sin(z*.125+x*.079)
 const townEdge=smooth(hypot(x*.97,max(0,abs(z-7)-2)),25,43)
 let y=lerp(low,meadow,smooth(z,45,62)),edge=Infinity
 if(townEdge<1){
  const site=town.sample(x,z)
  edge=site.edge
  y=lerp(site.y,y,townEdge*smooth(site.edge,.48,3.85))
 }
 const grit=.016*sin(x*1.51+z*2.24)+.009*cos(x*4.33-z*1.75)
 const lip=(.075+.06*cos(.75*z+sin(2*x)))*smooth(bank,.45,1.04)
 const grassy=.202*peak((z-106.83)/1.52)*smooth(a,.72,1.66)
 const west=smooth(-x,13,43)*(1-smooth(z,-24,62))
 const channel=.42*peak((x-swale(z))/2.25)*smooth(z,-15,7)
   +grassMargin(x,z)*smooth(bank,1.67,3.1)*(.096*cos(x*1.39-z)+.052*sin(z*2.16+x)+.037*sin(x*2.77+.45*z))
 const bankY=y-channel+smooth(z,30,65)*(grit+lip+grassy)-west*(1.92+.43*sin(x*.29+z*.14))
 return strand(x,z,streetLevel(x,z,lerp(y,bankY,smooth(edge,.31,2.38)),edge))
}

// Continue the same terrain at the precise seam. Beyond the walkable
// bounds, widen the folds and break the crest with an irregular shoulder.
export function countryY(x,z){
 const outside=max(0,abs(x)-64,abs(z-48)-96)
 const weight=smooth(outside,0,69)
 const rise=3.33+3.64*sin(.022*x+.014*z)+1.64*cos(.035*x-.059*z)+
   .943*cos(.14*x+.092*z)+.34*sin(.34*x-.19*z)
 const water=coastDistance(x,z)
 const sand=seaLevel+unit*beach(x/unit,z/unit,water)-.21
 // Beyond the inlet, low terraces fan out towards the water. Keep
 // their crest clear of the sea line from the upper field.
 const plateau=smooth(-x,60,93)*(1-smooth(z,-5,65))
 const coast=lerp(rise,-2.02+.3*rise+.61*cos(.135*z-.041*x)+.37*sin(z*.214+x*.054),plateau)
 const ridge=lerp(sand,coast,smooth(water,2.6,12))
 return weight===1?ridge:lerp(land(x,z),ridge,weight)
}

export function eyeFloor(heightAt,x,z){
 let y=heightAt(x,z)??land(x,z)
 if(z<0){
  const d=coastDistance(x,z)
  y=max(seaLevel-.06,lerp(max(y,seaLevel+unit*beach(x/unit,z/unit,d)),y,smooth(d,4.75,6)))
 }
 // Follow the ramp inside the stair treads without bobbing on each riser.
 if(z>9.46&&z<21.15&&x>2.3&&x<10){
  const {distance,height}=staircase(x,z)
  const step=height+.108
  y=lerp(y,max(y,step),(1-smooth(distance,.78,1.23))*smooth(z,9.47,10.45)*(1-smooth(z,20.17,21.14)))
 }
 if(z<39)for(const q of town.lots){
  if(!q.door)continue
  const dx=x-q.x,dz=z-q.z
  const u=dx*q.c-dz*q.s,v=dx*q.s+dz*q.c
  if(Math.abs(u)>q.a||v< -q.b||v>q.b+1.02)continue
  if(v>q.b&&abs(u-q.door.u)>q.door.radius+.48)continue
  return lerp(q.y+.01+q.door.sill,y,smooth(v-q.b,.01,1.02))
 }
 return y
}
// Reserve a little soil outside the masonry, including the projecting
// stone apron below a shuttered facade. A plant on it reads as a hole.
export function cultivated(x,z,margin=0){
 if(z>43)return true
 if(laneClear(x,z)<1.15+margin||streetDistance(x,z)<1.02+margin||rampart(x,z,-Infinity))return false
 for(const q of town.lots){
  const dx=x-q.x,dz=z-q.z
  if(abs(dx*q.c-dz*q.s)>q.a+.12+margin)continue
  const depth=dx*q.s+dz*q.c
  if(depth>=-q.b-.08-margin&&depth<=q.b+q.extra+.22+margin)return false
 }
 return true
}

export function blocked(x,z,y){
 if(z<0&&coastDistance(x,z)<-.48&&y<seaLevel+3.5)return true
 if(z>42)return false
 if(rampart(x,z,y))return true
 for(const q of town.lots){
  const dx=x-q.x,dz=z-q.z
  const u=dx*q.c-dz*q.s,v=dx*q.s+dz*q.c
  if(abs(u)>q.a+.14||abs(v)>q.b+.14||y>q.y+q.top+.12)continue
  const h=y-q.y
  if(q.kind==='gate'&&abs(u)<1.16&&h<3.19-.49*u*u)continue
  if(!q.door)return true
  const door=q.door,lateral=abs(u-door.u)
  if(abs(u)<q.a-.51&&abs(v)<q.b-.51&&h<2.88)continue
  if(v>q.b-.57&&lateral<door.radius-.13&&h<door.sill+door.height-.052-.77*lateral*lateral)continue
  return true
 }
 return false
}
