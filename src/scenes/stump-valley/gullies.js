import {MathUtils} from 'three'
import {courses} from './course.js'

const {smoothstep:s,lerp}=MathUtils
const {max,min,hypot,floor}=Math

// Spatial lookup shared by the bank cuts and the mountain vegetation.
// Signed cross sections follow the downhill tangent, even where a feeder
// flows sideways across the valley or briefly turns back towards the ridge.
const cells=new Map()
for(const line of courses)for(let j=1;j<line.length;j++){
 const [x,z,y,w]=line[j-1],[u,v,h,r]=line[j]
 if(z> -112)break
 const dx=u-x,dz=v-z,length=hypot(dx,dz)
 const segment={x,z,y,w,dx,dz,dh:h-y,dw:r-w,inv:1/(length*length)}
 for(let b=floor((min(z,v)-22)/16);b<=floor((max(z,v)+22)/16);b++)
 for(let a=floor((min(x,u)-22)/16);a<=floor((max(x,u)+22)/16);a++){
  const key=a+b*1024
  if(!cells.has(key))cells.set(key,[])
  cells.get(key).push(segment)
 }
}
export function channel(x,z){
 const lines=cells.get(floor(x/16)+floor(z/16)*1024)
 if(!lines)return null
 let best=22*22,at,section
 for(const a of lines){
  const u=x-a.x,v=z-a.z,t=min(1,max(0,(u*a.dx+v*a.dz)*a.inv))
  const d=(u-a.dx*t)**2+(v-a.dz*t)**2
  if(d<best){best=d;at=t;section=a}
 }
 if(!section)return null
 return {d:Math.sqrt(best),y:section.y+section.dh*at,w:section.w+section.dw*at}
}

export function incise(points,bands,ids,rockwork,rim,ringEnd){
 // Split a shared edge once for both adjacent faces. Concentrate the
 // extra samples in wet ground without retessellating the whole horizon.
 const original=ids.slice(),cuts=new Map(),floor=[]
 for(let i=0;i<points.length/3;i++)floor.push(i<ringEnd)
 ids.length=0
 const keyBase=1e7
 function split(a,b){
  if(a>b)return split(b,a)
  if(a<rim&&b<rim)return -1
  const dx=points[3*b]-points[3*a],dz=points[3*b+2]-points[3*a+2]
  const size=dx*dx+dz*dz
  // Stop at a 1.36 m edge even at the divide. Shorter splits there
  // mostly produced subpixel triangles beneath the stream.
  if(size<1.86)return -1
  const x=points[3*a]+dx*.5,z=points[3*a+2]+dz*.5
  if(z> -116||z< -500||x>5||x< -270)return -1
  const key=a*keyBase+b
  if(cuts.has(key))return cuts.get(key)
  const q=channel(x,z)
  if(!q||q.d>q.w+.76+Math.sqrt(size)*.59)return -1
  const id=points.length/3
  cuts.set(key,id)
  floor.push(floor[a]&&floor[b])
  for(const attr of [points,bands,rockwork]){
   const n=attr===bands?4:3
   for(let i=0;i<n;i++)attr.push((attr[a*n+i]+attr[b*n+i])*.5)
  }
  return id
 }
 function face(a,b,c){
  const u=split(a,b),v=split(b,c),w=split(c,a)
  if(u<0&&v<0&&w<0){ids.push(a,b,c);return}
  if(u<0){face(b,c,a);return}
  if(v<0&&w>=0){face(c,a,b);return}
  if(v<0){face(a,u,c);face(u,b,c);return}
  face(u,b,v)
  if(w<0){face(a,u,c);face(u,v,c)}
  else{face(a,u,w);face(w,u,v);face(w,v,c)}
 }
 for(let i=0;i<original.length;i+=3)face(original[i],original[i+1],original[i+2])
 for(let i=rim;i<points.length/3;i++){
  const x=points[3*i],z=points[3*i+2],h=points[3*i+1]
  const q=channel(x,z)
  if(!q)continue
  const edge=q.d-q.w
  const rise=max(0,h-q.y)
  const bed=q.y-.54+.78*s(edge,-.54,.45)
  const bank=bed+min(.45*max(0,edge),rise)*s(edge,.15,3.9)
  // Only raise the continuous valley floor. Detached caps can be cut
  // away by the stream, but must never be pulled out of the ground.
  const fill=floor[i]
  const shelf=max(h,q.y+.32+.08*edge+.18*Math.sin(.43*x+.28*z))
  const flood=fill?lerp(shelf,h,s(edge,6,20)):h
  const target=lerp(bank,flood,s(edge,1.4,6+min(8,rise*.61)))
  points[3*i+1]=fill?target:min(h,target)
  rockwork[3*i]=max(rockwork[3*i],1-s(edge,0,4))
 }
}
