// The gallery's hilltown is a compact study. In the walkable version
// leave space for eaves, stairs, a turning and a front garden per lot.
import * as T from 'three'
import {ascent,terraces,grade,elevations} from '../../../library/models/hamlet/terraces.js'
import {imprint} from '../../environment/trail-field.js'
import {trailInk} from '../../materials/trail-paint.js'
import {trailStyles} from '../../environment/trail-styles.js'

const cottage=(x,z,yaw,w,d,h,rise,shape={})=>
 ['farm',x,z,yaw,1,{w,d,h,rise,story:h>4.4,porch:false,flue:false,...shape}]
const houses=[
 ['belfry',5.8,-.92,-.473,1],
 cottage(-4.47,.59,-.14,9.12,6,4.93,3.54,{formal:true,hip:1.26,tiles:0x904433}),
 cottage(-13.51,.46,.095,4.66,5.28,5.1,1.87,{flue:true}),
 cottage(-7.49,-7.54,.054,6.77,4.51,5.34,2.464,{formal:true}),
 cottage(.51,-7.73,-.092,5.52,4.33,5.09,2.24,{tiles:0x784036}),
 ['turret',-13.83,-6.57,-.18,1,{h:8.14,cap:3.086}],
 ['turret',-9.42,-12.79,-.1,1,{h:9.02,cap:3.122,w:1.961,hood:'needle'}],
 ['turret',-3.29,-12.89,-.1,1,{h:8.64,cap:3.326,ink:0x5c454b,hood:'cupola'}],
 cottage(8.71,-7.95,.114,6.78,4.15,6.4,2.86,{formal:true}),
 cottage(12.27,.33,-.093,4.60,5.68,5.01,2.06),
 ['chapel',18.95,.42,-.241,1],
 ['gate',7.468,9.218,-.228,1],
 // The lower streets climb with the terraces. Fronts open onto the
 // contour, not into the backs of the houses one step downhill.
 cottage(1.66,14.09,-.053,5.39,4.23,3.34,1.53),
 cottage(14.81,13.38,-.165,6.16,4.22,3.95,1.722),
 cottage(23.98,12.28,-.221,6.32,4.98,4.55,1.9,{flue:true}),
 cottage(13.07,21.13,.061,7.488,4.48,3.65,1.925,{hip:.59,tiles:0x8e4935}),
 cottage(24.32,20.82,-.124,7.31,4.89,4.62,2.06,{hip:.31}),
 ['hero',6.27,30.33,-.287,1,{w:9.358,d:5.608,h:4.73,rise:2.045,grade:-.269}],
 cottage(20.28,31.24,-.124,11.28,5.98,4.25,2.4),
 ['barn',31.46,33.36,-1.12,1],
 ['barn',-9.82,30.07,1.134,1,{w:4.68,d:4.93,h:2.94,rise:1.567}]
]
const ring=[[4.72,8.59],[-.67,8.91],[-8,8.422],[-17.3,7.362],[-17.36,-9.75],[-12.27,-14.36],
 [11.39,-14.3],[16,-8.78],[22.83,-5.82],[22.92,5.74],[18.27,8.42],[10.27,9.856]]
const wallPaths=[
 ring.map(([x,z])=>[x,z,grade(x,z)+1.82]),
 [[-17.36,-3.86,11.98],[-20.89,1.36,9.82],[-24.83,7.48,6.94],[-26.31,12.3,4.83],[-22.18,14.18,6.783],[-17.44,13.9,9.41]]
]
const walls=wallPaths.flatMap(path=>path.slice(1).map(([x,z,h],i)=>{
 const [a,b,c]=path[i],dx=x-a,dz=z-b
 return {a,b,c,dx,dz,dh:h-c,length2:dx*dx+dz*dz}
}))
export function rampart(x,z,y){
 return walls.some(({a,b,c,dx,dz,dh,length2})=>{
  const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/length2,0,1)
  return y<c+dh*t+.25&&(x-a-dx*t)**2+(z-b-dz*t)**2<.55**2
 })
}
export const town={...terraces(houses),houses,wallPaths}
const {lots}=town
// The last segment always meets the actual jamb at right angles. The
// same local origin describes the open fraction of the wall for walking.
for(const [i,q] of lots.entries()){
 const p=houses[i][5]??{}
 const n=Math.max(1,Math.floor(2*q.a/(p.formal?1.942:2.236)))
 const doors={
  farm:[n%2===1?0:-q.a/n,.256,.68,2.37],hero:[-.873*p.w/8.13,.328*p.h/4.899,.78,2.23],
  chapel:[0,.277,.795,2.519],belfry:[0,.39,.765,2.733],barn:[0,.27,q.a*.449,2.59]
 }
 q.top=(p.h??({belfry:13.05,chapel:5.52,gate:4.51,barn:2.96}[q.kind]))+(p.rise??p.cap??({belfry:5.58,chapel:2.585,gate:1.577,barn:2.14}[q.kind]))
 if(!doors[q.kind])continue
 const [u,sill,radius,height]=doors[q.kind]
 q.door={u,sill,radius,height}
 q.mouth=t=>[q.x+q.c*u+q.s*(q.b+t),q.z-q.s*u+q.c*(q.b+t)]
}
const entrance=i=>[1.09,.04].map(t=>[...lots[i].mouth(t),lots[i].y])
const square=[7.829,5.287],west=[1.71,5.97],fork=[1.762,-3.925]
const mill=[8.81,17.93,7.932],yard=[12.99,25.76,3.76],well=[12.56,36.53,1.09]
export const strandPath=[ascent[1],[-10.21,40.58],[-15.72,39.34],[-21.91,37.22],[-25.63,33.12],
 [-28.25,28.41],[-34.94,24.76],[-39.27,20.52],[-42.37,14.15],[-44.11,8.54],[-49.03,2.34],
 [-51.26,-4.94],[-50.7,-10.67],[-53.82,-16.86],[-55.26,-23.18],[-55.06,-28.23]]
export const lanes=[
 strandPath,[ascent[4],[-5.28,27.36,1.85],[-5.26,30.87],...entrance(20)],
 [ascent[2],[2.64,36.04],[5.13,35.25],[8.28,35.58],well,[16.21,35.7],[20.06,35.76],[27.21,35.64,1.18],...entrance(19)],
 [[5.13,35.25],...entrance(17)],[[20.06,35.76],...entrance(18)],
 [well,[12.86,31.46,1.45],yard,[7.06,24.84,4.141],[5.16,22.75,5.34],ascent[7]],
 [yard,[15.12,25.58,3.77],[20.23,25.97,2.427],...entrance(16)],[yard,...entrance(15)],
 [ascent[6],[-3.63,19.22,6.642],[-3.27,17.67,7.75],[-1.64,17.31,8.47],...entrance(12)],[ascent[8],mill,[12.57,17.52,8.72],[17.88,17.29,6.86],...entrance(14)],
 [[12.57,17.52,8.72],...entrance(13)],
 [...ascent.slice(4),...entrance(0)],
 [square,west,[-4.81,5.92],[-9.74,5.31],...entrance(2)],
 [[-4.81,5.92],...entrance(1)],[square,[11.06,5.93],[14.21,6.18,10.874],...entrance(10)],
 [[11.06,5.93],...entrance(9)],
 [west,[1.87,1.56],fork,[-3.77,-3.89],...entrance(3)],
 [fork,...entrance(4)],[fork,[5.17,-4.198],...entrance(8)]
]
// Grade the middle of the streets from landing to landing, blending
// back to the existing slopes at their edges. Average shared junctions.
const roadLevel=p=>p[2]??elevations[ascent.indexOf(p)]??town.sample(...p).y
const grades=lanes.slice(1).flatMap(line=>line.slice(1).map((point,i)=>{
 const prev=line[i],a=prev[0],b=prev[1],dx=point[0]-a,dz=point[1]-b
 return {a,b,dx,dz,y:roadLevel(prev),rise:roadLevel(point)-roadLevel(prev),inv:1/(dx*dx+dz*dz)}
}))
export function staircase(x,z){
 let distance=Infinity,height=0
 for(let k=7;k<10;k++){
  const [a,b]=ascent[k],[c,d]=ascent[k+1],dx=c-a,dz=d-b
  const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
  const dist=Math.hypot(x-a-dx*t,z-b-dz*t)
  if(dist>=distance)continue
  height=T.MathUtils.lerp(elevations[k],elevations[k+1],t)
  distance=dist
 }
 return {distance,height}
}
export function streetLevel(x,z,h,edge){
 if(z>39||z< -9||x< -18||x>32||edge<-.03&&z<10)return h
 let weight=0,total=0,best=4
 for(const {a,b,dx,dz,y,rise,inv} of grades){
  const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)*inv,0,1)
  const d=(x-a-t*dx)**2+(z-b-t*dz)**2
  if(d>4)continue
  const w=(4-d)**2/(.67+d)
  total+=w*(y+rise*t)
  weight+=w
  best=Math.min(best,d)
 }
 const amount=T.MathUtils.smoothstep(edge,-.03,.93)*(1-T.MathUtils.smoothstep(best,.39,4))
 const level=weight?T.MathUtils.lerp(h,total/weight,amount):h
 // Reserve soil below the final stone steps, including the corners
 // which span two terrain triangles. The vault plinth sits above it.
 if(x<1||x>11||z<9.9||z>21.2)return level
 const {distance:bestStep,height:step}=staircase(x,z)
 const ramp=T.MathUtils.smoothstep(z,10.36,11.15)*(1-T.MathUtils.smoothstep(z,19.45,20.2))*
  T.MathUtils.smoothstep(x,2.21,3.98)
 return Math.min(level,T.MathUtils.lerp(level,step-.184,ramp*(1-T.MathUtils.smoothstep(bestStep,1.15,1.79))))
}
const field=imprint({bounds:[-64,-48,64,144],metresPerUnit:1},lanes)
export const streetDistance=(x,z)=>field.sample(x,z)?.distance??Infinity

export function streets({material,geometry},coastDistance){
 // Carry the sand colour back onto the track before it meets the
 // wave mesh. The same shoreline also controls the plants and walking.
 const pos=geometry.attributes.position,bank=new Float32Array(pos.count)
 for(let i=0;i<pos.count;i++)bank[i]=coastDistance(pos.getX(i),pos.getZ(i))
 geometry.setAttribute('shoreDepth',new T.BufferAttribute(bank,1))
 const {x0,z0,x1,z1}=field
 const bounds=[x0,z0,x1,z1]
 const ink=trailInk({style:trailStyles[0],seed:716,metresPerUnit:1,compact:true,extended:true,
  bounds,strokeScale:1.31,
  site(x,z){
   const edge=field.dabDistance(x,z)-.63
   return edge<1.56?{edge,dry:T.MathUtils.smoothstep(edge,.21,1.18)}:null
  },
  stoneCount:8400,stoneAt:r=>field.at(r(),r(-.614,.614))
 })
 material.defines.SIDE_LANES=1
 Object.assign(material.uniforms,{lanes:{value:field.map},laneInk:{value:ink.map},
  laneBounds:{value:new T.Vector4(x0,z0,1/(x1-x0),1/(z1-z0))}})
}
