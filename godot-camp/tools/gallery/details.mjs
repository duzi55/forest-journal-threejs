import * as T from 'three'

const MODE={cloud:0,impasto:1,spray:2,mark:3,riven:4}
const CLOUD_CORNERS=[[0,1],[1,1],[0,0],[1,0]]

const raw=(a,i,k)=>a.normalized?Math.round(a.array[i*a.itemSize+k]):a.array[i*a.itemSize+k]
const unit=(a,i,k)=>a.normalized?a.array[i*a.itemSize+k]/255:a.array[i*a.itemSize+k]

function putPoint(P,o,e,x,y,z){
 P[o]=e[0]*x+e[4]*y+e[8]*z+e[12]
 P[o+1]=e[1]*x+e[5]*y+e[9]*z+e[13]
 P[o+2]=e[2]*x+e[6]*y+e[10]*z+e[14]
}
function putNormal(N,o,nm,x,y,z){
 const e=nm.elements
 let a=e[0]*x+e[3]*y+e[6]*z,b=e[1]*x+e[4]*y+e[7]*z,c=e[2]*x+e[5]*y+e[8]*z
 const l=Math.hypot(a,b,c)||1
 N[o]=a/l;N[o+1]=b/l;N[o+2]=c/l
}
function normalVec(nm,x,y,z){
 const e=nm.elements
 let a=e[0]*x+e[3]*y+e[6]*z,b=e[1]*x+e[4]*y+e[7]*z,c=e[2]*x+e[5]*y+e[8]*z
 const l=Math.hypot(a,b,c)||1
 return [a/l,b/l,c/l]
}
function linearVec(e,x,y,z){
 return [e[0]*x+e[4]*y+e[8]*z,e[1]*x+e[5]*y+e[9]*z,e[2]*x+e[6]*y+e[10]*z]
}
function unitVec(v){
 const l=Math.hypot(v[0],v[1],v[2])||1
 v[0]/=l;v[1]/=l;v[2]/=l
 return v
}
function quadInfo(g){
 const s=g.attributes,count=g.instanceCount??0,bc=s.position.count,ii=g.index.array,nI=ii.length
 return {s,count,bc,ii,nI,nV:count*bc,nT:count*nI}
}
function pushedIndices(I,t,off,ii,nI){
 for(let k=0;k<nI;k+=3){I[t++]=off+ii[k];I[t++]=off+ii[k+2];I[t++]=off+ii[k+1]}
 return t
}
function batch(P,N,UV,A,B,C,D,I,brush){
 return {kind:'details',position:P,normal:N,uv:UV,a:A,b:B,c:C,d:D,indices:I,brush}
}

function impasto(o,id){
 const g=o.geometry,q=quadInfo(g),s=q.s,m=o.matrixWorld,e=m.elements,nm=new T.Matrix3().getNormalMatrix(m)
 const nV=q.nV,nT=q.nT
 const P=new Float32Array(nV*3),N=new Float32Array(nV*3),UV=new Float32Array(nV*2)
 const A=new Float32Array(nV*4),B=new Float32Array(nV*4),C=new Float32Array(nV*4),D=new Float32Array(nV*4)
 const I=new Int32Array(nT)
 const defs=o.material.defines||{}
 const flags=(defs.OPEN_SKY?1:0)|(defs.WALKABLE_WALLS?2:0)
 let v=0,t=0
 for(let i=0;i<q.count;i++){
  const ox=s.origin.getX(i),oy=s.origin.getY(i),oz=s.origin.getZ(i)
  const ux=s.U.getX(i),uy=s.U.getY(i),uz=s.U.getZ(i)
  const vx=s.V.getX(i),vy=s.V.getY(i),vz=s.V.getZ(i)
  const ax=s.axis.getX(i),ay=s.axis.getY(i),az=s.axis.getZ(i)
  const tile=Math.floor(s.tile.getX(i)+.5),tx=tile%4,ty=Math.floor(tile/4)
  const au=s.anchorUV.getX(i),av=s.anchorUV.getY(i),chalk=s.chalk.getX(i)
  const p0=unit(s.paint,i,0),p1=unit(s.paint,i,1),p2=unit(s.paint,i,2),kind=raw(s.paint,i,3)
  const off=v
  for(let b=0;b<q.bc;b++,v++){
   const bx=q.s.position.array[b*3],by=q.s.position.array[b*3+1]
   const bu=q.s.uv.array[b*2],bv=q.s.uv.array[b*2+1]
   putPoint(P,v*3,e,ox+ux*bx+vx*by,oy+uy*bx+vy*by,oz+uz*bx+vz*by)
   putNormal(N,v*3,nm,ax,ay,az)
   UV[v*2]=(tx+bu)*.25;UV[v*2+1]=(ty+bv)*.25
   A[v*4]=p0;A[v*4+1]=p1;A[v*4+2]=p2;A[v*4+3]=kind
   B[v*4]=au+bx*.028;B[v*4+1]=av+by*.028;B[v*4+2]=chalk;B[v*4+3]=0
   C[v*4]=0;C[v*4+1]=0;C[v*4+2]=0;C[v*4+3]=flags
   D[v*4]=0;D[v*4+1]=0;D[v*4+2]=0;D[v*4+3]=MODE.impasto
  }
  t=pushedIndices(I,t,off,q.ii,q.nI)
 }
 return batch(P,N,UV,A,B,C,D,I,o.material.uniforms?.brush?.value)
}

function sprays(o,id){
 const g=o.geometry,q=quadInfo(g),s=q.s,m=o.matrixWorld,e=m.elements,nm=new T.Matrix3().getNormalMatrix(m)
 const nV=q.nV,nT=q.nT
 const P=new Float32Array(nV*3),N=new Float32Array(nV*3),UV=new Float32Array(nV*2)
 const A=new Float32Array(nV*4),B=new Float32Array(nV*4),C=new Float32Array(nV*4),D=new Float32Array(nV*4)
 const I=new Int32Array(nT)
 let v=0,t=0
 for(let i=0;i<q.count;i++){
  const px=s.anchor.getX(i),py=s.anchor.getY(i),pz=s.anchor.getZ(i)
  const ux=s.a.getX(i),uy=s.a.getY(i),uz=s.a.getZ(i)
  const vx=s.b.getX(i),vy=s.b.getY(i),vz=s.b.getZ(i)
  const ax=s.axis.getX(i),ay=s.axis.getY(i),az=s.axis.getZ(i)
  const r0=unit(s.tint,i,0),r1=unit(s.tint,i,1),r2=unit(s.tint,i,2)
  const code=raw(s.tint,i,3),tile=((code%16)+16)%16,tx=tile%4,ty=Math.floor(tile/4)
  const green=code>=16?1:0,off=v
  for(let b=0;b<q.bc;b++,v++){
   const bx=q.s.position.array[b*3],by=q.s.position.array[b*3+1]
   const bu=q.s.uv.array[b*2],bv=q.s.uv.array[b*2+1]
   putPoint(P,v*3,e,px+ux*bx+vx*by,py+uy*bx+vy*by,pz+uz*bx+vz*by)
   putNormal(N,v*3,nm,ax,ay,az)
   UV[v*2]=(tx+bu)*.25;UV[v*2+1]=(ty+bv)*.25
   A[v*4]=r0;A[v*4+1]=r1;A[v*4+2]=r2;A[v*4+3]=green
   B[v*4]=B[v*4+1]=B[v*4+2]=B[v*4+3]=0
   C[v*4]=C[v*4+1]=C[v*4+2]=C[v*4+3]=0
   D[v*4]=D[v*4+1]=D[v*4+2]=0;D[v*4+3]=MODE.spray
  }
  t=pushedIndices(I,t,off,q.ii,q.nI)
 }
 return batch(P,N,UV,A,B,C,D,I,o.material.uniforms?.brush?.value)
}

function marks(o,id){
 const g=o.geometry,q=quadInfo(g),s=q.s,m=o.matrixWorld,e=m.elements,nm=new T.Matrix3().getNormalMatrix(m)
 const nV=q.nV,nT=q.nT
 const P=new Float32Array(nV*3),N=new Float32Array(nV*3),UV=new Float32Array(nV*2)
 const A=new Float32Array(nV*4),B=new Float32Array(nV*4),C=new Float32Array(nV*4),D=new Float32Array(nV*4)
 const I=new Int32Array(nT)
 let v=0,t=0
 for(let i=0;i<q.count;i++){
  const px=s.anchor.getX(i),py=s.anchor.getY(i),pz=s.anchor.getZ(i)
  const ux=s.along.getX(i),uy=s.along.getY(i),uz=s.along.getZ(i)
  const vx=s.across.getX(i),vy=s.across.getY(i),vz=s.across.getZ(i)
  const ax=s.axis.getX(i),ay=s.axis.getY(i),az=s.axis.getZ(i)
  const r0=unit(s.pigment,i,0),r1=unit(s.pigment,i,1),r2=unit(s.pigment,i,2)
  const tile=Math.floor(raw(s.pigment,i,3)+.5),tx=tile%4,ty=Math.floor(tile/4)
  const off=v
  for(let b=0;b<q.bc;b++,v++){
   const bx=q.s.position.array[b*3],by=q.s.position.array[b*3+1]
   const bu=q.s.uv.array[b*2],bv=q.s.uv.array[b*2+1]
   putPoint(P,v*3,e,px+ux*bx+vx*by,py+uy*bx+vy*by,pz+uz*bx+vz*by)
   putNormal(N,v*3,nm,ax,ay,az)
   UV[v*2]=(tx+bu)*.25;UV[v*2+1]=(ty+bv)*.25
   A[v*4]=r0;A[v*4+1]=r1;A[v*4+2]=r2;A[v*4+3]=0
   B[v*4]=B[v*4+1]=B[v*4+2]=B[v*4+3]=0
   C[v*4]=C[v*4+1]=C[v*4+2]=C[v*4+3]=0
   D[v*4]=D[v*4+1]=D[v*4+2]=0;D[v*4+3]=MODE.mark
  }
  t=pushedIndices(I,t,off,q.ii,q.nI)
 }
 return batch(P,N,UV,A,B,C,D,I,o.material.uniforms?.brush?.value)
}

function riven(o,id){
 const g=o.geometry,q=quadInfo(g),s=q.s,m=o.matrixWorld,e=m.elements,nm=new T.Matrix3().getNormalMatrix(m)
 const nV=q.nV,nT=q.nT
 const P=new Float32Array(nV*3),N=new Float32Array(nV*3),UV=new Float32Array(nV*2)
 const A=new Float32Array(nV*4),B=new Float32Array(nV*4),C=new Float32Array(nV*4),D=new Float32Array(nV*4)
 const I=new Int32Array(nT)
 let v=0,t=0
 for(let i=0;i<q.count;i++){
  const ox=s.origin.getX(i),oy=s.origin.getY(i),oz=s.origin.getZ(i)
  const ux=s.U.getX(i),uy=s.U.getY(i),uz=s.U.getZ(i)
  const vx=s.V.getX(i),vy=s.V.getY(i),vz=s.V.getZ(i)
  const flx=s.flow.getX(i),fly=s.flow.getY(i),flz=s.flow.getZ(i)
  const grx=s.growth.getX(i),gry=s.growth.getY(i),grz=s.growth.getZ(i)
  const sx=fly*grz-flz*gry,sy=flz*grx-flx*grz,sz=flx*gry-fly*grx
  const splx=s.splash.getX(i),sply=s.splash.getY(i)
  const tile=Math.floor(s.splash.getZ(i)+.5),edge=s.splash.getW(i)
  const tx=tile%4,ty=3-Math.floor(tile/4)
  const wx=s.wood.getX(i),wy=s.wood.getY(i),wz=s.wood.getZ(i)
  const gv=normalVec(nm,grx,gry,grz),fv=unitVec(linearVec(e,flx,fly,flz))
  const nx=s.normal.getX(i),ny=s.normal.getY(i),nz=s.normal.getZ(i)
  const off=v
  for(let b=0;b<q.bc;b++,v++){
   const bx=q.s.position.array[b*3],by=q.s.position.array[b*3+1]
   const bu=q.s.uv.array[b*2],bv=q.s.uv.array[b*2+1]
   const dx=ux*bx+vx*by,dy=uy*bx+vy*by,dz=uz*bx+vz*by
   const lx=ox+dx,ly=oy+dy,lz=oz+dz
   putPoint(P,v*3,e,lx,ly,lz)
   putNormal(N,v*3,nm,nx,ny,nz)
   UV[v*2]=(tx+bu)*.25;UV[v*2+1]=(ty+bv)*.25
   A[v*4]=wx;A[v*4+1]=wy;A[v*4+2]=wz;A[v*4+3]=0
   B[v*4]=splx+dx*sx+dy*sy+dz*sz;B[v*4+1]=sply+dx*flx+dy*fly+dz*flz
   B[v*4+2]=lx;B[v*4+3]=lz
   C[v*4]=gv[0];C[v*4+1]=gv[1];C[v*4+2]=gv[2];C[v*4+3]=edge
   D[v*4]=fv[0];D[v*4+1]=fv[1];D[v*4+2]=fv[2];D[v*4+3]=MODE.riven
  }
  t=pushedIndices(I,t,off,q.ii,q.nI)
 }
 return batch(P,N,UV,A,B,C,D,I,o.material.uniforms?.ink?.value||o.material.uniforms?.brush?.value)
}

function cloud(o,id){
 const m=o.matrixWorld,e=m.elements,nm=new T.Matrix3().getNormalMatrix(m)
 const mat=o.material,u=mat.uniforms,data=u.marks.value.image.data
 const rows=Math.round(data.length/(128*13)),batchSize=128
 const scale=Math.hypot(e[0],e[1],e[2])||1
 const row=u.row?.value??0,shadeStrength=u.shadeStrength?.value??1
 const size=u.size?.value??1,cover=u.cover?.value??1,thickness=u.thickness?.value??0
 const defs=mat.defines||{}
 const flags=(defs.BROAD_STROKES?1:0)|(defs.SUNBREAK?2:0)
 let count=0
 for(let r=0;r<rows;r++){
  const rb=r*batchSize*13
  for(let col=0;col<batchSize;col++)if(data[rb+col*12+8]>0)count++
 }
 const nV=count*4
 const P=new Float32Array(nV*3),N=new Float32Array(nV*3),UV=new Float32Array(nV*2)
 const A=new Float32Array(nV*4),B=new Float32Array(nV*4),C=new Float32Array(nV*4),D=new Float32Array(nV*4)
 const I=new Int32Array(count*6)
 let v=0,t=0
 for(let r=0;r<rows;r++){
  const rb=r*batchSize*13
  for(let col=0;col<batchSize;col++){
   const off=rb+col*12,len=data[off+8]
   if(!(len>0))continue
   const ax=data[off],ay=data[off+1],az=data[off+2]
   const nx=data[off+4],ny=data[off+5],nz=data[off+6]
   const p0=data[off+3],p1=data[off+7],scatter=data[rb+batchSize*12+col]
   const width=data[off+9],angle=data[off+10],tile=Math.floor(data[off+11]+1e-4)
   const tx=tile%4,ty=Math.floor(tile/4)
   const worldP=[e[0]*ax+e[4]*ay+e[8]*az+e[12],e[1]*ax+e[5]*ay+e[9]*az+e[13],e[2]*ax+e[6]*ay+e[10]*az+e[14]]
   const worldN=normalVec(nm,nx,ny,nz),base=v
   for(let c=0;c<4;c++,v++){
    const cx=CLOUD_CORNERS[c][0],cy=CLOUD_CORNERS[c][1]
    P.set(worldP,v*3);N.set(worldN,v*3)
    UV[v*2]=(tx+cx)*.25;UV[v*2+1]=(ty+cy)*.25
    A[v*4]=p0;A[v*4+1]=p1;A[v*4+2]=scatter;A[v*4+3]=row
    B[v*4]=len*scale;B[v*4+1]=width*scale;B[v*4+2]=angle;B[v*4+3]=shadeStrength
    C[v*4]=cx;C[v*4+1]=cy;C[v*4+2]=cover;C[v*4+3]=flags
    D[v*4]=size;D[v*4+1]=thickness;D[v*4+2]=0;D[v*4+3]=MODE.cloud
   }
   I[t++]=base;I[t++]=base+1;I[t++]=base+2
   I[t++]=base+2;I[t++]=base+1;I[t++]=base+3
  }
 }
 return batch(P,N,UV,A,B,C,D,I,u.brush?.value)
}

export function convert(o,id){
 const g=o.geometry,u=o.material?.uniforms
 if(!g?.isInstancedBufferGeometry)throw Error('details: expected instanced geometry '+id)
 if(u?.marks?.value?.image?.data)return [cloud(o,id)]
 const s=g.attributes
 if(s.origin&&s.U&&s.V){
  if(s.splash||s.wood)return [riven(o,id)]
  if(s.paint||s.tile)return [impasto(o,id)]
 }
 if(s.anchor&&s.a&&s.b&&s.axis&&s.tint)return [sprays(o,id)]
 if(s.anchor&&s.along&&s.across&&s.axis&&s.pigment)return [marks(o,id)]
 throw Error('details: unknown family '+id+' '+Object.keys(s))
}
