import * as T from 'three'
import {bankAt} from './course.js'
import {streamReach} from './land.js'

// Project the triangles of solid wood and rock, not their AABBs. An AABB
// across a spreading crown would block the entire meadow. Each chart holds
// the bottom and top intersections for the eye of the free camera.
export function footing(ground,solids,guests){
 const west=-72,north=-126,step=.17,stride=852
 const low=new Float32Array(stride*950).fill(Infinity)
 const high=new Float32Array(low.length).fill(-Infinity)
 const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
 function stamp(a,b,c){
  const u=b.x-a.x,v=b.z-a.z,m=c.x-a.x,n=c.z-a.z,det=u*n-v*m
  if(Math.abs(det)<1.e-9)return
  const left=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)-west)/step))
  const right=Math.min(stride-1,Math.floor((Math.max(a.x,b.x,c.x)-west)/step))
  const start=Math.max(0,Math.ceil((Math.min(a.z,b.z,c.z)-north)/step))
  const end=Math.min(949,Math.floor((Math.max(a.z,b.z,c.z)-north)/step))
  for(let j=start;j<=end;j++)for(let i=left;i<=right;i++){
   const x=west+i*step-a.x,z=north+j*step-a.z
   const h=(x*n-z*m)/det,k=(u*z-v*x)/det
   if(h<0||k<0||h+k>1)continue
   const y=a.y+h*(b.y-a.y)+k*(c.y-a.y),at=i+j*stride
   if(y>high[at])high[at]=y
   if(y<low[at])low[at]=y
  }
 }
 for(const solid of solids){
  solid.updateWorldMatrix(true,true)
  solid.traverse(o=>{
   if(!o.isMesh||!(o.userData.solidOccluder||o.userData.treePart==='wood'))return
   const {attributes,index}=o.geometry
   const read=(p,i)=>p.fromBufferAttribute(attributes.position,index?index.getX(i):i).applyMatrix4(o.matrixWorld)
   const count=index?.count??attributes.position.count
   for(let i=0;i<count;i+=3)stamp(read(a,i),read(b,i+1),read(c,i+2))
  })
 }
 const cell=(x,z)=>Math.round((x-west)/step)+stride*Math.round((z-north)/step)
 function surface(x,z){
  const y=ground.heightAt(x,z)??0
  if(!streamReach(z))return y
  const {x:cx,y:water,half}=bankAt(z)
  return Math.abs(x-cx)<half+.12?Math.max(y,water-.089):y
 }
 function floor(x,z){
  const y=surface(x,z)
  const u=(x-west)/step,v=(z-north)/step,i=Math.floor(u),j=Math.floor(v)
  const k=i+stride*j,t=u-i,b=v-j
  // The free camera tests the full solid. Only walkable surfaces follow
  // the continuous bilinear footprint of the scripted walk.
  const lift=h=>h>y&&h<y+1.25?h-y:0
  return y+(1-b)*((1-t)*lift(high[k])+t*lift(high[k+1]))+
   b*((1-t)*lift(high[k+stride])+t*lift(high[k+stride+1]))
 }
 // The travellers obstruct the free camera without becoming a step.
 const people=guests.children.map(o=>{
  const box=new T.Box3().setFromObject(o,true)
  return box.expandByScalar(.19)
 })
 const test=new T.Vector3()
 function blocked(x,z,y){
  test.set(x,y,z)
  if(people.some(box=>box.containsPoint(test)))return true
  const i=cell(x,z)
  return y<high[i]+.129&&y>low[i]-.18&&high[i]>=surface(x,z)+1.25
 }
 // The grass must start outside the wood even when a blade tip
 // can reach up and overlap it. Reuse the camera's solid footprint.
 function occupied(x,z){
  const i=cell(x,z)
  if(!Number.isFinite(low[i]))return false
  const h=ground.heightAt(x,z)
  return high[i]>h+.04&&low[i]<h+.54
 }
 function rainSurface(x,z){
  const i=cell(x,z)
  const base=surface(x,z)
  return x<west||x>west+(stride-1)*step||z<north||z>north+949*step?base:Math.max(base,high[i])
 }
 return {floor,blocked,occupied,rainSurface}
}
