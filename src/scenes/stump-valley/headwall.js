// Detached joints in the same bedding plane. Each entry locates the centre
// of a resistant rib, its two radii, crown, thickness, dip and strike.
import {Vector3} from 'three'
import {crag} from '../../environment/crag.js'
export const beds=[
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
export function jointFaces([x,z,a,b,top,h,dip,yaw,seed],project){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 return crag(seed,(u,v,w)=>{
  const X=x+c*a*u-s*b*w+2*(1-v)
  const Z=z+s*a*u+c*b*w+.53*h*(1-v)
  const y=top+h*(v-1)+dip*a*u-.38*b*w
  if(!project)return new Vector3(X,y,Z)
  const [px,pz,py]=project(X,Z,y)
  return new Vector3(px,py,pz)
 })
}

// Above the eastern bank the white study ends in a soil spur. Carry
// the same dipping beds across it in three overlapping, broken steps.
const easternBench=[
 [143,31,24,12,35,27,-.13,.16,741],
 [126,39,13,8,29,23,.22,-.24,432],
 [159,39,17,9,27,18,-.37,.27,317]
]

// Retain the original cut faces through the normal pass. Copying a
// height from the crown would lose the overhang and its separate normal.
export function headwall(project,points,bands,ids,rockwork){
 const first=points.length/3,normals=[],m=new Vector3()
 for(const bed of [...beds,...easternBench]){
  for(const {corners,normal,normals:soft} of jointFaces(bed,project)){
   const start=points.length/3
   for(let i=0;i<corners.length;i++){
    const {p}=corners[i]
    points.push(p.x,p.y,p.z)
    bands.push(3-bed[1]/166,.48,0,0)
    rockwork.push(0,0,.08)
    m.copy(normal).lerp(soft[i],.22).normalize()
    normals.push(m.x,m.y,m.z)
   }
   for(let j=2;j<corners.length;j++)ids.push(start,start+j-1,start+j)
  }
 }
 return axis=>axis.array.set(normals,first*3)
}
