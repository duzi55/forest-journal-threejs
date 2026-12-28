import * as T from 'three'
import {crag,bedrock} from '../../src/environment/crag.js'
import {rockNiche} from '../../src/environment/rock-habitat.js'
import {facetedRock} from '../../src/environment/valley-facets.js'
import {outcrop,writeValleyRock,brushNormals} from '../../src/environment/valley-rocks.js'
import {slatePaint} from '../../src/materials/slate.js'

// Every course shares the same indexed surface for paint, planting and collision.
export function slateBed(cuts,heightAt){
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
   const soil=heightAt?.(p.x,p.z)
   const toe=soil==null?0:1-T.MathUtils.smoothstep(p.y-soil,.01,.245)
   tints.push(tone+ink-.101*toe,moss,crest,grain?.[2]??0)
   if(local)bed.push(local.x,local.y,local.z,radius)
   else bed.push(grain?.[0]??0,0,grain?.[1]??0,radius)
   return id
  }
  if(kind==='slab'){
   outcrop(place,indices,emit,rockNiche(radius,1,cover))
   // Short, independently dipping courses spring out beneath the lip.
   // The fractures stop before crossing the entire exposed face.
   for(const [i,[u,t,v,w,h,d,tilt,dip]] of [
    [-.53,.865,.431,.308,.51,.269,.046,.052],
    [-.322,.765,.568,.287,.41,.196,-.062,.031],
    [-.149,.871,.535,.281,.49,.197,-.016,.091],
    [.158,.875,.548,.226,.488,.186,.039,.051],
    [.412,.875,.287,.177,.315,.141,.029,.047],
    [.576,.798,.206,.273,.43,.192,.039,.061]
   ].entries()){
    const faces=bedrock(seed+i*391,(x,y,z)=>place(u+x*w,t+h*(y-1)-x*tilt-z*dip,v+z*d),1)
    writeValleyRock(faces,indices,emit,{seed,cover:0,radius:radius*w})
   }
  }else{
   const faces=radius>2&&h>1.25*radius?crag(seed,place,kind==='split'):
    radius>.58||kind==='bed'?bedrock(seed,place,radius>1?2:1):facetedRock(seed,place)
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
