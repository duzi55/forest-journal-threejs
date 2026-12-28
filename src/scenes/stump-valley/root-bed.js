import * as T from 'three'
import {scene} from '../../materials/batches.js'
import {rootLitter} from './root-litter.js'
import {turf} from './land.js'

const {min,max,floor,sin,cos,hypot}=Math
const {smoothstep:s,clamp,lerp}=T.MathUtils

// Intersect the fitted wood with the turf just above the old ground.
// Index the resulting line segments once, before displacing the soil.
function contactLines(hero){
 const {index,attributes:{position,wood}}=hero.children[0].geometry
 const bins=new Map(),radius=1.8
 const key=(x,z)=>x+1024*z
 for(let i=0;i<index.count;i+=3){
  let first
  for(let j=0;j<3;j++){
   const a=index.getX(i+j),b=index.getX(i+(j+1)%3)
   const h=wood.getX(a)-.12,k=wood.getX(b)-.12
   if((h<0)===(k<0))continue
   const x=hero.position.x+lerp(position.getX(a),position.getX(b),h/(h-k))
   const z=hero.position.z+lerp(position.getZ(a),position.getZ(b),h/(h-k))
   if(!first){first=[x,z];continue}
   const [u,v]=first,dx=x-u,dz=z-v
   const d=dx*dx+dz*dz
   if(d<1e-10)continue
   const line={u,v,dx,dz,d}
   for(let m=floor((min(x,u)-radius)/2);m<=floor((max(x,u)+radius)/2);m++)
    for(let n=floor((min(z,v)-radius)/2);n<=floor((max(z,v)+radius)/2);n++){
     const id=key(m,n)
     if(!bins.has(id))bins.set(id,[])
     bins.get(id).push(line)
    }
  }
 }
 return (x,z)=>{
  const lines=bins.get(key(floor(x/2),floor(z/2)))
  if(!lines)return radius
  let best=radius*radius
  for(const {u,v,dx,dz,d} of lines){
   const a=x-u,b=z-v,t=clamp((a*dx+b*dz)/d,0,1)
   best=min(best,(a-dx*t)**2+(b-dz*t)**2)
  }
  return Math.sqrt(best)
 }
}

// Two diffuse samples see different sectors of the lower hemisphere.
// Store positions and unlit pigments only. The sun, cloud and solid
// shadow lookups happen in the shader, also when the light moves.
function groundSamples(hero,ground,exposed){
 for(const mesh of hero.children){
  const g=mesh.geometry,{origin,position,wood,growth}=g.attributes
  const p=origin||position
  const make=()=>origin?new T.InstancedBufferAttribute(new Float32Array(p.count*4),4):new T.Float32BufferAttribute(p.count*4,4)
  const left=make(),right=make()
  for(let i=0;i<p.count;i++){
   const x=p.getX(i)+hero.position.x,z=p.getZ(i)+hero.position.z
   const h=p.getY(i)+hero.position.y-ground.heightAt(x,z)
   wood.setX(i,h)
   if(h>7)continue
   const nx=growth.getX(i),nz=growth.getZ(i)
   const length=clamp(1.15+.86*h,1.12,4.8)/max(.46,hypot(nx,nz))
   function sample(a,t,spread){
    const u=x+length*(nx*t-nz*spread),v=z+length*(nz*t+nx*spread)
    const soil=exposed(u,v)
    a.setXYZW(i,u,ground.heightAt(u,v)+.17*(1-soil),v,lerp(turf(u,v),-.46,soil))
   }
   sample(left,.88,.52)
   sample(right,1.54,-.73)
  }
  g.setAttribute('soilA',left)
  g.setAttribute('soilB',right)
  mesh.material.defines.ROOT_BED=1
 }
}

export function rootBed(ground,hero){
 const distance=contactLines(hero)
 // Long intermittent banks with a steeper inner lip and an eroded outer
 // apron. Gaps let islands of taller grass close directly over the wood.
 function lift(x,z,d){
  const load=.52+.24*sin(1.63*x+.72*z)+.18*cos(2.41*z-.87*x)+.12*sin(4.71*x+2.68*z)
  const split=.12*sin(7.34*z+.28*x)+.11*cos(6.71*x-2.35*z)
  return s(load+.52*split,-.07,.92)*(1-s(d,.13,.74+load*.94+split))
 }
 function exposed(x,z){
  const d=distance(x,z)
  if(d>=1.8)return 0
  return clamp(1.59*lift(x,z,d)+.31*(1-s(d,.05,.42))-.23,0,1)
 }
 const g=ground.mesh.geometry,{position,pigments}=g.attributes
 for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i),d=distance(x,z)
  if(d>=1.8)continue
  const h=lift(x,z,d)*(.34+.09*sin(3.67*z-.6*x)+.038*cos(5.37*x+z))
  position.setY(i,position.getY(i)+h)
  // Negative cover denotes freshly turned earth. Keep unbroken meadow
  // at its original value, including the rest of the valley.
  const raw=exposed(x,z)
  if(raw>0)pigments.setZ(i,lerp(pigments.getZ(i),-1,s(raw,.04,.91)))
 }
 ground.mesh.material.defines.ROOT_BED=1
 g.computeVertexNormals()
 groundSamples(hero,ground,exposed)
 function plant(occupied){
  rootLitter(scene,hero,ground.heightAt,occupied,exposed)
  return {
   cover:(x,z)=>distance(x,z)<1.8&&occupied(x,z)?0:1-.995*s(exposed(x,z),.16,.94),
   stature:(x,z)=>1+.58*(1-s(distance(x,z),.18,1.42))*(1-.84*exposed(x,z))
  }
 }
 return {plant}
}
