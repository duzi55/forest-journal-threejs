import * as T from 'three'

// Expand the original instanced brush quads into a regular Godot mesh.
// CUSTOM0=ink, CUSTOM1=shape (x,y,roll,tile), CUSTOM2=direction,
// CUSTOM3=world sprite normal + variant flags. The mesh normal carries the
// world radial vector used by foliage side-lighting.
export function convert(o,id){
 const g=o.geometry
 const at=g?.attributes
 if(!g?.isInstancedBufferGeometry||!at?.shape||!at?.anchor)return []
 const count=at.anchor.count
 if(!count)return []
 const mat=o.material||{}
 const defs=mat.defines||{}
 const brush=mat.uniforms?.brush?.value||null
 const cloud=!!at.cloudNormal||!!defs.LIT_CLOUD
 const foliage=!cloud&&(!!at.leafNormal||o.userData?.treePart==='crown'||
  !!(defs.ROOTED_SPRAYS||defs.GRADED_SPRAYS||defs.LEAF_CLUSTER))
 const layered=foliage&&!!o.userData?.layered
 const rooted=foliage&&!!defs.ROOTED_SPRAYS
 const graded=foliage&&!!defs.GRADED_SPRAYS
 const cluster=foliage&&(!!defs.LEAF_CLUSTER||!!brush?.userData?.cluster)
 let flags=0
 if(foliage)flags|=1
 if(layered)flags|=2
 if(rooted)flags|=4
 if(graded)flags|=8
 if(cluster)flags|=16
 if(cloud)flags|=32

 const m=o.matrixWorld
 const e=m.elements
 const sx=Math.hypot(e[0],e[1],e[2])||1
 const sy=Math.hypot(e[4],e[5],e[6])||1
 const sz=Math.hypot(e[8],e[9],e[10])||1
 const avg=(sx+sy+sz)/3
 const nm=new T.Matrix3().getNormalMatrix(m)
 const ne=nm.elements
 const base=at.position
 const V=base?.count||4
 const uvAttr=at.uv
 const index=at.uv?g.index:g.index
 const src=index?.array||null
 const tri=src?src.length:V
 const verts=count*V
 const position=new Float32Array(verts*3)
 const uv=new Float32Array(verts*2)
 const a=new Float32Array(verts*4)
 const b=new Float32Array(verts*4)
 const c=new Float32Array(verts*4)
 const d=new Float32Array(verts*4)
 const radial=foliage?new Float32Array(verts*3):null
 const indices=new Int32Array(count*tri)

 const ink=at.ink
 const shape=at.shape
 const direction=at.direction
 const leafNormal=at.leafNormal
 const cloudNormal=at.cloudNormal
 const radials=at.radial
 const N=Math.max(0,count|0)

 for(let i=0;i<N;i++){
  const ax=at.anchor.getX(i),ay=at.anchor.getY(i),az=at.anchor.getZ(i)
  const wx=e[0]*ax+e[4]*ay+e[8]*az+e[12]
  const wy=e[1]*ax+e[5]*ay+e[9]*az+e[13]
  const wz=e[2]*ax+e[6]*ay+e[10]*az+e[14]

  const ix=ink?ink.getX(i):0,iy=ink?ink.getY(i):0,iz=ink?ink.getZ(i):0
  let bx=shape.getX(i),by=shape.getY(i),bz=shape.getZ(i),bw=shape.getW(i)
  const dx0=direction.getX(i),dy0=direction.getY(i),dz0=direction.getZ(i),dw=direction.getW(i)

  if(foliage&&rooted){
   bx*=avg;by*=avg
  }else if(dw>=0){
   bx*=sx;by*=sy
  }else{
   bx*=avg;by*=avg
  }

  let dx=dx0,dy=dy0,dz=dz0
  if(foliage){
   // Original shader normalises rooted branch axes and divides camera-facing
   // directions by the model's X scale in view space.
   if(rooted){
    let tx=e[0]*dx0+e[4]*dy0+e[8]*dz0
    let ty=e[1]*dx0+e[5]*dy0+e[9]*dz0
    let tz=e[2]*dx0+e[6]*dy0+e[10]*dz0
    const l=Math.hypot(tx,ty,tz)||1
    dx=tx/l;dy=ty/l;dz=tz/l
   }else{
    const inv=1/Math.max(.01,sx)
    dx=(e[0]*dx0+e[4]*dy0+e[8]*dz0)*inv
    dy=(e[1]*dx0+e[5]*dy0+e[9]*dz0)*inv
    dz=(e[2]*dx0+e[6]*dy0+e[10]*dz0)*inv
   }
  }else if(dw<0){
   const inv=1/Math.max(.01,sx)
   dx=(e[0]*dx0+e[4]*dy0+e[8]*dz0)*inv
   dz=(e[2]*dx0+e[6]*dy0+e[10]*dz0)*inv
   dy=dy0
  }else{
   // Blade wind uses the local height stored in direction.y.
   dx=dx0;dy=dy0*sy;dz=dz0
  }

  let nx=0,ny=0,nz=0,nw=flags
  const srcNormal=cloud?cloudNormal:leafNormal
  if(srcNormal){
   const x=srcNormal.getX(i),y=srcNormal.getY(i),z=srcNormal.getZ(i)
   let tx=ne[0]*x+ne[3]*y+ne[6]*z
   let ty=ne[1]*x+ne[4]*y+ne[7]*z
   let tz=ne[2]*x+ne[5]*y+ne[8]*z
   const l=Math.hypot(tx,ty,tz)
   if(l>.000001){tx/=l;ty/=l;tz/=l}
   nx=tx;ny=ty;nz=tz
  }
  let rx=0,ry=0,rz=0
  if(foliage){
   const u=radials?radials.getX(i):0,v=radials?radials.getY(i):0
   const inv=1/Math.max(.01,sx)
   // radial (x,y) maps to local (x,0,y); divide by X scale as the shader did.
   rx=(e[0]*u+e[8]*v)*inv
   ry=(e[1]*u+e[9]*v)*inv
   rz=(e[2]*u+e[10]*v)*inv
  }

  for(let j=0;j<V;j++){
   const vi=i*V+j
   position[vi*3]=wx;position[vi*3+1]=wy;position[vi*3+2]=wz
   if(uvAttr){uv[vi*2]=uvAttr.getX(j);uv[vi*2+1]=uvAttr.getY(j)}
   a[vi*4]=ix;a[vi*4+1]=iy;a[vi*4+2]=iz;a[vi*4+3]=0
   b[vi*4]=bx;b[vi*4+1]=by;b[vi*4+2]=bz;b[vi*4+3]=bw
   c[vi*4]=dx;c[vi*4+1]=dy;c[vi*4+2]=dz;c[vi*4+3]=dw
   d[vi*4]=nx;d[vi*4+1]=ny;d[vi*4+2]=nz;d[vi*4+3]=nw
   if(radial){radial[vi*3]=rx;radial[vi*3+1]=ry;radial[vi*3+2]=rz}
  }

  const ib=i*tri
  if(src){
   for(let k=0;k<src.length;k+=3){
    const q=i*V
    indices[ib+k]=q+src[k]
    indices[ib+k+1]=q+src[k+2]
    indices[ib+k+2]=q+src[k+1]
   }
  }else{
   for(let k=0;k<tri;k+=3){
    const q=i*V
    indices[ib+k]=q+k
    indices[ib+k+1]=q+k+2
    indices[ib+k+2]=q+k+1
   }
  }
 }

 const batch={
  kind:'sprays',
  position,
  uv,
  a,
  b,
  c,
  d,
  indices
 }
 if(radial)batch.normal=radial
 if(brush)batch.brush=brush
 return [batch]
}
