import {Vector3} from 'three'
import {block,rockFaces} from './valley-facets.js'

// Split a connected shell by a plane without capping the internal
// boundary. Its two sides meet at the same vertices after each slip.
function partition(faces,field){
 const cross=new Map()
 function intersection(p,q,a,b){
  if(cross.get(p)?.has(q))return cross.get(p).get(q)
  const t=p.clone().lerp(q,a/(a-b))
  if(!cross.has(p))cross.set(p,new Map())
  if(!cross.has(q))cross.set(q,new Map())
  cross.get(p).set(q,t);cross.get(q).set(p,t)
  return t
 }
 const out=[]
 for(const ring of faces){
  const lo=[],hi=[]
  let above=false
  let p=ring.at(-1),a=field(p)
  for(const q of ring){
   const b=field(q)
   if((a>1e-8&&b< -1e-8)||(a< -1e-8&&b>1e-8)){
    const v=intersection(p,q,a,b)
    lo.push(v);hi.push(v)
   }
   if(b<=1e-8)lo.push(q)
   if(b>=-1e-8)hi.push(q)
   if(b>1e-8)above=true
   p=q;a=b
  }
  if(lo.length>=3)out.push(lo)
  if(above&&hi.length>=3)out.push(hi)
 }
 return out
}

// Partition at the widest section first so both banks stay affine
// on each piece. Slip parallel to the cutting planes leaves the field
// coordinates unchanged and cannot fold the shell back onto itself.
function shear(faces,yaw,dip,offset,taper,depth){
 const x=Math.cos(yaw),z=Math.sin(yaw)
 const direction=new Vector3(x,0,z)
 const along=p=>p.z*x-p.x*z
 const d=p=>Math.cos(dip)*along(p)+Math.sin(dip)*(p.y-.52)*1.53-offset
 // The two ends die at different rates. Letting the wider end run
 // indefinitely cuts a continuous dark notch through the opposite face.
 const reach=p=>Math.sin(dip)*along(p)*.109-Math.cos(dip)*(p.y-.52)*.223
 const returnBank=p=>.054-.79*reach(p)
 const width=p=>taper+Math.min(reach(p),returnBank(p))
 const gentle=.77+.18*Math.sin(yaw)
 const a=p=>width(p)+d(p)*gentle
 const steep=1.68+.82*Math.cos(dip)*Math.cos(yaw)
 const b=p=>width(p)-d(p)*steep
 const ridge=partition(faces,p=>returnBank(p)-reach(p))
 const parts=partition(partition(partition(ridge,a),b),d)
 for(const p of new Set(parts.flat())){
  const shift=depth*Math.max(0,Math.min(a(p),b(p)))
  p.addScaledVector(direction,shift)
 }
 return parts
}

// A secondary seam dies into the shoulder at both ends. The two
// bevels share the same tip, independent of the underlying face count.
function fissure(faces,z,y,dip,length,width){
 const across=p=>p.z-z+dip*(p.y-y)
 const extent=p=>width*(1-Math.abs(p.y-y)/length)
 faces=partition(partition(faces,p=>p.y-y),across)
 faces=partition(partition(faces,p=>extent(p)+across(p)),p=>extent(p)-1.74*across(p))
 for(const p of new Set(faces.flat())){
  const span=across(p)
  p.x-=1.18*Math.max(0,extent(p)+Math.min(span,-1.74*span))
 }
 return faces
}

// Weather a long, exposed edge. Strike across its middle obliquely,
// tipping the broken part both sideways and vertically. A second,
// shorter facet returns to the original plane beyond the chip.
function wear(faces,rand){
 let longest=0,edge=null
 for(const ring of faces){
  let p=ring.at(-1)
  for(const q of ring){
   const score=p.distanceToSquared(q)*(.28+Math.min(1,p.y+q.y))
   if(score>longest){longest=score;edge=[p,q]}
   p=q
  }
 }
 if(longest<.063)return faces
 const [p,q]=edge
 const center=p.clone().lerp(q,rand(.24,.71))
 const n=q.clone().sub(p).normalize()
 n.add(new Vector3(rand(-.61,.61),rand(-.53,.63),rand(-.59,.53))).normalize()
 const displacement=new Vector3(rand(-1,1),rand(-1,1),rand(-1,1)).cross(n).normalize()
 const w=rand(.134,.28)*Math.sqrt(longest)
 const h=w*rand(.16,.325)
 const left=rand(.43,1.19)*w,right=rand(.63,1.33)*w
 const off=center.dot(n),d=p=>p.dot(n)-off
 // Fade the chip out across the shoulder as well as along the edge.
 // Both coordinates are perpendicular to the displacement, so adjacent
 // banks still share the same vertices and the shell cannot fold over.
 const across=n.clone().cross(displacement)
 const cross=center.dot(across),side=p=>across.dot(p)-cross
 const falloff=p=>{
  const t=d(p),s=side(p)
  return 1-(t>0?t/right:-t/left)-Math.abs(s)/(1.8*w)
 }
 faces=partition(partition(partition(faces,d),side),falloff)
 for(const p of new Set(faces.flat())){
  p.addScaledVector(displacement,h*Math.max(0,falloff(p)))
 }
 return faces
}

// Build the crown, shoulder and foot from intersecting oblique planes.
// No shared run of pillars, no regular divisions in either direction.
export function crag(seed,place,split=false){
 seed=Math.imul(seed^1763,0x9e3779b1)
 const rand=(a,b)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const shape=block(2)
 const phase=rand(0,2*Math.PI)
 function strike(n,start,pitch,distance){
  for(let i=0;i<n;i++){
   const a=start+(i+rand(-.25,.25))*2*Math.PI/n
   const y=rand(...pitch),w=rand(...distance)
   shape.cut(Math.cos(a),y,Math.sin(a),w+y*(y>1?1:.51))
  }
 }
 strike(8,phase,[-.53,.64],[.835,1.012])
 strike(7,phase+.41,[1.31,2.57],[.452,.834])
 strike(5,phase-.24,[-1.15,-.36],[1.041,1.22])
 // Spall the corners at unequal angles. Each new plane only takes
 // material from the exposed end of the previous cuts.
 for(let i=0;i<10;i++){
  const a=phase+i*2.4
  const n=new Vector3(Math.cos(a),rand(-.61,1.78),Math.sin(a))
  const extreme=Math.max(...shape.faces.flat().map(p=>n.dot(p)))
  shape.cut(n.x,n.y,n.z,extreme-rand(.055,.146))
 }
 let faces=shape.faces
 const bearing=rand(-1.21,.78)
 faces=shear(faces,bearing,rand(1.13,1.94),rand(.12,.45),.094,-.63)
 faces=shear(faces,bearing+rand(.73,1.55),rand(-.97,-.26),rand(-.48,.34),.088,-.83)
 faces=shear(faces,bearing-rand(.43,1.12),rand(.38,.99),rand(-.26,.5),.077,.91)
 faces=shear(faces,bearing+rand(1.55,2.88),rand(-.38,.32),rand(-.61,.22),.068,-.55)
 for(let i=0;i<6;i++)faces=wear(faces,rand)
 if(split){
  faces=fissure(faces,.512,.883,.72,.072,.047)
  faces=fissure(faces,.307,.836,-1.02,.082,.034)
 }
 const result=rockFaces(faces,place,false,true)
 for(const f of result)f.roof=f.normal.y>.51
 return result
}

// Low beds break across the bedding and shed thin wedges along the toe.
// Keep the interior of the crown level enough to stand on. Side normals
// start on a different bearing at each height and never align to a box.
export function bedrock(seed,place,depth=1){
 const r=(a,b)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const shape=block(2),phase=r(-3,3)
 for(let j=0;j<3;j++){
  const count=[8,7,5][j]
  for(let i=0;i<count;i++){
   const a=phase+j*.51+(i+r(-.21,.21))*Math.PI*2/count
   const dip=[r(.05,.45),r(.78,1.68),r(-.84,-.35)][j]
   const span=[r(.82,1.03)+.35*dip,r(.35,.68)+dip,r(.55,.81)][j]
   shape.cut(Math.cos(a),dip,Math.sin(a),span)
  }
 }
 let faces=shape.faces
 if(depth>0){
  faces=shear(faces,r(-.5,.7),r(.9,1.28),r(.19,.43),.084,-.77)
  faces=wear(faces,r)
 }
 if(depth>1){
  faces=shear(faces,r(1.17,1.87),r(-.43,.14),r(-.31,.26),.092,-1.11)
  faces=wear(wear(faces,r),r)
  if(depth>2)faces=shear(faces,-.88,.46,.267,.122,1.15)
 }
 const result=rockFaces(faces,place,false,true)
 for(const f of result)f.roof=f.normal.y>.51
 return result
}
