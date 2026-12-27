// A surveyed hill, in metres. Fit the terrain to entire streets and
// building plots at once. Never pull adjacent doorsteps independently
// up to the original hillside or average across a retaining wall.
import {MathUtils} from 'three'
const {clamp,smoothstep,lerp}=MathUtils
const {min,max,abs}=Math

function sections(lines,flights){
 return lines.flatMap(line=>line.slice(1).map((end,i)=>{
  const start=line[i],[x,z,y]=start,[a,b,h]=end
  const len=Math.hypot(a-x,b-z)
  const f=flights.find(q=>q.from===start&&q.to===end)
  return {x,z,y,dx:(a-x)/len,dz:(b-z)/len,len,rise:h-y,f}
 }))
}

// Cut a shallow bed under the mason's flights. The narrow strip at
// either end is level with the landing, including around a corner.
function street(x,z,lines){
 let best=Infinity,target,total=0,weight=0,stair=false
 for(const line of lines){
  const {x:a,z:b,y,dx,dz,len,rise,f}=line
  const u=x-a,v=z-b,t=clamp(u*dx+v*dz,0,len)
  const d=(u-t*dx)**2+(v-t*dz)**2
  const width=f&&t>.85&&t<len-.727?f.width*.5+.55:1.369
  if(d>width*width)continue
  // Blend gentle crossfalls at shared junctions, never across a
  // riser. Give short approaches the same weight as long roads.
  const surface=y+rise*t/len
  if(!f){
   const w=(1-d/(width*width))**2
   total+=surface*w
   weight+=w
  }
  if(d>=best)continue
  best=d
  stair=!!f
  if(!f){target=surface;continue}
  const s=(x-f.a)*dx+(z-f.b)*dz
  const cut=smoothstep(s,-.26,.38)*(1-smoothstep(s,f.run-.33,f.run+.089))
  target=y+rise*clamp(s/f.run,0,1)-.126*cut
  // In the alley use the masonry itself to carry the rise. Keep the
  // ground beside both flights level with the farmhouse foundations.
  if(f.raised)target=min(target,lerp(f.base,f.crown,smoothstep(f.bench+4.1-z,0,3.14)))
 }
 return stair||weight===0?target:total/weight
}
function site(x,z,lots){
 for(const q of lots){
  const u=x-q.x,v=z-q.z
  if(abs(u*q.c-v*q.s)>q.a+.832)continue
  const depth=u*q.s+v*q.c
  if(depth>=-q.b-.81&&depth<=q.b+q.extra+.581)return q.y
 }
}
// The garden walls sit across grid rows. Keep an upper and lower
// constraint, leaving the break inside real masonry, below its cap.
function bank(x,z,lines){
 for(const line of lines){
  // A diagonal cheek needs the same cut in its own street frame.
  if(line.length===2&&line[0].length===4){
   const [[a,b,h,lo],[c,d,k,hi]]=line,dx=c-a,dz=d-b,len=Math.hypot(dx,dz)
   const t=((x-a)*dx+(z-b)*dz)/(len*len),out=((z-b)*dx-(x-a)*dz)/len
   if(t<-.085||t>1.234||out<-.904||out>.728)continue
   const u=clamp(t,0,1)
   // Include both vertices of a diagonal in the lower plane.
   // Otherwise a triangle rooted behind the face can project a
   // sawtooth of grass across the stone at the foot of the stair.
   return out<-.81?lerp(h,k,u)-.08:lerp(lo,hi,u)
  }
  for(let i=2;i<line.length-1;i++){
   const [a,b,c,lo]=line[i-1],[u,,h,hi]=line[i]
   if(x<a||x>u||z<b-1.26||z>b+.1)continue
   const upper=lerp(c,h,(x-a)/(u-a))-.489
   const foot=lerp(lo,hi,(x-a)/(u-a))
   return z<=b-.41?upper:foot
  }
 }
}
// The walled precinct has one yard. Complete its perimeter behind
// the turrets and the chapel instead of making a mound under each.
function precinct(x,z,polygon){
 let inside=false
 for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
  const [a,b]=polygon[i],[c,d]=polygon[j]
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside
 }
 if(inside)return 12.076-.178*smoothstep(x,3,22)-.037*smoothstep(z,1,10)
}
export function gradeVillage(natural,{lots,flights,retaining,wallPaths},ascent,lanes){
 // Grade the shore track by walking distance, meeting the sand
 // tangentially to avoid moving the tide line or cutting the beach.
 const shore=lanes[0],end=shore.at(-1),tide=natural(end[0],end[1])
 const dist=[0]
 for(let i=1;i<shore.length;i++)dist.push(dist.at(-1)+Math.hypot(shore[i][0]-shore[i-1][0],shore[i][1]-shore[i-1][1]))
 const sand=shore.map(([x,z],i)=>[x,z,lerp(shore[0][2],tide,dist[i]/dist.at(-1))])
 const lines=sections([ascent.slice(0,4),sand,...lanes.slice(1)],flights)
 const scale=1.5,x0=-62,z0=-36,nx=162,nz=129,w=nx+1
 const heights=new Float64Array(w*(nz+1)),ideal=heights.slice(),pull=heights.slice()
 const free=[]
 // A line can affect only its own right-of-way. Bin the survey by
 // lattice row to skip most distance tests, including empty rows.
 const rows=Array.from({length:nz+1},(_,j)=>lines.filter(l=>
  abs(z0+j/scale-l.z-.5*l.dz*l.len)<1.56+.5*abs(l.dz)*l.len))
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const k=i+w*j,x=x0+i/scale,z=z0+j/scale
  const ref=natural(x,z)
  const track=street(x,z,rows[j])
  const h=track!==undefined&&x< -50&&z< -22 ? lerp(track,ref,smoothstep(-z,22,26)):
   track??site(x,z,lots)??bank(x,z,retaining)??precinct(x,z,wallPaths[0])
  heights[k]=h??ref
  if(h!==undefined||!i||!j||i===nx||j===nz)continue
  const margin=max(-x-16,x-29,-z-12,z-40,0)
  const fall=smoothstep(margin,1.6,15)
  if(fall>=1&&x> -17)continue
  pull[k]=.0013+.6*fall
  ideal[k]=ref
  free.push(k)
 }
 // Screened Laplacian relaxation, with a local slope bound wherever
 // the fixed constraints allow it. Done once on the rendered lattice,
 // not once per material sample or per frame.
 const maxRise=.59/scale
 for(let pass=0;pass<68;pass++){
  for(let l=0;l<free.length;l++){
   const k=free[pass%2?free.length-1-l:l]
   const a=heights[k-1],b=heights[k+1],c=heights[k-w],d=heights[k+w]
   const avg=lerp(.25*(a+b+c+d),ideal[k],pull[k])
   const lo=max(a,b,c,d)-maxRise,hi=min(a,b,c,d)+maxRise
   heights[k]=lo<=hi?clamp(avg,lo,hi):.5*(lo+hi)
  }
 }
 return (x,z)=>{
  const u=(x-x0)*scale,v=(z-z0)*scale
  if(u<0||u>=nx||v<0||v>=nz)return natural(x,z)
  const i=Math.floor(u),j=Math.floor(v),k=i+j*w,t=u-i,s=v-j
  const b=heights[k+1],c=heights[k+w]
  return t+s<=1?heights[k]*(1-t-s)+b*t+c*s:
   heights[k+w+1]*(t+s-1)+b*(1-s)+c*(1-t)
 }
}
