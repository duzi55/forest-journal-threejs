import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {BufferGeometry,Float32BufferAttribute} from 'three'

const ramp=(a,b,t)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
const mix=(a,b,t)=>a+(b-a)*t
function line(c,points){
 let i=1
 while(i<points.length-1&&c>points[i][0])i++
 const [a,p]=points[i-1],[b,q]=points[i]
 return mix(p,q,ramp(a,b,c))
}
// Sections are measured across the ridge. Each pair is a station in
// metres and the elevation or throw at that point. Interpolating between
// mapped breaks keeps the major faces planar.
const crest=[
 [-442,-20],[-347,81],[-323,87],[-303,92],[-298,95],[-286,91],
 [-275,89],[-267,85],[-252,92],[-249,96],[-235,98],[-229,94],[-223,81],
 [-217,81],[-215,77],[-207,76],[-193,78],[-186,76],
 [-172,65],[-166,63],[-159,63],[-150,59],[-132,49],
 [-127,51],[-112,44],[-109,39],[-98,40],[-81,29],[-70,26],[-62,19],
 [-49,16],[-27,6],[-9,-18]
]
const wingProfile=[
 [-335,0],[-318,10],[-278,6],[-249,20],[-242,17],[-229,4],
 [-201,1],[-180,-7],[-133,16],[-124,13],[-104,2],[-22,0]
]
const shearProfile=[
 [-308,0],[-254,12],[-225,19],[-219,18],[-211,8],[-176,0],
 [-165,-9],[-151,-17],[-119,4],[-92,7],[-73,0],[-61,-9],
 [-45,-7],[-2,0]
]
const slabProfile=[
 [-329,0],[-294,-4],[-276,3],[-252,-4],[-245,1],[-231,4],
 [-228,0],[-203,-2],[-187,6],[-183,6],[-178,-2],[-156,-4],
 [-140,4],[-129,3],[-125,0],[-116,2],[-99,-2],[-95,4],
 [-89,1],[-74,-1],[-62,1],[-60,-3],[-47,0],[-34,-1],
 [-21,0]
]
const stepProfile=[
 [-356,0],[-280,-4],[-273,3],[-264,3],[-240,1],[-231,-4],
 [-205,4],[-197,-3],[-154,-2],[-151,0],[-144,-3],[-123,3],
 [-118,2],[-111,-3],[-64,0]
]

// c runs along the divide, t measures travel towards the valley floor.
function elevation(c,t){
 const h=line(c,crest)
 const u=c+.76*t
 const broad=85-.29*(c+262)-.55*Math.max(0,-292-c)
 const relief=mix(h,broad,ramp(6,31,t))
 const cliff=relief-.66*t+.18*Math.max(t-76,0)-7*ramp(60,92,t)*ramp(-260,-150,c)
 // The resistant unit protrudes across the dip of the main face.
 const strike=cliff+.16*u+Math.sin(.1*c+.08*t)*2.3
 const bed=4*ramp(-16,-7,strike)+7*ramp(13,21,strike)-5*ramp(21,35,strike)
 const wing=line(c-.55*t+Math.sin(u*.13),wingProfile)
 const shear=line(c+1.13*t-3*Math.sin(.037*t)+2*Math.cos(.13*c+.02*t),shearProfile)*(.38+.62*ramp(78,42,t))
 const mineral=cliff+.53*wing+.56*shear-13
 const rampart=cliff+.76*shear-10
 // Two tributaries cut across the beds at opposing angles.
 const chasm=20*Math.max(0,1-Math.abs(c+.64*t-1.24*Math.cos(.22*c-.12*t)+190)/24)*ramp(0,19,t)*ramp(97,64,t)
 const gap=15*Math.max(0,1-Math.abs(c-1.24*t+2*Math.cos(.12*u)+258)/17)*ramp(1,25,t)*ramp(74,47,t)
 const slab=line(c+1.02*t+1.47*Math.sin(.19*u-.12*t),slabProfile)
 const fold=ramp(0,31,t)*(Math.max(mineral,rampart)-cliff+bed-3.5)
 const base=cliff+fold-chasm-gap+slab*ramp(0,19,t)*(.43+.31*ramp(-130,-217,c))

 // The secondary joints fade out into the softer part of the slope.
 const crack=Math.max(0,1-Math.abs(c+.39*t+243+2*Math.sin(.11*t))/5.4)
 const rift=4.5*crack*ramp(-39,9,strike)
 const step=line(c-.77*t,stepProfile)*ramp(-78,-189,c)
 const spur=base+step*ramp(0,11,t)*ramp(89,57,t)-rift*ramp(0,5,t)
 const rise=ramp(-442,-338,c)*ramp(-9,-51,c)
 return mix(-18,spur,rise*ramp(175,101,t))
}

// The scree spreads out where streams emerge from the ravines.
function talus(c,t,h,grain){
 const bend=grain.noise(.049*c,.035*t)
 const v=c+.54*t+3.4*bend
 const fan=Math.max(17-.56*Math.abs(v+171),14-.25*Math.abs(v+87),6-.21*Math.abs(v+29))
 const toe=fan-.46*(t-52)+1.67*bend+.55*grain.noise(.075*c,.081*t)
 const bank=grain.noise(.035*c,.03*t)*2.8+1.7*bend
 const saddle=17-.12*(c+173)-.62*(t-39)+bank
 const amount=ramp(7,37,t)*ramp(-67,-97,c)*ramp(-279,-253,c)
 const slope=13-.27*(t-60)-.44*Math.abs(v+119)+bank
 const apron=Math.max(toe,saddle,slope)
 return mix(h,Math.max(h,apron),amount)
}

// Follow the dip of the rock rather than bands of constant altitude.
// Narrow horizons resist erosion to differing degrees on each side
// of the fault. The effect dies out in the fan below the cliff.
function fracture(c,t,h,grain){
 const x=c+.3*t
 const flake=grain.noise(x*.34,t*.28)
 const plane=grain.noise(.067*x,.072*t)
 const joint=grain.noise(.174*(c-.28*t),.112*t)
 const u=c+.61*t
 const fault=6.3*ramp(-188,-182,u)+1.4*plane+3.1*ramp(-225,-234,c+.32*t)
 const y=h+.233*(c+188)-.13*t+fault+.13*flake+3*ramp(-103,-68,c)
 const plate=(level,thickness)=>ramp(level,level+2.4,y)*ramp(level+thickness,level+2.4,y)
 // Each exposed bed ends at a joint or dwindles into the scree.
 const window=(a,b,v)=>ramp(a-14,a,v)*ramp(b+9,b,v)
 const seam=u+2*joint+plane*3
 const upper=plate(64,13)*window(-230,-162,seam)
 const centre=plate(49,13)*(window(-291,-252,seam)+window(-211,-185,seam)+window(-136,-101,seam))
 const foot=plate(26,18)*window(-232,-148,seam)+plate(19,6)*window(-124,-91,seam)
 const mantle=2.5*upper+2.4*centre+1.82*foot
 const strength=ramp(-3,16,h)
 const brittle=ramp(-.4,.55,plane)*ramp(97,54,t)
 const cleave=(.23*joint+.135*flake)*(.36+.84*brittle)+.39*plane
 const drift=strength*mantle*(.51+.13*joint)
 return [h+strength*cleave+.94*drift,drift]
}

// The divide forks towards the rear. The two longer ridges run down
// to a separate drainage basin rather than extruding the skyline.
const divide=[[-440,0],[-334,-14],[-296,6],[-271,-6],[-238,2],[-219,-4],[-191,9],[-164,-3],[-140,5],[-89,-4],[-24,0]]
function hinterland(c,r,grain){
 const crown=elevation(c,0)
 const cut=c-.32*r+3*grain.noise(.04*c,.03*r)
 const north=88-.43*Math.abs(cut+223)-.7*r
 const west=71-.52*Math.abs(c+.34*r+296)-.53*r
 const east=53-.31*Math.abs(c-.82*r+154)-.52*r
 const basin=Math.max(north,west,east)+3*grain.noise(.027*c,.035*r)
 return mix(crown-1.06*r,basin,ramp(0,40,r))*ramp(174,124,r)-18*ramp(124,174,r)
}

export function mainRidge(){
 const points=[],ids=[]
 let seed=659
 const grain=new SimplexNoise({random:()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296})
 const back=108,w=736,h=back+282
 for(let j=0;j<=h;j++){
  const t=(j-back)*(j<back?1.64:.625)
  for(let i=0;i<=w;i++){
   const c=-442+i*.6
   const trace=line(c,divide)+grain.noise(.051*c,.048*t)*1.75
   const z=t-484+.132*(c+244)+trace*ramp(115,0,Math.abs(t)),x=c+.47*t
   const p=points.length/3
   const y=t<0?hinterland(c,-t,grain):talus(c,t,elevation(c,t),grain)
   const [height,drift]=fracture(c,t,y,grain)
   points.push(x+.23*drift,height,z+.71*drift)
   if(i&&j)ids.push(p-w-2,p-1,p-w-1,p-w-1,p-1,p)
  }
 }
 const mesh=new BufferGeometry()
 mesh.setAttribute('position',new Float32BufferAttribute(points,3))
 mesh.setIndex(ids)
 mesh.computeVertexNormals()
 mesh.userData.rowLength=w+1
 return mesh
}
