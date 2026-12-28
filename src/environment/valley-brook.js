import * as T from 'three'
import {bedrock} from './crag.js'
import {riverPebble} from './valley-facets.js'
import {writeValleyRock,brushNormals} from './valley-rocks.js'
import {scene} from '../materials/batches.js'
import {tideInk} from '../materials/tide-ink.js'
import {brookPaint,shalePaint} from './valley-brook-paint.js'

// A single monotone station coordinate runs downstream. The sculpted
// river bed, walking heights, bank planting and water use the same section.
// Rows: z, centre x, dx/dz, water level, dy/dz, transverse half width.
const sections=[
 // The upper trickle enters from behind the broken log.
 [-64,-12.81,.18,2.28,-.08,.28],
 [-60,-11.38,.73,1.95,-.054,.37],
 [-55,-6.04,.84,1.71,-.043,.46],
 [-51,-1.4,1.39,1.51,-.046,.44],
 [-47.24,2.49,0,1.386,-.021,1.03],
 // The outside of the meander opens into a pool, with the return
 // channel narrowing sharply behind the travellers before the ford.
 [-45.5,1.08,-1.53,1.36,-.014,1.89],
 [-43,-3.59,-2.13,1.32,-.014,3.43],
 [-41,-7.34,-1.89,1.28,-.022,3.62],
 [-39,-10.31,-.33,1.24,-.014,2.94],
 [-37.9,-10.08,.57,1.224,-.017,2.02],
 [-36,-8.34,1.14,1.195,-.016,1.61],
 [-33.7,-5.63,1.27,1.16,-.013,2.09],
 [-32,-3.55,1.17,1.137,-.013,2.53],
 [-29,-.65,.82,1.091,-.018,2.58],
 [-28.2,.13,1.2,1.076,-.018,2.52],
 [-27.3,1.19,1.06,1.049,-.018,2.04],
 [-26,2.34,.87,.95,-.014,2.16],
 [-23,6.14,1.66,.9,-.018,2.65],
 [-20,10.7,1.18,.85,-.015,3.84],
 [-18,12.26,.68,.82,-.014,3.27],
 [-10,18.95,.52,.71,-.013,2.34],
 [0,21.02,.32,.53,-.019,2.53],
 [13,31.61,.63,.32,-.017,2.36],
 [23,33.46,.02,.095,-.018,2.77],
 [32,37.04,.65,-.09,-.014,2.6]
]

export function bankAt(z){
 let j=1
 while(j<sections.length-1&&sections[j][0]<z)j++
 const a=sections[j-1],b=sections[j],len=b[0]-a[0]
 const u=Math.min(1,Math.max(0,(z-a[0])/len))
 const w=u*u*(3-2*u),l=u*(u-1)*(u-1),r=u*u*(u-1)
 const x=a[1]+(b[1]-a[1])*w+len*(l*a[2]+r*b[2])
 const y=a[3]+(b[3]-a[3])*w+len*(l*a[4]+r*b[4])
 const slope=(b[1]-a[1])*6*u*(1-u)/len+(3*u*u-4*u+1)*a[2]+(3*u*u-2*u)*b[2]
 // Slice across X, leaving enough width on the steeply turning reaches.
 const half=(a[5]+(b[5]-a[5])*w)*Math.sqrt(1+.29*slope*slope)
 return {x,half,y,slope}
}
// Low slabs in pools, larger broken stones near the waterline. The open
// reach around -33 is shallow enough to walk across. Offsets are fractions
// of the local bank width, followed by radii and exposed height.
const ledges=[
 [-60,-.76,.53,.34,.41],[-58.8,.86,.42,.31,.29],[-55.5,-.92,.26,.24,.09],
 [-51,.89,.34,.22,.16],[-47.6,-.94,.42,.19,.24],[-45.7,.97,.42,.24,.17],
 [-44,.63,.22,.16,.11],[-40.8,-1.06,.41,.2,.2],[-38.2,.83,.28,.19,.13],
 [-37.7,.64,.13,.09,.07],[-36.1,-.96,.48,.31,.34],
 [-30.2,.86,.35,.29,.18],[-28.6,.92,.31,.19,.18],
 [-27.5,.49,.2,.16,.09],[-27.3,.82,.14,.12,.12],[-26.5,.96,.49,.42,.32],
 [-26.2,1.17,.42,.28,.28],[-25.81,.07,.29,.21,.16],
 [-25.68,.14,.12,.086,.067],[-25.22,-.94,.72,.61,.54],
 [-24.98,-.61,.37,.24,.18],[-24.17,-.84,.51,.24,.24],[-23.45,.73,.32,.26,.19],
 [-22.97,.94,.67,.5,.33],[-22.55,.72,.43,.28,.29],[-22.35,.91,.93,.655,.53],
 [-22.1,1.36,.71,.7,.35],[-21.38,.96,.39,.22,.23],[-20.87,.22,.31,.25,.16],
 [-20.43,.08,.41,.24,.12],[-20.13,.82,.59,.46,.39],// Four beds of a single outcrop, independently inclined and fractured.
 [-20.899,1.213,1.38,1.06,1.51,[.31,.11,-.146,114]],
 [-20.55,1.28,1.08,.84,1.16,[-.34,-.23,-.073,149]],
 [-20.825,1.033,.84,.68,.88,[.45,.106,-.175,119]],
 [-20.13,1.042,1.28,.63,.57,[-.14,-.13,-.096,435]],
 [-19.64,.81,.67,.66,.41],[-18.95,-.97,.68,.42,.47],[-17.84,-1.13,1.33,.76,.67],
 [-15.3,.81,.56,.38,.29],[-13,-.94,1.21,.87,.92],[-12.4,-.7,.22,.19,.13],
 [-9.46,.76,.49,.32,.27],[-7.51,.88,.72,.55,.59],[-3,-.95,.65,.42,.37],
 [-1,-1.06,.45,.5,.33],[2.83,.88,.81,.67,.46],[6.4,-.94,.66,.41,.35],
 [8,-.78,.34,.19,.21],[12,.92,1.01,.71,.76],[15.3,.2,.24,.22,.18],
 [15.6,.65,.63,.47,.38],[16.25,.76,.37,.31,.28],[21.55,-.84,1.2,.85,.71],
 [22.1,-.48,.61,.27,.22],[24.68,.92,.7,.32,.29],[26,-.37,.44,.26,.19]
]
const example=[
 [-3.51,-.67,.36,.27,.24],[-2.88,.58,.26,.18,.17],[-2.37,.78,.53,.38,.48],
 [-1.27,-.72,.5,.35,.23],[-.78,-.37,.18,.17,.12],[-.54,.16,.17,.11,.13],
 [-.38,.82,.42,.32,.25],[.01,.52,.28,.21,.13],[.67,-.74,.69,.43,.52],
 [1.23,-.41,.26,.19,.17],[1.73,.77,.23,.21,.17],[2.85,.68,.52,.32,.34],
 [3.11,-.48,.14,.13,.11]
]

function cutStones({section,seed,heightAt,sample},root){
 // Keep this stream independent of the meadow and tree seeds.
 const rand=(a,b)=>a+(b-a)*((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 const strokes=brushNormals()
 const material=shalePaint(seed,!!sample)
 const bedding=[],points=[],normals=[],tones=[],ids=[],stones=[]
 const vertex=(x,y,z,tone,lichen,moss)=>{
  const i=points.length/3
  points.push(x,y,z)
  tones.push(tone,y-section(z).y,lichen,moss)
  return i
 }
 function cut(x,z,w,d,h,plane){
  const channel=section(z),bed=heightAt(x,z)
  if(bed==null)return
  const offset=Math.abs(x-channel.x)-channel.half
  if(sample?offset>.03:w<.41&&offset>.38&&bed>channel.y+.14)return
  const angles=[rand(-.73,.73),rand(-.21,.27),rand(-.21,.18),seed]
  const [angle,tilt,pitch,shape]=plane||angles
  const tint=rand(-.08,.08)
  const lichen=plane ? .97:Math.abs(x-channel.x)>.78*channel.half?rand(.28,.62):0
  const base=Math.max(channel.y,bed-.26*h)
  // Rotate the long axis towards the current before applying the two
  // radii. The wet section continues below the water to a broader heel.
  const slope=(section(z+.07).x-section(z-.07).x)/.14
  const yaw=plane?angle:Math.atan2(-1,slope)+angle*.54
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const bottom=Math.min(bed,channel.y,base-.31*h)-.11
  const faces=plane?bedrock(shape,(u,t,v)=>new T.Vector3(
   x+w*u*c+d*v*s,bottom+(base+h-bottom)*t+h*(u*tilt+v*pitch),z+d*v*c-w*u*s
  ),h>1.3?3:2):riverPebble(shape,(u,t,v)=>new T.Vector3(
   x+w*u*c+d*v*s,base+h*((t-.51)*2+.32*(u*tilt+v*pitch)),z+d*v*c-w*u*s
  ),w<.305)
  const radius=Math.sqrt(w*d)
  writeValleyRock(faces,ids,(p,normal,ink,moss,crest,grain,local)=>{
   normals.push(normal.x,normal.y,normal.z)
   strokes.add(p,normal,moss)
   bedding.push(local.x,local.y,local.z,radius)
   return vertex(p.x,p.y,p.z,tint+.101+.451*local.y,lichen*local.y,moss*(.5+.5*crest))
  },{seed:shape,cover:lichen,radius,clearance:p=>p.y-section(p.z).y})
  // Intersect the actual facets with the sloping water surface. Foam
  // tracks the wet perimeter, not an ellipse drawn around a bounding box.
  const edges=[]
  for(const face of faces){
   let a=face.corners.at(-1).p,ha=a.y-section(a.z).y
   for(const {p:b} of face.corners){
    const hb=b.y-section(b.z).y
    if((ha>0)!==(hb>0)){
     const p=a.clone().lerp(b,ha/(ha-hb))
     if(!edges.some(([i,j])=>(p.x-i)**2+(p.z-j)**2<1e-9))edges.push([p.x,p.z])
    }
    a=b;ha=hb
   }
  }
  if(edges.length<3)return
  edges.sort((a,b)=>Math.atan2(a[1]-z,a[0]-x)-Math.atan2(b[1]-z,b[0]-x))
  const across=Math.max(...edges.map(([u])=>Math.abs(u-x)))
  const along=Math.max(...edges.map(([,v])=>Math.abs(v-z)))
  stones.push({x,z,w:across,d:along,h,edges})
 }
 for(const [z,f,w,d,h,plane] of sample?example:ledges){
  const bank=section(z),x=bank.x+f*bank.half
  cut(x,z,w,d,h,plane)
  // Let a pair collect on just one shoulder of a parent stone.
  // The companion offsets follow the tangent, including on bends.
  if(plane||w<.255)continue
  const side=rand(0,1)<.5?-1:1
  const yaw=Math.atan2(1,(section(z+.07).x-section(z-.07).x)/.14)
  const c=Math.cos(yaw),s=Math.sin(yaw)
  for(let j=0;j<2;j++){
   const u=w*(j?rand(.68,.98):rand(-.11,.36)),v=d*side*(j?1.04:1.23)
   const r=Math.min(.32,w*(j?rand(.16,.26):rand(.28,.44)))
   cut(x+u*c-v*s,z+u*s+v*c,r,r*rand(.62,.93),r*rand(.36,.68))
  }
 }
 // A slumped shoulder meets the vertical joint just above the wash.
 // Build it last to keep the downstream scatter independent of this cut.
 if(!sample)cut(14.32,-20.303,.731,.49,.714,[-.42,.29,-.138,891])
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('bedding',new T.Float32BufferAttribute(bedding,4))
 g.setAttribute('tint',new T.Float32BufferAttribute(tones,4))
 g.setIndex(ids)
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setAttribute('brushNormal',strokes.attribute())
 const shale=new T.Mesh(g,material)
 shale.userData.solidOccluder=true
 shale.name='水线 · 湿石与苔斑'
 root.add(shale)
 return stones
}

// A narrow ribbon follows the current. One subtraction in the shader turns
// x into a texture coordinate, even at a hairpin bend. The field stores
// contact distance, lee turbulence and two scales of rock silhouette.
function contactField({section,begin,end,sample},stones){
 const width=sample?144:240,height=sample?384:2048,span=sample?4.2:11.6
 const pixels=new Uint8Array(width*height*4)
 const row=(end-begin)/height,col=span/width
 const x0=Array.from({length:height},(_,j)=>section(begin+(j+.5)*row).x-span/2)
 for(let i=0;i<pixels.length;i+=4)pixels[i]=255
 for(const {x,z,w,d,h,edges} of stones){
  const first=Math.max(0,Math.floor((z-d-.75-begin)/row))
  const last=Math.min(height-1,Math.ceil((z+2*d+1.5-begin)/row))
  const bank=section(z),off=x-bank.x
  const slope=(section(z+.12).x-section(z-.12).x)/.24
  const along=1/Math.sqrt(1+slope*slope),side=along*Math.hypot(w,d*slope)
  for(let j=first;j<=last;j++){
   const pz=begin+(j+.5)*row
   const lee=(pz-z)/along-Math.min(.26,d*.75)
   const half=Math.min(.68,side*.8)+lee*.23
   const wake=lee<=0?0:Math.max(0,1-lee/(d*1.9+.83))*.94
   for(let i=0;i<width;i++){
    const px=x0[j]+(i+.5)*col,k=(j*width+i)*4
    if(wake>0){
     const radius=Math.abs((i+.5)*col-span/2-off)*along
     const strength=wake*Math.max(0,1-(radius/half)**2)
     pixels[k+1]=Math.max(pixels[k+1],Math.round(255*strength))
    }
    if(Math.abs(px-x)>1.15*w+.62||Math.abs(pz-z)>1.15*d+.62)continue
    let dist=.62*.62,inside=false
    for(let a=0;a<edges.length;a++){
     const p=edges[a],q=edges[(a+1)%edges.length]
     const u=px-p[0],v=pz-p[1],ex=q[0]-p[0],ez=q[1]-p[1]
     const t=Math.max(0,Math.min(1,(u*ex+v*ez)/(ex*ex+ez*ez)))
     dist=Math.min(dist,(u-ex*t)**2+(v-ez*t)**2)
     if((p[1]>pz)!==(q[1]>pz)&&u<ex*v/ez)inside=!inside
    }
    const gap=Math.sqrt(dist)*(inside?-1:1)
    pixels[k]=Math.min(pixels[k],Math.max(0,Math.round(255*(gap+.18)/.8)))
    const rock=Math.max(0,Math.min(1,.54-gap/(.12+w*.21)))
    pixels[k+2]=Math.max(pixels[k+2],Math.round(255*rock*Math.min(1,h*.91)))
    pixels[k+3]=Math.max(pixels[k+3],Math.round(255*rock))
   }
  }
 }
 const field=new T.DataTexture(pixels,width,height)
 field.magFilter=T.LinearFilter
 field.minFilter=T.LinearMipmapLinearFilter
 field.generateMipmaps=true
 field.needsUpdate=true
 return {field,span}
}

function paintBrook(site){
 const {begin,end,section,sample,speed,seed,heightAt}=site
 const ink=tideInk(seed)
 const root=new T.Group()
 root.name='银蓝山溪'
 const stones=cutStones(site,root)
 const {field,span}=contactField(site,stones)
 const rows=sample?126:560,cols=sample?32:38
 const points=[],uv=[],flow=[],fall=[],ids=[]
 let arc=0,last=section(begin)
 for(let i=0;i<=rows;i++){
  const z=begin+(end-begin)*i/rows,{x,half,y}=section(z)
  const a=section(z-.09),b=section(z+.09)
  const slope=(b.x-a.x)/.18,lift=(a.y-b.y)/.18
  if(i)arc+=Math.hypot((end-begin)/rows,x-last.x,y-last.y)
  for(let j=0;j<=cols;j++){
   // Keep both ends of every row inside a dry triangle, even at the
   // oblique bends where a single height cell can span half a metre.
   const offset=(2*j/cols-1)*(half+(sample?.09:.93))
   const t=offset/half,bed=heightAt(x+offset,z)
   const k=points.length/3
   points.push(x+offset,y,z)
   // Correct the sheared station on bends so short crests cross the
   // current nearly at right angles. Leave room on the inside radius.
   uv.push(t,arc+offset*slope*.82/Math.hypot(1,slope))
   flow.push(offset/span+.5,(z-begin)/(end-begin),slope,bed===null?-.5:y-bed)
   fall.push(lift)
   if(i&&j)ids.push(k,k-cols-1,k-1,k-1,k-cols-1,k-cols-2)
  }
  last={x,y}
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('section',new T.Float32BufferAttribute(flow,4))
 g.setAttribute('fall',new T.Float32BufferAttribute(fall,1))
 g.setIndex(ids)
 const t={value:0}
 const water=new T.Mesh(g,brookPaint({ink,field,span,length:end-begin,sample,t,brush:site.brush}))
 water.name='银溪 · 碎光与回水'
 root.add(water)
 scene.add(root)
 return {stones,water,update(seconds){t.value=seconds*speed}}
}

export function valleyBrook({heightAt,brush,seed=764,speed=1}){
 return paintBrook({begin:-64,end:32,section:bankAt,heightAt,seed,speed,brush})
}

// The asset preview uses the same wet stones and light response on a short
// bend. Only this swatch has open, dry-brushed edges against white paper.
export function brookSample({seed=764,speed=1}={}){
 const section=z=>({
  x:1.37*Math.sin(z*.99-.3)+.14*z,
  half:1.17+.13*Math.cos(1.89*z)+.036*z,
  y:-.059*z-.109*Math.tanh(3.4*(z+.49))
 })
 const heightAt=(x,z)=>section(z).y-.12
 return paintBrook({begin:-5.23,end:5.23,section,heightAt,sample:true,seed,speed}).update
}
