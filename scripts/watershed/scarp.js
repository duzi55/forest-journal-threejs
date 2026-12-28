// Detached joints in the same bedding plane. Each entry locates the centre
// of a resistant rib, its two radii, crown, thickness, dip and strike.
import {Vector3,BufferAttribute} from 'three'
import {crag} from '../../src/environment/crag.js'
const beds=[
 [-148,-18,36,14,87,28,-.17,.19,114],
 [-110,-12,23,12,82,22,-.21,.18,542],
 [-98,-9,17,10,91,29,.24,.24,317],
 [-79,-15,22,14,103,35,-.35,-.18,779],
 [-81,-8,10,9,89,26,-.41,-.28,412],
 [-74,-5,19,10,86,27,-.26,-.1,412],
 [-53,-17,25,10,84,28,-.29,.31,905],
 [-16,-19,24,11,78,24,-.16,.2,215],
 [9,-24,24,13,68,26,-.28,-.15,131],
 [35,-37,33,15,59,24,-.23,.21,662],
 [-5,4,13,9,49,16,-.21,-.17,177],
 [55,-33,21,11,49,16,-.16,.04,768],
 [-151,33,29,16,61,26,-.32,-.15,345],
 [-92,16,14,10,63,20,.22,.39,513],
 [-68,22,26,13,63,24,-.32,.11,779],
 [-58,32,16,9,45,18,-.23,-.14,182],
 [-47,28,11,8,43,21,-.32,-.47,249],
 [14,16,21,12,40,22,-.24,.21,621],
 [34,22,16,10,36,18,-.24,.04,205],
 [-76,39,13,6,38,13,-.28,.11,179],
 [-87,49,20,11,39,23,-.28,.16,512],
 [-49,38,16,8,35,15,-.26,-.11,411],
 [-3,1,15,8,48,17,-.27,.35,432],
 [15,-14,23,10,54,20,-.22,.19,632],
 [40,-22,17,8,42,12,-.22,.08,552],
]
function faces([x,z,a,b,top,h,dip,yaw,seed]){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 return crag(seed,(u,v,w)=>{
  const X=x+c*a*u-s*b*w+2*(1-v)
  const Z=z+s*a*u+c*b*w+.53*h*(1-v)
  const y=top+h*(v-1)+dip*a*u-.38*b*w
  return new Vector3(X,y,Z)
 })
}
const shells=beds.map(faces)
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
