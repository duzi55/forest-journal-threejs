import {Vector3,Vector2,ShapeUtils} from 'three'

const vec=(x,y,z)=>new Vector3(x,y,z)
const {atan2}=Math
// Work in a block with x,z in [-1,1], bottom at 0 and top at 1.
// Each fracture keeps a half-space and caps its cut with one polygon.
// Intersections are shared so adjacent faces always meet at the same edge.
export function block(span=1){
 const corners=Array.from({length:8},(_,i)=>vec(((i&1)*2-1)*span,(i>>1)&1,(((i>>2)&1)*2-1)*span))
 let faces=[[0,1,5,4],[2,6,7,3],[0,2,3,1],[4,5,7,6],[0,4,6,2],[1,3,7,5]]
  .map(f=>f.map(i=>corners[i]))
 function cut(x,y,z,k){
  const n=vec(x,y,z),cap=[],keep=[]
  function share(v){
   for(const p of cap)if(v.distanceToSquared(p)<1e-14)return p
   cap.push(v)
   return v
  }
  for(const face of faces){
   const out=[]
   let a=face.at(-1),u=n.dot(a)-k
   for(const b of face){
    const v=n.dot(b)-k
    if((u>0)!==(v>0))out.push(share(a.clone().lerp(b,u/(u-v))))
    if(v<=0)out.push(b)
    a=b;u=v
   }
   if(out.length>=3)keep.push(out)
  }
  if(cap.length>=3){
   const center=cap.reduce((p,v)=>p.add(v),vec()).multiplyScalar(1/cap.length)
   const e=cap[0].clone().sub(center).normalize(),f=n.normalize().cross(e)
   const angle=p=>atan2(f.dot(p)-f.dot(center),e.dot(p)-e.dot(center))
   cap.sort((a,b)=>angle(a)-angle(b))
   keep.push(cap)
  }
  faces=keep
 }
 return {cut,get faces(){return faces}}
}
function splitBlock(seed,worn,profile){
 const bankStone=worn&&profile==='bank'
 const r=(a,b)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const shape=block(),{cut}=shape
 // Unequal ends, and one strong oblique break. Surviving corners give
 // the broad upper plane its silhouette before any small chamfer is cut.
 for(const sign of [-1,1]){
  cut(sign,r(.025,.2),r(-.084,.084),.953)
  cut(r(-.11,.11),r(.028,.144),sign,.968)
 }
 const fracture=Math.floor(r(0,4))
 for(let i=0;i<4;i++){
  const x=i&1?1:-1,z=i&2?1:-1
  const angle=r(.63,1.39),inset=(i===fracture?r(.66,.91):r(.25,.52))+(worn?.065:0)
  cut(x,r(-.12,.2),z*angle,1+angle-inset)
 }
 // A second bedding plane dies into the top, clear of the opposite edge.
 const sign=seed&1?1:-1
 cut(sign*r(.17,.36),1,r(-.1,.1),r(1.019,1.122))
 const a=r(.37,.71),b=r(.39,.65)
 for(const side of [-1,1]){
  cut(a*side,1,r(-.066,.066),1+a-r(.108,.236)-(worn?.086:0))
  cut(r(-.086,.086),1,b*side,1+b-r(.131,.221)-(worn?.071:0))
 }
 if(worn){
  // The bank boulder has a shorter river-facing shoulder. Its three
  // upper cuts leave the full immersed perimeter intact.
  if(bankStone){
   cut(-1,.89,-.337,1.483)
   cut(-.116,1.26,-.947,1.789)
   cut(-.613,1.071,.614,1.635)
  }
  // Water wears the toe of a block too. Keep a flat bed below the water.
  for(const side of [-1,1]){
   cut(side,-.86,r(-.1,.1),r(.64,.86))
   cut(r(-.09,.09),-.86,side,r(.67,.87))
  }
 }
 if(bankStone)flake(shape.faces)
 return shape.faces
}

// Along the upper edge of the stream-facing plane a flake broke away.
// Keep the rest of the original contacts. The two replacement polygons
// can be concave, so their diagonals are chosen in their own planes.
function flake(faces){
 const slope=vec(-1,.89,-.337)
 const roof=faces.find(loop=>loop.every(p=>Math.abs(p.dot(slope)-1.483)<1e-6))
 if(!roof)return
 const i=roof.findIndex(p=>p.y<.55)
 if(i<0)return
 const f=roof[i],a=roof[(i+1)%roof.length]
 const wall=faces.find(loop=>loop.includes(a)&&loop.includes(f)&&loop!==roof)
 const j=wall.indexOf(a)
 const loop=(ring,start)=>ring.slice(start).concat(ring.slice(0,start))
 const upper=loop(roof,i),lower=loop(wall,j)
 const top=upper[3],bottom=lower[3]
 const at=t=>f.clone().lerp(a,t)
 const L=at(.118),R=at(.82)
 const along=[L,at(.188).lerp(top,.088),at(.286).lerp(top,.114),
  at(.373).lerp(top,.081),at(.408).lerp(top,.131),at(.528).lerp(top,.247),
  at(.679).lerp(top,.283),at(.725).lerp(top,.134),at(.788).lerp(top,.149),R]
 const below=[L,at(.24).lerp(bottom,.041),at(.32).lerp(bottom,.028),
  at(.417).lerp(bottom,.057),at(.456).lerp(bottom,.045),at(.577).lerp(bottom,.052),
  at(.694).lerp(bottom,.023),at(.735).lerp(bottom,.016),at(.789).lerp(bottom,.032),R]
 roof.splice(0,roof.length,f,...along,...upper.slice(1))
 wall.splice(0,wall.length,a,...below.slice().reverse(),...lower.slice(1))
 roof.chipped=wall.chipped=true
 for(let k=1;k<along.length;k++){
  const u=along[k-1],v=along[k],x=below[k-1],y=below[k]
  if(x!==u)faces.push([v,u,x])
  if(v!==y)faces.push([v,x,y])
 }
}

// Face area is measured after scaling. Weighting by whole polygons keeps
// a diagonal introduced by triangulation from influencing the lighting.
export function facetedRock(seed,place,worn=false,profile=null){
 return rockFaces(splitBlock(seed,worn,profile),place,worn)
}
export function rockFaces(source,place,worn=false,concave=false){
 const center=place(0,.5,0)
 const verts=new Map(),result=[]
 function vertex(local){
  if(!verts.has(local))verts.set(local,{local,p:place(local.x,local.y,local.z),links:[]})
  return verts.get(local)
 }
 for(const poly of source){
  const corners=poly.map(vertex)
  const n=vec(),a=corners[0].p
  for(let i=2;i<corners.length;i++){
   n.add(corners[i-1].p.clone().sub(a).cross(corners[i].p.clone().sub(a)))
  }
  const area=n.length()*.5
  if(area<(concave?1e-17:1e-9))continue
  if(!concave&&n.dot(a.clone().sub(center))<0){n.negate();corners.reverse()}
  const face={corners,normal:n.normalize(),area}
  if(poly.chipped){
   const u=corners[1].p.clone().sub(a).normalize()
   const v=face.normal.clone().cross(u)
   face.triangles=ShapeUtils.triangulateShape(corners.map(({p})=>new Vector2(u.dot(p),v.dot(p))),[])
  }
  result.push(face)
  for(const q of corners)q.links.push(face)
 }
 for(const face of result){
  face.normals=face.corners.map(q=>{
   const sum=vec()
   for(const other of q.links){
    const dot=face.normal.dot(other.normal)
    if(dot>(worn?.42:.59))sum.addScaledVector(other.normal,other.area*dot)
   }
   return face.normal.clone().lerp(sum.normalize(),worn?.39:.21).normalize()
  })
 }
 return result
}

// Every face owns its vertices. Its triangulation is shared by colour,
// picking, the sun's depth pass, and the camera's contact surface.
export function writeRock(faces,index,emit){
 for(const face of faces){
  if(face.triangles){
   const ids=face.corners.map((q,i)=>emit(q,face.normals[i],face))
   for(const [a,b,c] of face.triangles)index.push(ids[a],ids[b],ids[c])
   continue
  }
  let start,prev
  for(let i=0;i<face.corners.length;i++){
   const at=emit(face.corners[i],face.normals[i],face)
   if(!i)start=at
   if(i>=2)index.push(start,prev,at)
   prev=at
  }
 }
}
