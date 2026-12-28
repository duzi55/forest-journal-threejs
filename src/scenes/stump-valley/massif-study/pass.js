import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {BufferGeometry,BufferAttribute} from 'three'

// Separate divides beyond the pass. Each row locates a summit, the
// three unequal runs down from it, and the drift of the descending spur.
// All coordinates refer to the same valley datum in metres.
let seed=7102
const grain=new SimplexNoise({random:()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296})
const chip=(x,z)=>grain.noise(x,z)
const far=[
 [-862,213,-1060,200,203,266,-.31],[-644,192,-1103,181,307,217,.37],
 [-507,183,-1128,188,245,171,.28],[-469,178,-1112,172,282,170,-.48],[-422,172,-1090,220,233,235,-.4],
 [-342,151,-1061,138,282,191,-.19],[-195,111,-993,216,249,217,.33],
 [-135,124,-946,203,291,133,-.16],[-76,108,-969,152,232,165,.48],
 [51,159,-992,160,270,242,-.14],[205,199,-978,144,287,252,-.4]
]
const inner=[
 [-583,167,-814,146,271,152,.31],[-419,112,-760,211,124,178,-.63],
 [-359,109,-759,93,168,119,-.4],[-285,100,-741,166,197,149,.26],
 [-239,89,-722,85,146,159,-.14],[-178,75,-708,99,97,132,.27],
 [-115,71,-677,158,218,120,-.35],[-75,80,-675,137,121,118,-.07],[3,46,-609,156,144,111,.47],
 [151,78,-629,129,187,229,.7]
]
const clamp=t=>Math.max(0,Math.min(1,t))
const max=Math.max,min=Math.min,abs=Math.abs
function grid(left,right,back,front,step,height){
 const w=Math.ceil((right-left)/step),h=Math.ceil((front-back)/step)
 const points=new Float32Array((w+1)*(h+1)*3)
 const indices=new Uint32Array(6*w*h)
 let p=0,k=0
 for(let j=0;j<=h;j++){
  const z=back+(front-back)*j/h
  for(let i=0;i<=w;i++,p++){
   const x=left+(right-left)*i/w
   points[3*p]=x
   points[3*p+1]=height(x,z)
   points[3*p+2]=z
   if(i&&j){
    indices[k++]=p-w-2;indices[k++]=p-1;indices[k++]=p-w-1
    indices[k++]=p-w-1;indices[k++]=p-1;indices[k++]=p
   }
  }
 }
 const g=new BufferGeometry()
 g.setAttribute('position',new BufferAttribute(points,3))
 g.setIndex(new BufferAttribute(indices,1))
 g.userData.rowLength=w+1
 g.computeVertexNormals()
 return g
}

function divide(summits,x,z){
 let crest=-18
 for(const [a,h,b,left,right,run,rake] of summits){
  const s=z-b
  const t=s/run
  if(t<-.85||t>1.36)continue
  const u=x-a-s*rake
  const v=abs(u)/(u<0?left:right)
  const seam=abs(u+.32*s-4*Math.sin(.073*s))
  const cut=max(0,min(.21*t,.14-.008*seam))
  const slope=max(.89*t+.22*v,.72*v+.41*t,.36*v-.98*t,1.16*v-.3*t,.11+.18*v+.14*t)
  crest=max(crest,h*(1-slope-cut))
 }
 return crest
}
export function backRanges(){
 const e=(x,z)=>3.5*chip(.017*x,.012*z)+2*chip(.047*x,.032*z)+.94*chip(.108*x,.078*z)
 return [
  grid(-1180,557,-1380,-686,5.2,(x,z)=>divide(far,x,z)+e(x,z)),
  grid(-799,436,-1010,-404,3.4,(x,z)=>divide(inner,x,z)+.76*e(x,z))
 ]
}

// A long watershed in front of the escarpment. Intersect it with
// oblique resistant beds before the talus fills the mouths of the cuts.
const shoulder=[
 [-281,54,-295,96,161,151,.4],[-182,31,-271,123,124,123,.78],
 [-118,19,-238,76,93,82,.23],[-88,13,-218,96,64,76,.57],
 [-25,14,-295,111,77,129,-.63],[11,18,-242,111,157,87,-.51],[-39,11,-173,47,76,83,-.32]
]
const gaps=[
 [-152,-254,.35,16,38,11],[-128,-229,.99,10,25,6],
 [-108,-222,.33,23,11,6],[-92,-208,.91,10,16,3.8],
 [-27,-276,-.54,21,11,9]
]
function apron(x,z){
 const v=z+222
 const grit=.19*chip(.14*x,.12*z)+.08*chip(x*.41,z*.38)
 const scar=1.19*chip(.033*x,.027*z)+.49*chip(.095*x,.054*z)+grit
 let incision=0
 for(const [a,b,rake,left,right,depth] of gaps){
  const l=z-b
  const dx=x-a-l*rake+.81*scar
  incision=max(incision,depth*clamp((l+32)/31)*clamp((83-l)/59)*clamp(1-abs(dx)/(dx<0?left:right)))
 }
 const flank=divide(shoulder,x+scar,z+scar*.48)-incision
 const level=flank-.085*(x+108)-.038*v+.41*scar
 const upper=clamp((level-16.4)/1.62)
 const lower=clamp((level-10.1)/.85)
 const exposure=clamp((-x-43)/60)*clamp((-z-138)/51)
 const scarp=exposure*(3.1*upper*clamp((v+67)/48)+3.4*lower*clamp((x+125)/32))
 const breakAt=x-.56*v+107+scar
 const slot=clamp(1-abs(breakAt)/6)*clamp((v+36)/31)
 const crest=.59*flank+scarp+.74*scar-3.83*slot
 const wash=abs(x+62-.38*v-.0021*v*v+1.4*scar)
 const gravel=1.14+.059*wash-.017*v+.38*scar
 const stream=gravel-1.96*clamp((14-wash)/11)
 const channel=abs(x+70-.51*v+11*chip(x*.006,.018*z)+scar)
 const bottom=.34*scar+.95+max(0,6.1-channel)*-.31
 const bank=min(1,channel/28)
 const h=max(crest,stream*.72,min(crest*.66+1.6,stream+1.7))*bank+bottom*(1-bank)
 const edge=clamp((x+279+scar*3)/74)*clamp((153-x+scar*4)/69)
 return -5.6+(5.6+h)*clamp((z+416)/92)*clamp((-z-33)/79)*edge+grit*.57
}
export function lowerPass(){
 return grid(-285,161,-420,-25,.83,apron)
}
