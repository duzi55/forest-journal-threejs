import * as T from 'three'
import {courses} from './course.js'

// Reuse the shallow-water shader, cloud filter and clock. The contact
// atlas starts with an empty row at the head of the foreground creek.
export function headwaters(water,ground){
 const points=[],uv=[],section=[],fall=[],ids=[],runs=[]
 const cols=8,span=1/water.material.uniforms.fieldScale.value.x
 const ends=new Map()
 // Work upstream from the old seam so texture phase also agrees at forks.
 for(const index of [4,0,3,1,2]){
  const path=courses[index],stops=[0],start=points.length/3
  for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j]
   stops.push(stops[j-1]+Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]))
  }
  const origin=(ends.get(path.at(-1).slice(0,3).join())??0)-stops.at(-1)
  for(let j=0;j<path.length;j++)ends.set(path[j].slice(0,3).join(),origin+stops[j])
  for(let j=1;j<path.length;j++){
   const a=path[j-1],b=path[j],len=stops[j]-stops[j-1]
   const steps=Math.ceil(len/1.25),pitch=(a[2]-b[2])/len
   for(let k=j===1?0:1;k<=steps;k++){
    const t=k/steps,[x,z,y,w]=a.map((q,i)=>T.MathUtils.lerp(q,b[i],t))
    const prev=a
    const next=k===steps?(path[j+1]??b):b
    const dx=next[0]-prev[0],dz=next[1]-prev[1],distance=Math.hypot(dx,dz)
    const lateral=index===4,reach=origin+stops[j-1]+len*t
    const slope=dx/Math.max(.05,dz)
    for(let l=0;l<=cols;l++){
     const reachX=lateral&&z< -164?Math.hypot(1,slope):1
     const offset=(2*l/cols-1)*(w+(lateral?.93:.68))*reachX
     const u=lateral?x+offset:x+offset*dz/distance,v=lateral?z:z-offset*dx/distance
     const depth=v>=-164?y-ground.heightAt(u,v):.43*(1-(offset/w)**2)
     const i=points.length/3
     points.push(u,y,v)
     uv.push(offset/w,reach+(lateral?offset*slope*.82/Math.hypot(1,slope):0))
     section.push(.5+offset/span,0,lateral?slope:0,depth)
     fall.push(pitch)
     if(l&&i-start>cols)ids.push(i,i-cols-1,i-1,i-1,i-cols-1,i-cols-2)
    }
   }
  }
  runs[index]={start,end:points.length/3}
 }
 const g=new T.BufferGeometry()
 for(const [name,values,size] of [['position',points,3],['uv',uv,2],['section',section,4],['fall',fall,1]])
  g.setAttribute(name,new T.Float32BufferAttribute(values,size))
 g.setIndex(ids)
 const mesh=new T.Mesh(g,water.material)
 mesh.name='银溪 · 源沟与汇流'
 mesh.userData.channels={runs,stride:cols+1}
 return mesh
}
