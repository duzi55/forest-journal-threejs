import * as T from 'three'
import {crag} from '../../src/environment/crag.js'
import {rockNiche} from '../../src/environment/rock-habitat.js'
import {facetedRock} from '../../src/environment/valley-facets.js'
import {outcrop,writeValleyRock,brushNormals} from '../../src/environment/valley-rocks.js'
import {slatePaint} from '../../src/materials/slate.js'

// Preserve the valley's positions, seed stream, bearing, scale and lean.
// Two landmark silhouettes supplement the original contact geometry.
export function slateBed(cuts){
 const brush=brushNormals()
 const pos=[],normals=[],tints=[],bed=[],retention=[],indices=[]
 for(const [x,y,z,w,h,d,bearing,seed,tilt=.04,lean=.13,cover=.7,pitch=.036+.046*Math.sin(seed*.44),kind] of cuts){
  const c=Math.cos(bearing),s=Math.sin(bearing)
  const place=(u,t,v)=>{
   const dx=w*u+lean*h*(1-t),dz=d*v
   return new T.Vector3(x+dx*c+dz*s,y+h*(t-1)-dx*tilt-dz*pitch,z-dx*s+dz*c)
  }
  const tone=.024*Math.sin(seed*.831)
  const radius=Math.sqrt(w*d)
  const emit=(p,n,ink=0,moss=0,crest=0,grain=null,local=null)=>{
   const id=pos.length/3
   pos.push(p.x,p.y,p.z)
   normals.push(n.x,n.y,n.z)
   brush.add(p,n,moss)
   retention.push(cover)
   tints.push(tone+ink,moss,crest,grain?.[2]??0)
   if(local)bed.push(local.x,local.y,local.z,radius)
   else bed.push(grain?.[0]??0,0,grain?.[1]??0,radius)
   return id
  }
  if(kind==='slab'||kind==='wedge')outcrop(kind,place,indices,emit,rockNiche(radius,1,cover))
  else{
   const faces=radius>2&&h>1.25*radius?crag(seed,place):facetedRock(seed,place)
   writeValleyRock(faces,indices,emit,{seed,cover,radius})
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setAttribute('brushNormal',brush.attribute())
 g.setAttribute('load',new T.Float32BufferAttribute(tints,4))
 g.setAttribute('retention',new T.Float32BufferAttribute(retention,1))
 g.setAttribute('bedding',new T.Float32BufferAttribute(bed,4))
 g.setIndex(indices)
 const mesh=new T.Mesh(g,slatePaint())
 mesh.name='青黛岩台'
 mesh.userData.solidOccluder=true
 return mesh
}

export function slate(seed=817){
 return slateBed([[0,0,0,2.78,1.12,1.64,.072,seed,.095,.19,.225,.05,'slab']])
}
