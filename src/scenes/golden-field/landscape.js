import {grassMargin,swale,headgate} from './country.js'
import * as T from 'three'
import {grade} from '../../../library/models/hamlet/terraces.js'
import {gradeVillage} from './grading.js'
import {town,ascent,lanes,rampart,streetDistance,stairFloor,stairSide} from './village.js'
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
 const d=Math.abs(x-trail(z))+.194*cos(1.91*x+z)+.136*sin(2.82*z+.62*x)
 const banks=smooth(d,.38,1.12)*(1-smooth(d,1.87,2.67))
 return banks*smooth(z,27,33)*(1-smooth(z,46,51))
}
export function sown(x,z){
 // Reject the village before sampling all the field margins. A turn at
 // the stairs can otherwise evaluate those contours for every empty root.
 const bank=z<48?max(abs(x)*.83,z-7+1.3*sin(x*.65),-z+5.4):0
 if(z<48&&(bank<21||!cultivated(x,z,.63)))return 0
 const end=(z>18?1:smooth(saltLine(x,z),5.95,8.37))*(1-grassMargin(x,z))
 if(z<48){
  // Keep the orchards, rocky hillside, yards and the lanes between the
  // houses clear. Fields wrap around the dry-stone walls on either side.
  const limit=smooth(bank+.85*cos(x*1.63+z),21,26)
  const border=streetDistance(x,z)+.139*sin(x*1.8-z*.54)+.107*cos(z*3.4+.67*x)
  // Keep threshing yards and the narrow strips behind the houses
  // out of the seed drill. The same curved margin binds every level.
  const farm=max(z-40.35,x-37.89,-13.8-x,-z-3)
  return end*limit*(1-paddock(x,z))*smooth(border,1.47,2.49)*smooth(farm+.43*sin(x*.8+z*.45),.2,2.63)
 }
 if(z<106||x<1)return end
 let amount=end
 for(const [a,b,,size] of headland)amount*=smooth(hypot(x-a,z-b),size*.39,size*.99)
 return amount
}
// One continuous centre line from the high cornfield, down the valley and
// onto the exact switchbacks which the mason uses for the stair runs.
const knots=[
 [2.3,146],[-4.8,131],[-2.8,121],[.44,115],[0,112],[.56,110.2],
 [.34,109.2],[-.37,107.8],[-1.27,105.73],[-2.05,104.28],[-2.23,102.35],
 [-2.85,99.6],[-5.9,95],[-7.61,90.5],[-7.4,87.4],[-6.62,82.5],
 [-6.93,80.1],[-8.51,76.2],[-11.21,70.5],[-13.14,65.4],[-12.69,60.4],[-9.33,54.3],
 ...ascent
]
// Round the walk only within the landings. A turn can run almost
// entirely across the hillside, so parameterise the bend in both axes.
const bends=[]
for(let i=1;i<ascent.length-1;i++){
 const [x,z]=ascent[i]
 function towards([a,b]){
  const t=min(.396,.63/hypot(a-x,b-z))
  return [lerp(x,a,t),lerp(z,b,t)]
 }
 const [u,v]=towards(ascent[i-1]),[a,b]=towards(ascent[i+1])
 for(let j=0;j<=12;j++){
  const s=j/12,t=1-s
  bends.push([u*t*t+2*x*s*t+a*s*s,v*t*t+2*z*s*t+b*s*s])
 }
}
bends.push(ascent.at(-1))
export const cornerZ=bends.map(point=>point[1])
function lane(z){
 if(z<=bends[0][1]){
  if(z<=bends.at(-1)[1])return bends.at(-1)[0]
  let i=1,hi=bends.length-1
  while(i<hi){
   const mid=(i+hi)>>>1
   if(bends[mid][1]>z)i=mid+1
   else hi=mid
  }
  const [a,b]=bends[i-1],[c,d]=bends[i]
  return lerp(a,c,(z-b)/(d-b))
 }
 const k=knots.findIndex(p=>p[1]<=z)
 if(k===-1)return knots.at(-1)[0]
 if(k===0)return knots[0][0]
 const [x0,z0]=knots[k-1],[x1,z1]=knots[k]
 const [ax,az]=knots[max(0,k-2)],[bx,bz]=knots[min(knots.length-1,k+1)]
 const dz=z1-z0,t=(z-z0)/dz
 if(z<=ascent[0][1])return lerp(x0,x1,t)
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
function natural(x,z){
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
 const y=lerp(lerp(low,meadow,smooth(z,45,62)),grade(x,z),1-townEdge)
 const grit=.016*sin(x*1.51+z*2.24)+.009*cos(x*4.33-z*1.75)
 const lip=(.075+.06*cos(.75*z+sin(2*x)))*smooth(bank,.45,1.04)
 const grassy=.202*peak((z-106.83)/1.52)*smooth(a,.72,1.66)
 const west=smooth(-x,13,43)*(1-smooth(z,-24,62))
 const channel=.42*peak((x-swale(z))/2.25)*smooth(z,-15,7)
   +grassMargin(x,z)*smooth(bank,1.67,3.1)*(.096*cos(x*1.39-z)+.052*sin(z*2.16+x)+.037*sin(x*2.77+.45*z))
 const bankY=y-channel+smooth(z,30,65)*(grit+lip+grassy)-west*(1.92+.43*sin(x*.29+z*.14))
 return strand(x,z,bankY)
}
export const land=gradeVillage(natural,town,ascent,lanes)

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
 y=stairFloor(x,z,y)
 if(z<41)for(const q of town.lots){
  if(!q.door)continue
  const dx=x-q.x,dz=z-q.z
  const u=dx*q.c-dz*q.s,v=dx*q.s+dz*q.c
  if(Math.abs(u)>q.a||v< -q.b||v>q.b+1.02)continue
  if(v>q.b&&abs(u-q.door.u)>q.door.radius+.48)continue
  return lerp(q.y+.01+q.door.sill,y,smooth(v-q.b,.01,1.02))
 }
 return y
}
// Test the planted footprint on the rendered triangles, not the smooth
// hill formula. A short brush must not form a floating shelf across a cut.
export function rootable(heightAt,x,z,w=.156){
 if(z>40||z< -23||abs(x)>37)return true
 const y=heightAt(x,z)
 const dx=max(abs(heightAt(x+w,z)-y),abs(heightAt(x-w,z)-y))
 const dz=max(abs(heightAt(x,z+w)-y),abs(heightAt(x,z-w)-y))
 return dx*dx+dz*dz<.89*w*w
}
// Reserve a little soil outside the masonry, including the projecting
// stone apron below a shuttered facade. A plant on it reads as a hole.
export function cultivated(x,z,margin=0){
 if(z>43)return true
 if(Math.abs(x-trail(z))<1.15+margin||streetDistance(x,z)<1.02+margin||rampart(x,z,-Infinity))return false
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
 if(rampart(x,z,y)||stairSide(x,z,y))return true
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
