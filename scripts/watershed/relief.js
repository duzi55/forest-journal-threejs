export {beds,easternBench,jointFaces} from './headwall.js'
import {rockFoot} from './scarp.js'
import {BufferGeometry,BufferAttribute} from 'three'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {erode} from './drainage.js'
const {abs,max,min,hypot,round}=Math
const sat=x=>min(1,max(0,x))
const blend=(a,b,t)=>a+(b-a)*t
let state=1823
const field=new SimplexNoise({random:()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296})
const noise=(x,z)=>field.noise(x,z)

// Sections in local metres. Each station holds distance along the divide,
// the lip's forward offset, elevation, exposed thickness and scarp run.
const escarpment=[
 [-250,-50,0,8,8],[-202,-31,67,20,15],[-177,-27,82,19,14],
 [-148,-24,86,22,14],[-136,-15,89,19,11],[-126,-18,84,21,14],
 [-110,-15,82,22,8],[-100,-14,92,32,11],[-91,-11,94,26,10],
 [-81,-13,107,32,10],[-73,-11,106,28,11],[-70,-16,99,27,11],
 [-64,-20,92,22,10],[-61,-23,91,21,14],[-49,-28,78,21,12],
 [-34,-26,77,28,13],[-26,-21,81,29,10],[-17,-19,79,26,9],
 [-12,-21,75,21,11],[4,-25,67,24,9],[16,-30,61,17,14],
 [23,-35,55,13,13],[39,-37,56,17,9],[51,-39,55,20,6],
 [57,-46,48,15,10],[81,-48,41,19,8],[107,-44,31,8,15],
 [147,-59,36,8,12],[213,-49,5,4,9],[250,-55,0,0,5]
]
const spur=[
 [-250,25,2,1,6],[-179,30,52,17,14],[-141,46,60,21,11],
 [-126,41,52,24,9],[-118,30,52,19,12],[-113,27,46,17,14],
 [-102,20,48,16,7],[-83,26,65,26,9],[-78,34,65,25,12],
 [-61,35,54,19,12],[-49,30,53,20,9],[-45,24,41,18,8],
 [-30,11,32,11,9],[-14,7,17,7,12],[4,17,39,16,8],
 [11,22,40,16,8],[24,23,34,12,11],[45,22,32,13,9],
 [49,17,27,12,5],[68,8,17,7,6],[89,1,13,5,5],
 [120,26,29,8,8],[150,32,33,8,8],[247,45,0,1,5]
]
function section(table,s,z){
 let k=1
 while(k<table.length-1&&s>table[k][0])k++
 const a=table[k-1],b=table[k],u=sat((s-a[0])/(b[0]-a[0]))
 const d=z-blend(a[1],b[1],u)
 const top=blend(a[2],b[2],u),drop=blend(a[3],b[3],u),run=blend(a[4],b[4],u)
 return top + (d<0 ? min(.28*d,5+.78*d,41+1.42*d)
                    : d<run ? -drop*d/run : -drop-.68*(d-run))
}
const fork=[-18,65,10],bend=[-6,87,7],mouth=[16,124,3]
export const streams=[
 [[-41,10,40],[-33,15,34],[-17,23,26],[-12,37,19],[-14,52,13],fork,[-12,71,9],bend,[7,98,6],[19,112,4],mouth,[-7,149,1],[-14,168,.3],[1,192,-1],[17,240,-2.1],[-3,283,-3],[8,320,-4.6]],
 [[-62,54,19],[-53,56,16],[-32,61,12],fork],
 [[75,-17,14],[82,8,12],[64,36,10],[74,56,8],[61,81,6],[35,107,4.8],[26,125,3.5],mouth],
 [[-114,14,38],[-115,22,32],[-119,43,20],[-127,74,12],[-145,106,7],[-165,141,4],[-159,192,-1],[-148,245,-2.8],[-154,320,-4.6]]
]
function segments(paths){
 const lines=[]
 for(const [path,l,r] of paths)for(let j=1;j<path.length;j++){
  const [x,z,h]=path[j-1],[u,v,y]=path[j]
  const a=u-x,b=v-z,d=hypot(a,b)
  lines.push({x,z,h,a,b,dh:y-h,len:d,inv:1/(d*d),l,r})
 }
 return lines
}
const cuts=segments(streams.map(p=>[p]))
function surface(x,z,lines){
 let top=-60
 for(const s of lines){
  if(s.h+max(0,s.dh)<=top)continue
  const dx=x-s.x,dz=z-s.z
  const u=sat((dx*s.a+dz*s.b)*s.inv)
  const a=dx-u*s.a,b=dz-u*s.b
  const cross=(s.a*b-s.b*a)/s.len
  const side=cross>=0?s.l:s.r
  const along=(s.a*a+s.b*b)/s.len
  const distance=Math.sqrt(cross*cross*side*side+along*along*.64)
  top=max(top,s.h+s.dh*u-distance)
 }
 return top
}
function bedLimit(x,z){
 let low=160,base=-70,nearest=1e4,floor=0
 for(const s of cuts){
  const dx=x-s.x,dz=z-s.z,u=sat((dx*s.a+dz*s.b)*s.inv)
  const y=s.h+s.dh*u,d=hypot(dx-u*s.a,dz-u*s.b)
  if(d<nearest){nearest=d;floor=y}
  const f=sat((y-6)/37)
  base=max(base,y-1.56*d)
  low=min(low,y+(.21+.81*f)*d+max(0,d-8)*(.89-.38*f))
 }
 return [low,base,nearest,floor]
}
const width=501, rows=481
function lockBeds(heights,fixed){
 // Unit moves along actual mesh edges, including diagonal channels.
 const paths=[]
 for(const s of cuts){
  const length=abs(s.a)+abs(s.b)
  const path=[]
  for(let k=0;k<=length;k++){
   const dx=round(k*abs(s.a)/length),dz=k-dx
   const i=s.x+250+Math.sign(s.a)*dx+(s.z+160+Math.sign(s.b)*dz)*width
   const h=s.h+s.dh*k/length
   if(k&&fixed[i]){path.push(i);break}
   fixed[i]=1
   heights[i]=h
   path.push(i)
  }
  paths.push(path)
 }
 return paths
}

function grid(w,h,step,x0,z0,get){
 const point=new Float32Array(w*h*3),indices=new Uint32Array(6*(w-1)*(h-1))
 let n=0
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=x0+i*step,z=z0+j*step,k=j*w+i
  point[3*k]=.94027*x+.34043*z-164
  point[3*k+1]=get(x,z,k)
  point[3*k+2]=-.34043*x+.94027*z-453
  if(i&&j){
   indices[n++]=k-w-1;indices[n++]=k-1;indices[n++]=k-w
   indices[n++]=k-w;indices[n++]=k-1;indices[n++]=k
  }
 }
 const geo=new BufferGeometry()
 geo.setAttribute('position',new BufferAttribute(point,3))
 geo.setIndex(new BufferAttribute(indices,1))
 geo.userData.rowLength=w
 geo.computeVertexNormals()
 return geo
}
export function watershed(){
 const {toeY,roof}=rockFoot(width,rows)
 const heights=new Float64Array(width*rows),hard=new Float32Array(heights.length)
 const fixed=new Uint8Array(heights.length)
 const banks=new Float32Array(heights.length),weights=new Float32Array(heights.length)
 for(let i=0;i<heights.length;i++){
  const x=i%width-250,z=Math.floor(i/width)-160
  const joint=noise(x*.043,z*.049)
  const flake=noise(.16*x,.17*z)
  const seam=x+.38*z+joint*.68
  const trace=z+.58*joint+.17*flake
  const rear=max(76-.57*abs(x+83+.34*z),58-.41*abs(x+138-.24*z),
    51-.26*abs(x-12+.25*z),35-.44*abs(x-148-.25*z))+.69*(z+50)+2*joint
  const upper=blend(section(escarpment,seam,trace),rear,sat((-z-45)/45))
  const lower=section(spur,x-.3*z+.67*joint,trace)-max(0,-z-9)*.56
  const fan=12-.051*z-.013*abs(x)+1.26*noise(.014*x,.016*z)+.36*noise(.057*x,.061*z)
  const base=max(upper,lower-6*sat((z-37)/18))
  const rock=sat((base-12)/14)*sat((z+87)/54)*sat((79-z)/33)
  const apron=max(fan,base,fan*.78+.49*base,
    28-.36*abs(z-49)-.41*abs(x+.63*z+51)+1.4*joint,
    22-.31*abs(z-32)-.34*abs(x-.36*z-12)+1.21*joint)
  const edge=min(250-abs(x),z+160,320-z)
  const taper=sat((z-37)/38)*sat((121-z)/36)
  const slope=min(apron,33-.43*(z-38)-.04*abs(x+77)+.78*joint)
  const toe=max(blend(-5,blend(apron,slope,taper),sat(edge/60)),toeY[i]+joint*.82)
  const [cap,bank,distance,floor]=bedLimit(x,z)
  const grade=sat(floor/38)
  banks[i]=floor+(.09+.53*grade)*(Math.sqrt(distance*distance+1)-1)
  weights[i]=sat((8+grade*3-distance)/6)
  const bed=min(max(toe,bank),cap)+sat(distance/14)*rock*1.3*noise(.032*x,.043*z)
  const slip=5*sat((seam+66)/2.1)-4*sat((seam+24)/3)+2*sat((seam-48)/7)
  const plane=bed+.24*x-.06*z+slip+.7*joint
  const shelf=(a,w)=>sat((plane-a)/1.9)*sat((a+w-plane)/(w-1.9))
  const part=(a,b)=>sat((seam-a)/14)*sat((b-seam)/9)
  const scarp=part(-172,-70)*shelf(27,17)*3.8+part(-132,6)*shelf(57,14)*3.7
    +part(-95,35)*shelf(39,11)*2.8+part(-62,86)*shelf(24,15)*3.2
  heights[i]=bed+rock*(.48*joint+.14*flake+scarp)
  hard[i]=rock*.97
 }
 // Limit loose banks to a gentler grade; keep the steeper bedrock.
 const paths=lockBeds(heights,fixed)
 // Protect both banks. A descending centreline alone can still shed
 // runoff over a lower neighbouring face, especially at outside bends.
 const margin=new Float64Array(heights.length).fill(-Infinity)
 for(const path of paths)for(const k of path){
  const h=heights[k],s=sat((h+1)/25)
  for(let j=-5;j<=5;j++)for(let l=-5;l<=5;l++){
   const i=k+j*width+l
   if(i<0||i>=heights.length||fixed[i])continue
   const d=hypot(j,l)
   if(d>5)continue
   margin[i]=max(margin[i],h+.044+.04*s-(.085+.53*s)*max(0,d-1.0))
  }
 }
 // Blend a continuous channel cross section into the talus.
 for(let i=0;i<heights.length;i++)if(!fixed[i]){
  heights[i]=blend(heights[i],banks[i],weights[i])
 }
 for(let pass=0;pass<6;pass++){
  const before=heights.slice()
  for(let i=width+1;i<heights.length-width-1;i++){
   if(fixed[i]||i%width===0||i%width===width-1)continue
   const lift=before[i]
   const grade=.44+4.4*hard[i]
   const a=before[i-1],b=before[i+1],c=before[i-width],d=before[i+width]
   const delta=max(0,lift-min(a,b,c,d)-grade)-max(0,max(a,b,c,d)-lift-grade)
   const bank=blend(lift-delta*.36,(a+b+c+d+2*lift)/6,.94*weights[i])
   heights[i]=max(margin[i],bank)
  }
 }
 for(let i=0;i<hard.length;i++)hard[i]=max(hard[i],weights[i])
 const flow=erode(heights,width,1,hard,fixed,margin)
 const geometry=grid(width,rows,1,-250,-160,(_,__,i)=>heights[i])
 return {geometry,paths,roof,...flow}
}
export function mainRidge(){
 const {geometry}=watershed()
 geometry.userData.strata=true
 return geometry
}

// Beyond the pass, two low divides are seen through separate openings.
function range(z,profile){
 const lines=segments([[profile.map(([x,y,d])=>[x,z+d,y]),.7,.8]])
 return grid(281,115,4,-560,z-230,(x,t)=>{
  const fold=noise(x*.024,t*.013)*3
  const height=surface(x+fold,t+fold,lines)
  const contact=height+.145*x+.17*(t-z)+.5*fold
  const lip=9*sat((contact-98)/8)*sat((128-contact)/22)
  return height+lip+fold*.51+noise(x*.072,t*.042)*1.4
 })
}
export function backRanges(){
 return [range(-481,[[-511,181,28],[-304,121,0],[-253,136,18],[-102,98,23],[-33,125,-31],[46,118,2],[84,127,0],[172,140,13],[182,139,11],[220,123,22],[285,143,2],[322,122,6],[397,147,17],[538,145,23]])]
}
export function lowerPass(){
 return range(-268,[[-417,125,0],[-248,91,29],[-167,100,0],[-112,85,31],[-34,81,18],[9,86,-19],[28,92,0],[84,69,30],[116,78,5],[195,105,24],[214,107,13],[223,100,11],[237,111,0],[432,121,15]])
}
