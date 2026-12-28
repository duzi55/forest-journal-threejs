import {BufferAttribute} from 'three'
import {beds,jointFaces} from '../../src/scenes/stump-valley/headwall.js'
const shells=beds.map(bed=>jointFaces(bed))
// Project each polygon onto the drainage raster. A sloping apron of talus
// builds up around its submerged foot and tapers away from the contact.
export function rockFoot(w,h){
 const roof=new Float32Array(w*h).fill(-100),toeY=roof.slice()
 for(const [index,shell] of shells.entries()){
  const thickness=beds[index][5]
  for(const {corners} of shell)for(let j=2;j<corners.length;j++){
   const a=corners[0].p,b=corners[j-1].p,c=corners[j].p
   const bx=b.x-a.x,bz=b.z-a.z,cx=c.x-a.x,cz=c.z-a.z
   const det=bx*cz-cx*bz
   if(Math.abs(det)<1e-8)continue
   for(let z=Math.ceil(Math.min(a.z,b.z,c.z));z<=Math.max(a.z,b.z,c.z);z++)
   for(let x=Math.ceil(Math.min(a.x,b.x,c.x));x<=Math.max(a.x,b.x,c.x);x++){
    const u=((x-a.x)*cz-(z-a.z)*cx)/det
    const v=((z-a.z)*bx-(x-a.x)*bz)/det
    if(u<0||v<0||u+v>1)continue
    const y=a.y+(b.y-a.y)*u+(c.y-a.y)*v
    const i=(z+160)*w+x+250
    roof[i]=Math.max(roof[i],y)
    toeY[i]=Math.max(toeY[i],y-thickness*(.43+.21*Math.max(0,Math.min(1,(y-34)/20))))
   }
  }
 }
 for(const d of [1,-1]){
  for(let j=0;j<h-2;j++)for(let k=0;k<w-2;k++){
   const i=d===1?(j+1)*w+k+1:(h-j-2)*w+w-k-2
   toeY[i]=Math.max(toeY[i],toeY[i-d]-.77,toeY[i-d*w]-.76,
     toeY[i-d*w-1]-1.08,toeY[i-d*w+1]-1.08)
  }
 }
 return {roof,toeY}
}

// Compute diffuse sky exposure on the regular bed first. Hard rock faces
// share positions along the cuts but keep their individual plane normals.
export function appendStone(geometry){
 const points=[],normals=[],sky=[],ids=[]
 const {position,normal,skyAccess}=geometry.attributes
 for(const shell of shells)for(const {corners,normal:n,normals:soft} of shell){
  const start=position.count+sky.length
  for(let j=0;j<corners.length;j++){
   const {p}=corners[j],m=n.clone().lerp(soft[j],.43).normalize()
   points.push(.94027*p.x+.34043*p.z-164,p.y,-.34043*p.x+.94027*p.z-453)
   normals.push(.94027*m.x+.34043*m.z,m.y,-.34043*m.x+.94027*m.z)
   sky.push(.89+.11*n.y)
  }
  for(let j=2;j<corners.length;j++)ids.push(start,start+j-1,start+j)
 }
 function append(attr,tail){
  const array=new attr.array.constructor(attr.array.length+tail.length)
  array.set(attr.array)
  array.set(tail,attr.array.length)
  return new BufferAttribute(array,attr.itemSize)
 }
 geometry.setIndex(append(geometry.index,ids))
 geometry.setAttribute('position',append(position,points))
 geometry.setAttribute('normal',append(normal,normals))
 geometry.setAttribute('skyAccess',append(skyAccess,sky))
}
