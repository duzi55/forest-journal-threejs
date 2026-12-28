import * as T from 'three'
import {focalPixels} from '../core/projected-size.js'
import {light} from '../lighting/light.js'

// A regular patch keeps its entire outside ring. Its interior knots
// can move to the coarser grid even when a neighbour stays at full detail.
// Both ends of each morph are vertices of the original painted surface.
const side=12
function layout(side,steps){
 const pitch=side+1
 const x=k=>k%pitch,z=k=>Math.floor(k/pitch)
 const levels=[[],...steps.map(()=>[])]
 const map=steps.map(()=>[])
 for(let j=0;j<=side;j++)for(let i=0;i<=side;i++){
  const k=i+j*pitch
  const edge=!i||!j||i===side||j===side
  let u=i,v=j
  for(const [l,step] of steps.entries()){
   const round=n=>Math.max(step,Math.min(side-step,Math.round(n/step)*step))
   if(!edge){u=round(u);v=round(v)}
   map[l].push(u+v*pitch)
  }
  if(!i||!j)continue
  for(const tri of [[k-pitch-1,k-1,k-pitch],[k-1,k,k-pitch]]){
   levels[0].push(...tri)
   for(const [l,row] of map.entries()){
    const [a,b,c]=tri.map(p=>row[p])
    if(a!==b&&b!==c&&a!==c)levels[l+1].push(a,b,c)
   }
  }
 }
 // Barycentric tests for every removed vertex, in grid coordinates.
 // A change in cell spacing is protected below, as is the entire waterline.
 const tests=map.map((row,l)=>{
  const ids=levels[l+1],checks=[]
  for(let k=0;k<row.length;k++)if(row[k]!==k){
   for(let i=0;i<ids.length;i+=3){
    const a=ids[i],b=ids[i+1],c=ids[i+2]
    const dx=x(b)-x(a),dz=z(b)-z(a),ex=x(c)-x(a),ez=z(c)-z(a)
    const d=dx*ez-dz*ex,px=x(k)-x(a),pz=z(k)-z(a)
    const u=(px*ez-pz*ex)/d,v=(dx*pz-dz*px)/d
    if(u<0||v<0||u+v>1)continue
    checks.push({k,a,b,c,u,v})
    break
   }
  }
  return checks
 })
 return {side,pitch,levels,map,tests,indices:new Int32Array(pitch*pitch)}
}
const broad=layout(side,[2,4]),small=layout(side/2,[2])

export function slopeLevels(mesh){
 const g=mesh.geometry,{widthSegments:nx,heightSegments:nz}=g.parameters
 const {position,normal,pigments}=g.attributes,columns=nx+1
 const patches=[],vertex=new T.Vector3(),morph={value:new T.Vector4()}
 const pivot=new T.Float32BufferAttribute(position.count*3,3)
 g.setAttribute('slopePivot',pivot)
 const offsets=['A','B'].map(suffix=>['slopeMove','slopeAxis','slopeInkDelta'].map(key=>{
  const delta=new T.Float16BufferAttribute(position.count*3,3)
  g.setAttribute(key+suffix,delta)
  return delta
 }))
 const fields=[position,normal,pigments]
 const shadow=new g.index.array.constructor(g.index.count)
 let used=0
 function patch(x,z,pattern){
  const {side,pitch,indices,levels:ends}=pattern
  const w=Math.min(side,nx-x),h=Math.min(side,nz-z)
  const box=new T.Box3(),levels=[]
  let depth=w===side&&h===side?pattern.tests.length:0
  let wet=false,dry=false
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   const k=(z+j)*columns+x+i
   indices[j*pitch+i]=k
   box.expandByPoint(vertex.fromBufferAttribute(position,k))
   if(pigments.getY(k)<.44)wet=true
   if(pigments.getY(k)>-.3)dry=true
   if(depth&&((!j&&i>1&&Math.abs(position.getX(k)-2*position.getX(k-1)+position.getX(k-2))>.00003)||
      (!i&&j>1&&Math.abs(position.getZ(k)-2*position.getZ(k-columns)+position.getZ(k-2*columns))>.00003)))depth=0
  }
  if(wet&&dry)depth=0
  const y=i=>position.getY(indices[i])
  let shadowLevel=0
  for(let l=0;l<depth;l++){
   let worst=0
   const tolerance=l?.105:.043
   for(const {k,a,b,c,u,v} of pattern.tests[l]){
    worst=Math.max(worst,Math.abs(y(k)-((1-u-v)*y(a)+u*y(b)+v*y(c))))
    if(worst>tolerance){
     depth=l
     break
    }
   }
   if(worst<.018)shadowLevel=l+1
  }
  // A small scarp or change of grid pitch should not pin a whole
  // hillside at full resolution. Both layouts keep every rim vertex.
  if(!depth&&pattern===broad){
   for(let j=0;j<h;j+=small.side)for(let i=0;i<w;i+=small.side)patch(x+i,z+j,small)
   return
  }
  const center=box.getCenter(new T.Vector3())
  if(w===side&&h===side){
   for(let l=0;l<=depth;l++)levels.push(Uint32Array.from(ends[l],i=>indices[i]))
  }else{
   const ids=[]
   for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const a=indices[i+j*pitch],b=a+columns
    ids.push(a,b,a+1,b,b+1,a+1)
   }
   levels.push(Uint32Array.from(ids))
  }
  if(depth)for(let i=0;i<indices.length;i++){
   const k=indices[i]
   let from=k
   for(let l=0;l<depth;l++){
    const to=indices[pattern.map[l][i]]
    if(to===from)continue
    pivot.setXYZ(k,center.x,center.y,center.z)
    for(let f=0;f<fields.length;f++){
     const a=fields[f]
     offsets[l][f].setXYZ(k,a.getX(to)-a.getX(from),a.getY(to)-a.getY(from),a.getZ(to)-a.getZ(from))
    }
    from=to
   }
  }
  const caster=levels[shadowLevel]
  shadow.set(caster,used)
  used+=caster.length
  patches.push({center,box,levels})
 }
 for(let z=0;z<nz;z+=side)for(let x=0;x<nx;x+=side)patch(x,z,broad)
 // Keep the full survey for contact probes. Shadows have a separate,
 // camera-independent index with at most 18 mm error at grid samples.
 const full=new T.BufferGeometry()
 full.setAttribute('position',position)
 full.setIndex(g.index)
 mesh.userData.full=full
 const draft=new T.BufferGeometry()
 draft.setAttribute('position',position)
 draft.setIndex(new T.BufferAttribute(shadow.slice(0,used),1))
 mesh.userData.draft=draft
 const index=new T.BufferAttribute(g.index.array.slice(),1).setUsage(T.DynamicDrawUsage)
 g.setIndex(index)
 mesh.material.defines.SLOPE_LEVELS=1
 mesh.material.uniforms.slopeRanges=morph
 const matrix=new T.Matrix4(),frustum=new T.Frustum()
 return function update(eye){
  const focal=focalPixels(eye,light.canvasHeight.value)
  const ranges=morph.value.set(focal/48,focal/26,focal/17,focal/10.4)
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
  let dirty=false
  for(const p of patches){
   const d=eye.position.distanceTo(p.center)
   const tier=d>ranges.w+.02?2:d>ranges.y+.02?1:0
   const ids=frustum.intersectsBox(p.box)?p.levels[Math.min(tier,p.levels.length-1)]:null
   if(ids!==p.ids){p.ids=ids;dirty=true}
  }
  if(!dirty)return
  let count=0
  for(const p of patches)if(p.ids){
   index.array.set(p.ids,count)
   count+=p.ids.length
  }
  g.setDrawRange(0,count)
  if(count){
   index.clearUpdateRanges()
   index.addUpdateRange(0,count)
   index.needsUpdate=true
  }
 }
}
