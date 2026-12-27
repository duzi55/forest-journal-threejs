// The gallery's hilltown is a compact study. In the walkable version
// leave space for eaves, stairs, a turning and a front garden per lot.
import * as T from 'three'
import {terraces} from '../../../library/models/hamlet/terraces.js'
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
 // Upper street, mill yard and farm lane. The front doors are turned
 // towards the contour. Leave room behind for light and drainage.
 cottage(.35,13.92,-.053,5.39,4.23,3.34,1.53,{sillGarden:1.35,tiles:0x96422c}),
 cottage(14.51,13.84,-.128,6.16,4.22,3.95,1.722,{storage:1.984,render:0xe6cc9b}),
 cottage(23.68,13.25,-.191,6.32,4.98,4.55,1.9,{flue:true,seat:.947,tiles:0x804039}),
 cottage(15.31,24.22,.061,7.488,4.48,3.65,1.925,{hip:.59,tiles:0x8e4935,porch:true,storage:-3.073}),
 cottage(25.14,24.06,-.097,7.31,4.89,4.62,2.06,{hip:.31,sillGarden:-2.42,seat:2.396}),
 ['hero',5.936,35.39,-.196,1,{w:9.358,d:5.608,h:4.73,rise:2.045}],
 cottage(21.38,35.81,-.124,11.28,5.98,4.25,2.4,{porch:true,sillGarden:4.39,tiles:0x84372d}),
 ['barn',33.91,36.15,-1.12,1],
 ['barn',-9.82,30.07,1.134,1,{w:4.68,d:4.93,h:2.94,rise:1.567}]
]
// Heights are measured at the houses, not inferred from the raw hill.
// Slight falls on each street take water away from the doorsteps.
const levels=[12.06,12.08,12,12.125,12.125,12,12,12,12.095,11.97,11.835,11.86,
 8.22,8.17,8.01,4.57,4.42,1.12,1.03,.96,1.24]
const ring=[[4.72,8.59],[-.67,8.91],[-8,8.422],[-17.3,7.362],[-17.36,-9.75],[-12.27,-14.36],
 [11.39,-14.3],[16,-8.78],[22.83,-5.82],[22.92,5.74],[18.27,8.42],[10.27,9.856]]
const wallPaths=[
 ring.map(([x,z],i)=>[x,z,levels[11]+[1.982,1.989,1.827,1.79,1.78,1.72,1.591,1.68,1.652,1.53,1.524,1.882][i]]),
 [[-17.36,-3.86,11.98],[-20.89,1.36,9.82],[-24.83,7.48,6.94],[-26.31,12.3,4.83],[-22.18,14.18,6.783],[-17.44,13.9,9.41],[-16.29,12.77,9.756],[-15.768,11.413,9.82]]
]
// Copings look downhill. Short returns bury both ends in the gardens.
// Leave the route between the farmhouses open for a second flight.
// Return the lower wall up the side of the steps. A lower planted lip
// follows the flight while its back meets the level mill garden.
const stairGarden=[[-1.56,27.124,3.699,2.811],[.362,29.711,2.727,1.22]]
const retaining=[
 [[-4.87,18.7,8.31],[-4.25,20.03,8.54,4.96],[-.26,20.03,8.65,5.225],[3.57,20.03,8.56,6.617],[4.89,19.219,8.38]],
 [[9.49,19.62,8.48],[10.31,20.71,8.75,4.81],[16.61,20.71,8.67,4.69],[22.58,20.71,8.57,4.61],[27.92,20.71,8.45,4.54],[28.56,19.29,8.19]],
 [[.28,29.67,4.71],[1.33,30.05,4.94,1.812],[6.17,30.05,5.01,2.17],[10.71,30.05,4.92,2.267],[11.43,29.54,4.68]],
 [[15.29,29.62,4.64],[16.09,30.71,4.92,2.13],[21.39,30.71,4.86,2.077],[27.12,30.71,4.78,2.06],[28.57,29.67,4.51]],
 [[-.911,26.839,4.641],[.633,29.87,4.847]],stairGarden
]
// Split the largest walls at standing eye level with recessed soil
// beds. Each runs from left to right along the foot of a terrace.
const beds=[
 [-4.32,-1.22,20.03,5.87],[-1.23,.48,20.03,6.08],[.47,2.41,20.03,6.504],
 [9.998,11.91,20.71,5.57],[18.82,20.98,20.71,5.27],
 [1.14,3.61,30.05,2.567],[8.46,10.48,30.05,2.78],
 [16.32,18.97,30.71,2.55],[24.139,27.127,30.71,2.67]
]
const walls=[...wallPaths,...retaining].flatMap(path=>path.slice(1).map(([x,z,h],i)=>{
 const [a,b,c]=path[i],dx=x-a,dz=z-b
 return {a,b,c,dx,dz,dh:h-c,length2:dx*dx+dz*dz}
}))
export function rampart(x,z,y){
 if(z>19&&z<32&&beds.some(([a,b,v,h])=>y<h+.14&&x>a-.1&&x<b+.1&&z>v&&z<v+.75))return true
 return walls.some(({a,b,c,dx,dz,dh,length2})=>{
  const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/length2,0,1)
  return y<c+dh*t+.25&&(x-a-dx*t)**2+(z-b-dz*t)**2<.55**2
 })
}
export const town={...terraces(houses),houses,wallPaths,retaining,beds,stairGarden}
const {lots}=town
// The last segment always meets the actual jamb at right angles. The
// same local origin describes the open fraction of the wall for walking.
for(const [i,q] of lots.entries()){
 q.y=levels[i]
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
// Each shared node is a landing. One survey drives the mesh, paint,
// planting exclusion, cut / fill, camera centre and free-walk surface.
export const ascent=[
 [-7.5,48,.46],[-5.8,40,.86],[-.52,35.9,1.055],[-.4,31.57,1.21],
 [-3.74,27.12,2.91],[-3.42,22.71,4.63],[-1.772,22.534,4.66],
 [3.36,21.98,6.55],[7.91,19.265,8.25],[8.34,14.65,9.939],
 [7.09,10.331,11.8],[7.829,5.287,11.99],[5.52,3.428,12.046]
]
const square=ascent[11],west=[1.71,5.97,12.061],fork=[1.762,-3.925,12.109]
const highLane=[14.09,18.32,8.14],yard=[13.3,28.35,4.56],well=[13.3,40.21,1.063]
const millDoor=[15.61,28.28,4.572]
const entry=[4.49,40.18,1.085],longhouse=[20.61,40.57,.996]
const court=[-4.81,5.92,12.06],eastCourt=[11.06,5.93,11.94]
export const strandPath=[ascent[1],[-10.21,40.58],[-15.72,39.34],[-21.91,37.22],[-25.63,33.12],
 [-28.25,28.41],[-34.94,24.76],[-39.27,20.52],[-42.37,14.15],[-44.11,8.54],[-49.03,2.34],
 [-51.26,-4.94],[-50.7,-10.67],[-53.82,-16.86],[-55.26,-23.18],[-55.06,-28.23]]
const junction=[-1.948,22.553,4.657]
const passage=[well,[13.3,34.48,2.76],yard]
export const lanes=[
 strandPath,[ascent[3],[-3.39,32.05,1.21],...entrance(20)],
 [ascent[1],[-.65,39.629,1.024],entry,[8.28,40.38,1.109],well,longhouse,[26.86,40.707,.945],...entrance(19)],
 [entry,...entrance(17)],[longhouse,...entrance(18)],passage,
 [junction,[1.162,25.96,4.62],[8.67,27.76,4.61],yard,millDoor,[19.66,28.31,4.45],[24.42,28.45,4.403],...entrance(16)],
 [millDoor,...entrance(15)],
 [ascent[8],[5.74,18.158,8.23],[.46,17.99,8.19],...entrance(12)],
 [ascent[8],[10.11,18.61,8.19],highLane,[18.32,18.08,8.041],[21.62,17.82,7.989],...entrance(14)],
 [highLane,...entrance(13)],
 [...ascent.slice(3,6),junction,...ascent.slice(6),...entrance(0)],
 [square,west,court,[-9.74,5.31,12.02],...entrance(2)],
 [court,...entrance(1)],[square,eastCourt,[14.21,6.18,11.875],...entrance(10)],
 [eastCourt,...entrance(9)],
 [west,[1.87,1.56,12.09],fork,[-3.77,-3.89,12.11],...entrance(3)],
 [fork,...entrance(4)],[fork,[5.17,-4.62,12.085],...entrance(8)]
]
// Set the first and last risers back from the turns. A side street can
// then cross the landing without hitting the end of either parapet.
function flight(points,i,n,foot,head,width=1.84){
 const [x,z,y]=points[i],[u,v,h]=points[i+1]
 const length=Math.hypot(u-x,v-z),dx=(u-x)/length,dz=(v-z)/length
 const run=length-foot-head
 return {raised:points===passage,from:points[i],to:points[i+1],a:x+dx*foot,b:z+dz*foot,y,dx,dz,run,n,width,rise:h-y}
}
town.flights=[
 flight(ascent,3,10,1.13,.71),flight(ascent,4,10,.508,.904),
 flight(ascent,6,11,1.138,.625),flight(ascent,7,10,.585,1.647),
 flight(ascent,8,10,1.131,.474),flight(ascent,9,11,.523,.614),
 flight(passage,0,10,1.49,.845,1.54),flight(passage,1,11,.862,1.58,1.54)
]
// Paired flights get a paved rest. The crossing at the upper
// street remains flush across its whole width.
town.landings=town.flights.flatMap(f=>{
 const next=town.flights.find(g=>g.from===f.to)
 return next&&f.to!==ascent[8]?[[f,next]]:[]
})
// Between the farmhouses the stair is freestanding. Walk its whole
// length, including the rest, while the paths beside it stay low.
const [lower,upper]=town.flights.filter(f=>f.raised)
for(const f of [lower,upper])Object.assign(f,{base:lower.y,crown:upper.to[2],bench:upper.to[1]})
const landing=lower.b-lower.run
function stairDeck(z){
 const f=z>landing?lower:upper
 return f.y+f.rise*T.MathUtils.clamp((f.b-z)/f.run+.5/f.n,0,1)+.044
}
export function stairSide(x,z,y){
 const side=Math.abs(x-lower.a)-lower.width*.5
 return z<lower.b&&z>upper.b-upper.run&&side>-.018&&side<.294&&y<stairDeck(z)+.31
}
// A continuous ramp under each tread lets the eye glide while the
// actual stone steps remain solid. Outside the treads use the soil.
export function stairFloor(x,z,floor){
 if(z<9.4||z>40||x< -5.6||x>15)return floor
 if(Math.abs(x-lower.a)<lower.width*.5+.22&&z<lower.b+.42&&z>upper.b-upper.run-.45){
  const w=T.MathUtils.smoothstep(lower.b-z,-.42,0)*T.MathUtils.smoothstep(z-upper.b+upper.run,-.45,0)
  return T.MathUtils.lerp(floor,Math.max(floor,stairDeck(z)),w)
 }
 for(const f of town.flights){
  if(f.raised)continue
  const dx=x-f.a,dz=z-f.b,s=dx*f.dx+dz*f.dz
  const d=Math.abs(dx*f.dz-dz*f.dx)
  if(s<-.59||s>f.run+.48||d>f.width*.5+.27)continue
  const y=f.y+f.rise*T.MathUtils.clamp(s/f.run+.55/f.n,0,1)+.032
  const w=(1-T.MathUtils.smoothstep(d,f.width*.5-.043,f.width*.5+.27))*
   T.MathUtils.smoothstep(s,-.59,-.095)*(1-T.MathUtils.smoothstep(s,f.run-.114,f.run+.48))
  floor=T.MathUtils.lerp(floor,Math.max(floor,y),w)
 }
 return floor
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
