import {V,r,TAU,sin,cos,sqrt,palette,branchOwner,solids} from '../../src/materials/batches.js'
import {canopyAtlas,renderMarks,fir} from '../../src/materials/brush.js'
import {palettes} from '../../src/materials/tree-colours.js'
import {paletteRow} from '../../src/lighting/light.js'
import {bearingShoot} from './shoots.js'
import {wood,barks} from './trees.js'

const axis=a=>V(cos(a),0,sin(a))
const straw=palette('172832 294138 53643b 788145 a2a14e cfb761 ebd47f f9e8ab')
const tips=t=>palettes.栎树(t).lerp(straw(t),.81)
const limb=(nodes,sides=5)=>wood(nodes.map(([p,w])=>[...p,w]),false,sides,.087,barks.longleaf)

// A short trunk opens into crooked fans. Each fan carries several related
// sprays. The pale patches belong to shoots, independent of the sun and
// the camera. Changing flush only changes which shoots use the tip pigment.
export function honeyCrown(asset,{height:h,radius:w,density,flush}){
 const offsets=[],ink=[],dirs=[],shape=[],normals=[],radial=[]
 const green=paletteRow(fir),gold=paletteRow(tips)
 branchOwner(0)
 const foot=V(0,-.024,0)
 const phase=r(0,TAU),lean=axis(phase),slope=r(-.17,.21)
 const arch=asset.foliage==='honey'
 const point=(t,bend)=>foot.clone().addScaledVector(lean,arch?h*(.137*bend+.272*t*slope):(bend+t*slope)*w).setY(foot.y+t*h)
 const girth=Math.min(h*r(.023,.034),w*.127),crotch=r(.135,.293)
 const swing=axis(phase+1.57).multiplyScalar(r(-.094,.104)*(arch?.175*h:w))
 const stem=[point(-.008,0),point(.044,-.012),point(.119,.017),point(crotch,.046),
  point(crotch+.114,.042).addScaledVector(swing,.61),point(.49,-.048).add(swing),
  point(.61,-.079).add(swing),point(.74,-.017),point(.91,.046)]
 const taper=arch?[1.59,1.19,1,.925,.79,.586,.39,.21,.054]:[1.44,1.13,1,.91,.74,.48,.34,.2,.041]
 limb(stem.map((p,i)=>[p,girth*taper[i]]),11)
 for(let j=0;j<6;j++){
  const end=axis(phase+j*2.4).multiplyScalar(girth*r(2.7,4.1)).add(foot)
  const mid=end.clone().lerp(foot,.51).addScaledVector(axis(phase+j*2.4+1.57),r(-.49,.51)*girth)
  end.y=-.038
  mid.y=girth*.29
  limb([[point(.082,0),girth*.54],[mid,girth*.36],[end,.014]],5)
 }
 function spray(center,a,span,depth,tint,warm){
  const u=axis(a),v=axis(a+Math.PI/2),seed=r(0,TAU)
  const count=Math.ceil(78*density*(.64+span/w*2))
  const size=span*.51/Math.sqrt(density)
  for(let k=0;k<count;k++){
   const az=k*2.4+seed,lat=r(-1,1),ring=sqrt(1-lat*lat)
   const lobe=.95+.147*cos(3*az+lat*2.81)+.09*sin(7*lat+seed)
   const reach=lobe*r(.58,1.14)
   const dx=cos(az)*ring,dz=sin(az)*ring
   const n=u.clone().multiplyScalar(dx).addScaledVector(v,dz).setY(lat)
   const pos=center.clone().addScaledVector(u,span*reach*dx).addScaledVector(v,span*.79*dz*reach)
   pos.y+=depth*(lat*reach+dx*.14)
   const s=size*r(.71,1.35)
   offsets.push(...pos)
   normals.push(...n,0)
   radial.push(pos.x/w,pos.z/w)
   dirs.push(...u,0)
   shape.push(1.27*s,s*r(.69,1.08),r(-.43,.43),Math.floor(r(0,16)))
   ink.push(warm?gold:green,(warm?.262:.151)+tint+.041*lat+r(-.042,.04),r(-.018,.018))
  }
 }
 // Author the scaffolding before painting. Altering the leaf count never
 // shifts a fork or changes which groups receive the light pigment.
 const shoots=[],leaders=[]
 for(let i=0;i<11;i++){
  const f=i/10,a=phase+i*2.4+r(-.31,.31),u=axis(a),v=axis(a+1.571)
  // Stagger the leaders along the stem. Some forks divide farther out
  // along an earlier limb so the silhouette opens on more than one axis.
  const j=Math.min(7,3+Math.floor(i*.42))
  const lateral=i===3||i===5||i===8
  const start=lateral?leaders[i===3?0:i-5]:stem[j].clone().lerp(stem[j+1],r(.02,.58))
  const reach=w*(.72-.52*f*f)*r(.79,1.1)
  const end=point(.42+.49*f+r(-.06,.043),.028).addScaledVector(u,reach)
  // In the open, scaffold branches rise out of the trunk, then arch
  // outwards. Keep the low fans broader than the central leaders.
  if(arch)end.addScaledVector(u,reach*(.134-.141*f))
  const knee=start.clone().lerp(end,r(.19,.32)).addScaledVector(v,r(-.074,.091)*w)
  knee.y+=r(-.004,.024)*h
  const fork=knee.clone().lerp(end,r(.3,.54)).addScaledVector(v,r(-.09,.11)*w)
  fork.y+=h*r(-.024,.019)
  const elbow=fork.clone().lerp(end,.53).addScaledVector(u,r(-.04,.08)*w)
  if(arch){
   knee.y+=h*.023*(1-f)
   fork.y+=h*.047*(1-f)
   elbow.y+=h*.031*(1-f)
  }
  const thick=girth*(lateral?.29:.64-.39*f)
  const bough=[[start,thick],[knee,thick*.81],[fork,thick*.65],[elbow,thick*.37],[end,Math.min(.014,thick*.2)]]
  limb(bough,7)
  leaders.push(knee)
  const tint=r(-.047,.051),size=w*r(.264,.346)*(1-f*.17)
  const pigment=r()
  if(i<7){
   const off=axis(a+r(-1.5,1.5))
   const twig=fork.clone().addScaledVector(off,w*r(.102,.233))
   twig.y+=h*r(.017,.098)
   const tip=twig.clone().addScaledVector(off,.094*w)
   tip.y+=.053*h
   limb([[fork,thick*.36],[twig,thick*.17],[tip,.006]],5)
   if(r()<.83)shoots.push([tip,a,size*.43,size*.21,tint-.082,false])
  }
  for(let j=0;j<7;j++){
   const b=a+j*2.4,off=axis(b)
   const tip=j?end.clone().addScaledVector(off,size*r(.68,1.26)):end
   const up=j?r(-.69,1.08)-(arch?.21*(1-f):0):0
   const span=j?size*r(.45,.74):size
   if(j){
    tip.y+=size*.64*up
    const child=bearingShoot(bough,.36+.093*j,tip,thick*.29)
    limb(child,4)
    tip.copy(child.at(-1)[0])
   }
   shoots.push([tip,b,span,span*r(.55,.79),tint+r(-.035,.056),(.64*pigment+.36*r())<flush])
  }
 }
 for(const args of shoots)spray(...args)
 solids(true)
 branchOwner(null)
 renderMarks(offsets,ink,dirs,shape,canopyAtlas(),true,true,normals,radial)
}
