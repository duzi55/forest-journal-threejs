import {BufferGeometry,BufferAttribute} from 'three'
import {SimplexNoise} from 'three/addons/math/SimplexNoise.js'
import {erode} from './drainage.js'
const {abs,max,min,hypot,round}=Math
const sat=x=>min(1,max(0,x))
const blend=(a,b,t)=>a+(b-a)*t
let state=1823
const field=new SimplexNoise({random:()=>((state=Math.imul(1664525,state)+1013904223)>>>0)/4294967296})
const noise=(x,z)=>field.noise(x,z)

// Local coordinates in metres across the view, towards the observer,
// and above the valley floor. The last two values are the flank gradients.
const divide=[
 [-220,-55,49],[-178,-47,78],[-158,-51,76],[-146,-41,87],
 [-128,-26,86],[-117,-29,92],[-100,-31,97],[-94,-32,105],
 [-73,-28,96],[-62,-24,87],[-58,-22,84],[-36,-34,83],[-26,-30,89],
 [-18,-34,77],[1,-48,70],[22,-51,68],[33,-54,63],[43,-63,64],
 [72,-72,47],[89,-80,42],[121,-65,37],[175,-68,24],[218,-94,9]
]
const ridges=[
 [divide,1.38,.79],
 [[divide[5],[-132,-6,79],[-141,15,73],[-151,27,63],[-159,53,53],[-186,81,26]],1.16,.74],
 [[divide[8],[-81,-9,91],[-78,4,87],[-83,17,80],[-78,34,64],[-83,43,61],[-87,70,43],[-108,91,36],[-124,116,17]],1.61,.85],
 [[[-78,34,64],[-64,42,56],[-51,53,49],[-49,70,33],[-33,103,14]],1.46,.63],
 [[divide[12],[-15,-11,69],[-16,3,65],[-6,18,53],[9,24,50],[16,35,42],[31,51,35],[42,65,20],[44,88,10]],1.05,1.43],
 [[divide[15],[33,-32,57],[41,-10,50],[58,7,35],[76,19,32],[103,38,18]],1.04,.63],
 [[[93,-67,38],[120,-29,42],[142,-11,45],[151,4,42],[185,16,22]],.68,1.26],
 [[[175,-5,24],[144,32,35],[136,54,33],[115,78,27],[78,107,13],[45,131,8]],.61,.82],
 [[divide[6],[-98,-70,82],[-114,-102,56],[-100,-138,24]],.84,.77],
 [[divide[14],[-11,-72,62],[-23,-107,41],[-38,-134,20]],.78,1.31]
]
// A connected tree, keyed from the hanging valleys to the shared outfall.
const fork=[-26,43,16],bend=[-6,87,8],mouth=[16,124,3]
const streams=[
 [[-52,-13,65],[-51,1,51],[-44,14,36],[-43,24,29],fork,[-22,62,12],[-12,71,10],bend,[7,98,6],[19,112,4],mouth,[-7,149,1],[-14,168,.3],[1,192,-1],[17,240,-2.1],[-3,283,-3],[8,320,-4.6]],
 [[-30,-9,63],[-27,6,48],[-25,17,36],[-20,35,22],fork],
 [[-63,20,53],[-56,32,39],[-40,40,25],fork],
 [[-3,39,24],[-4,52,17],[3,71,12],[-4,82,9],bend],
 [[13,-30,55],[18,-7,42],[31,10,30],[42,19,22],[58,43,13],[74,56,10],[61,81,7],[35,107,4.8],[26,125,3.5],mouth],
 [[-119,-8,67],[-108,16,48],[-109,41,35],[-125,72,19],[-145,106,10],[-165,141,4],[-159,192,-1],[-148,245,-2.8],[-154,320,-4.6]]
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
const spines=segments(ridges),cuts=segments(streams.map(p=>[p]))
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
  const a=dx-u*s.a,b=dz-u*s.b
  const y=s.h+s.dh*u,d=Math.sqrt(a*a+b*b)
  if(d<nearest){nearest=d;floor=y}
  const wall=1.06+.31*sat((y-24)/27)
  base=max(base,y-1.08*d)
  const apron=sat((39-y)/36)
  low=min(low,y+d*blend(wall,.23,apron)+max(0,d-12)*apron*.62)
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
 const heights=new Float64Array(width*rows),hard=new Float32Array(heights.length)
 const fixed=new Uint8Array(heights.length)
 const banks=new Float32Array(heights.length),weights=new Float32Array(heights.length)
 for(let i=0;i<heights.length;i++){
  const x=i%width-250,z=Math.floor(i/width)-160
  const warp=noise(.023*x,.021*z)*1.8+noise(.069*x,.066*z)*.54
  const crack=noise(.057*x-.032*z,.052*z)*.64+.16*noise(.19*x,.17*z)
  const crest=surface(x+warp,z+warp*.59,spines)
  const fan=max(1,15-.059*z-.021*abs(x))+1.26*noise(.019*x,.018*z)+.38*noise(.057*x,.061*z)
  const base=max(crest,fan,crest*.53+fan*.74)
  // Discontinuous, gently dipping beds. Faults shift only the exposed strata.
  const level=base+.135*x-.17*z+warp*.55+5*sat((x+.68*z+71)/3)
  const bed=(start,end)=>sat((level-start)/2)*sat((end-level)/(end-start-2))
  const ledge=bed(67,81)*sat((-x-21)/20)+bed(43,59)*sat((45-x)/24)+bed(31,40)*sat((x+25)/17)
  const rock=sat((base-16)/25)
  const dist=bedLimit(x,z)
  const [, ,distance,floor]=dist
  const grade=sat(floor/38)
  banks[i]=floor+(.12+.72*grade)*(Math.sqrt(distance*distance+2)-1.414)
  weights[i]=sat((5+grade*3-distance)/5)
  const v=sat((dist[0]-dist[1])/22)
  const [cap,bank]=bedLimit(x+v*warp*1.47,z+v*warp*.63)
  const edge=min(250-abs(x),z+160,320-z)
  const block=base+.12*x+.18*z+warp*.57
  const band=(h,w,t)=>sat((block-h)/w)*sat((h+t-block)/(t-w))
  const plates=6*band(57,4,24)*sat((-x+7)/36)+5*band(44,2,14)*sat((x+49)/44)+5*band(29,4,23)*sat((-x-57)/19)
  const massif=base+rock*(2.1*ledge+crack+plates)+.23*warp
  const toe=blend(-5,massif,sat((edge+2*warp*sat(edge/12))/79))
  const rim=sat((cap-dist[1])/12)
  const cut=min(max(toe,bank),cap)+rock*rim*(1.35*ledge+crack+plates*.23)
  // The daylighted edge of one bedding plane is offset at each fracture.
  const seam=x+.39*z+warp*.81
  const fault=5*sat((seam+68)/3)-4*sat((seam+23)/2)+4*sat((seam-16)/3)
  const dip=cut+.19*x-.054*z+fault+.58*warp
  const patch=(a,b)=>sat((seam-a)/6)*sat((b-seam)/9)
  const shelf=(y,thick)=>sat((dip-y)/2.5)*sat((y+thick-dip)/(thick-2.5))
  const cliff=patch(-128,-52)*(shelf(28,13)*4+shelf(45,21)*6)+patch(-80,21)*shelf(56,15)*5
    +patch(2,55)*(shelf(24,19)*5+shelf(46,9)*3)
  // Narrow joints crossing the beds split their edges into uneven blocks.
  const joint=(a,d,w)=>max(0,1-abs(x+a*z+d+.51*warp)/w)
  const splits=joint(.63,64,4)*6+joint(-.29,89,6)*5+joint(-.34,-5,3)*4+joint(.48,-34,4)*5
  const breakage=.29*noise(.095*x+.048*z,.066*z)+.19*noise(.24*x,.222*z)
  const outcrop=sat((cut-9)/18)*sat((dist[0]-dist[1])/8)
  heights[i]=cut+rim*cliff+outcrop*(breakage-.78*splits)
  hard[i]=rock*min(1,.17+ledge*.75+.18*noise(x*.042,z*.052))
 }
 // Limit loose banks to a gentler grade; keep the steeper bedrock.
 const paths=lockBeds(heights,fixed)
 // Blend a continuous channel cross section into the talus.
 for(let i=0;i<heights.length;i++)if(!fixed[i]){
  heights[i]=blend(heights[i],banks[i],weights[i])
 }
 for(let pass=0;pass<5;pass++){
  const before=heights.slice()
  for(let i=width+1;i<heights.length-width-1;i++){
   if(fixed[i]||i%width===0||i%width===width-1)continue
   const lift=before[i]
   const grade=.44+1.94*sat((lift-9)/30)+.65*hard[i]
   const a=before[i-1],b=before[i+1],c=before[i-width],d=before[i+width]
   const delta=max(0,lift-min(a,b,c,d)-grade)-max(0,max(a,b,c,d)-lift-grade)
   heights[i]-=delta*.36
  }
 }
 for(let i=0;i<hard.length;i++)hard[i]=max(hard[i],weights[i])
 const flow=erode(heights,width,1,hard,fixed)
 const geometry=grid(width,rows,1,-250,-160,(_,__,i)=>heights[i])
 return {geometry,paths,...flow}
}
export function mainRidge(){return watershed().geometry}

// Beyond the pass, two low divides are seen through separate openings.
function range(z,profile){
 const lines=segments([[profile.map(([x,y,d])=>[x,z+d,y]),.7,.8]])
 return grid(281,115,4,-560,z-230,(x,t)=>{
  const fold=noise(x*.024,t*.013)*4
  return surface(x+fold,t+fold,lines)+fold*.5+noise(x*.072,t*.042)*1.6
 })
}
export function backRanges(){
 return [range(-481,[[-511,181,28],[-304,121,0],[-253,136,18],[-102,98,23],[-33,125,-31],[46,118,2],[84,127,0],[172,140,13],[220,123,22],[285,143,2],[322,122,6],[397,147,17],[538,145,23]])]
}
export function lowerPass(){
 return range(-268,[[-417,125,0],[-248,91,29],[-167,100,0],[-112,85,31],[-34,81,18],[9,86,-19],[28,92,0],[84,69,30],[116,78,5],[195,105,24],[237,110,0],[432,121,15]])
}
