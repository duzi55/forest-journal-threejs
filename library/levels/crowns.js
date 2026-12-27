import * as THREE from 'three'
import {barks} from '../../presets/风格化的树/trees.js'
import {paletteSource} from '../../src/lighting/light.js'
import {crownColours} from '../../src/materials/tree-colours.js'

// Known palettes are shared by name. Keep a small strip of the author's
// original ramp when a new species introduces its own pigments.
function pigment(library,row){
 const ramp=paletteSource(row)
 if(!ramp)throw Error('树木使用了未登记的色板 '+row)
 return Object.keys(library).find(k=>library[k]===ramp)||
  Array.from({length:32},(_,i)=>ramp(i/31).getHexString()).join(' ')
}

// A new atlas painted directly by a builder need not have a registered
// name. Capture its neutral stamp silhouettes for the cluster brush.
function stampMask(image){
 const side=256,c=document.createElement('canvas')
 c.width=c.height=side
 const ctx=c.getContext('2d')
 ctx.imageSmoothingQuality='high'
 ctx.drawImage(image,0,0,side,side)
 const {data}=ctx.getImageData(0,0,side,side)
 let mask=''
 for(let i=3;i<data.length;i+=4)mask+=String.fromCharCode(data[i])
 return btoa(mask)
}

// Rank the original marks by the area they expose around the crown.
// Nothing about the light, preview camera or season enters this pass.
function exposed(leaves,size,fixed){
 // For an oriented fan, measure the two actual brush axes used by
 // ROOTED_SPRAYS. A camera-facing ellipse overvalues side-on clusters
 // and misses the small dabs visible through gaps between boughs.
 if(fixed){
  const up=new THREE.Vector3(0,1,0),side=new THREE.Vector3(1,0,0)
  for(const p of leaves){
   const along=new THREE.Vector3(p[12],p[13],p[14]).normalize()
   const across=new THREE.Vector3().crossVectors(up,along)
   if(across.lengthSq()<.001)across.crossVectors(side,along)
   across.normalize().applyAxisAngle(along,p[4]*2.45)
   const x=Math.cos(p[16]),y=Math.sin(p[16])
   p.u=along.clone().multiplyScalar(x).addScaledVector(across,y).multiplyScalar(1.24*p[9])
   p.v=across.multiplyScalar(x).addScaledVector(along,-y).multiplyScalar(1.62*p[10])
  }
 }
 const side=128,scale=side/Math.hypot(...size)
 const z=new Float32Array(side*side),owner=new Int32Array(z.length)
 const area=new Float32Array(leaves.length)
 for(const [count,tilt] of [[10,0],[6,.75],[1,Math.PI/2],[5,-.55]]){
  const c=Math.cos(tilt),s=Math.sin(tilt)
  for(let j=0;j<count;j++){
   const a=2*Math.PI*j/count,sn=Math.sin(a),cs=Math.cos(a)
   z.fill(-Infinity)
   owner.fill(-1)
   for(const [i,p] of leaves.entries()){
    const y=p[1]-size[1]/2,f=p[0]*sn+p[2]*cs
    const u=(p[0]*cs-p[2]*sn)*scale+side/2,v=(y*c-f*s)*scale+side/2,d=y*s+f*c
    let w=p[9]*scale*.38,h=p[10]*scale*.38
    if(fixed){
     const a=p.u,b=p.v
     w=.38*scale*Math.hypot(a.x*cs-a.z*sn,b.x*cs-b.z*sn)
     h=.38*scale*Math.hypot(a.y*c-(a.x*sn+a.z*cs)*s,b.y*c-(b.x*sn+b.z*cs)*s)
    }else if(p[15]){
     const dx=p[12]*cs-p[14]*sn,dy=p[13]*c-(p[12]*sn+p[14]*cs)*s
     const angle=p[16]+Math.atan2(dy,dx)
     const a=Math.cos(angle),b=Math.sin(angle)
     w*=.65+.35*Math.hypot(dx,dy)
     const width=Math.hypot(w*a,h*b)
     h=Math.hypot(w*b,h*a);w=width
    }
    w=Math.max(.6,w);h=Math.max(.6,h)
    for(let iy=Math.max(Math.ceil(v-h),0);iy<=v+h&&iy<side;iy++){
     const radius=w*Math.sqrt(Math.max(0,1-((iy-v)/h)**2))
     for(let ix=Math.max(Math.ceil(u-radius),0);ix<=u+radius&&ix<side;ix++){
      const k=iy*side+ix
      if(d>z[k]){z[k]=d;owner[k]=i}
     }
    }
   }
   for(const i of owner)if(i>=0)area[i]++
  }
 }
 return leaves.filter((p,i)=>{
  p.area=area[i]
  p.order=i
  return p.area>0
 })
}

// A nested spatial split keeps sparse leaders and the edge of individual
// boughs. Equal-population bins gave a long spire the same budget as a
// handful of leaves at its base. Split the widest occupied cells instead.
function reduce(leaves,size,budgets,rooted,needle,fixed){
 const painted=!rooted,needles=painted&&needle
 function cell(points){
  const sums=new Array(11).fill(0),sum2=[0,0,0],rows=[]
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  for(const p of points){
   for(let j=0;j<11;j++)sums[j]+=p[j]
   for(let j=0;j<3;j++){
    sum2[j]+=p[j]*p[j]
    lo[j]=Math.min(lo[j],p[j]);hi[j]=Math.max(hi[j],p[j])
   }
   rows[p[11]]=(rows[p[11]]||0)+1
  }
  const mean=sums.map(v=>v/points.length)
  const sigma=sum2.map((v,j)=>Math.sqrt(Math.max(0,v/points.length-mean[j]**2)))
  const axis=sigma.indexOf(Math.max(...sigma))
  // Thin leaders occupy few pixels but determine the skyline. Their
  // vertical spacing matters more than the number of surrounding dabs.
  const leader=mean[1]>.79*size[1]&&(rooted||Math.abs(points[0][13])>.61)
  const score=sigma[axis]*Math.pow(points.length,.18)*(leader?(rooted?2.27:1.72):1)
  const pigment=rows.indexOf(Math.max(...Array.from(rows,v=>v||0)))
  return {points,lo,hi,mean,axis,score,pigment}
 }
 const visible=(painted||fixed)?exposed(leaves,size,fixed).sort((a,b)=>b.area-a.area):[]
 let cells=[cell(leaves)]
 return budgets.map((budget,tier)=>{
  // A few interior marks close the gaps exposed on a turn. The surface
  // is a nested subset of original dabs, including their colour and roll.
  // Orchard fans retain their bank and original atlas. Keep one sparse
  // interior set across tiers and spend the additional budget on the
  // next most exposed marks from the full tree, in original draw order.
  const coreCount=Math.min(Math.ceil(budgets[0]*.63),budgets[1])
  const quota=fixed?budget-coreCount:tier?Math.ceil(budget*1.1):
   Math.min(Math.ceil(budget*(needles?3.55:2)),Math.floor(budgets[1]*.75))
  const marks=visible.slice(0,quota).sort((a,b)=>a.order-b.order)
  if(fixed&&!tier){
   const kept=new Set(marks)
   const rest=leaves.filter(p=>!kept.has(p))
   cells=rest.length?[cell(rest)]:[]
  }else if(painted&&tier){
   const core=leaves.filter(p=>!p.area)
   cells=core.length?[cell(core)]:[]
  }else if(needles){
   // The thin lower boughs are almost all surface. Include the unselected
   // outer dabs in the underpainting so holes don't open along a whorl.
   const kept=new Set(marks)
   const rest=leaves.filter(p=>!kept.has(p))
   cells=rest.length?[cell(rest)]:[]
  }
  // Small crowns have little hidden foliage. Cap the inner clusters at
  // one sixth of the middle budget before sacrificing any outer marks.
  const count=fixed?coreCount:painted?
   Math.ceil(Math.min(budgets[0]*(needles?1:.74),budgets[1]/6)):budget
  while(cells.length&&cells.length<count){
   let index=0
   for(let i=1;i<cells.length;i++)if(cells[i].score>cells[index].score)index=i
   const {points,axis,mean,score}=cells[index]
   if(score<1e-5)break
   const a=[],b=[]
   for(const p of points)(p[axis]<mean[axis]?a:b).push(p)
   cells[index]=cell(a);cells.push(cell(b))
  }
  const bytes=[]
  const pack=(x,y,z,width,height,source,pigment,sample)=>{
   const [,,,nx,ny,nz,tone,dx,dz]=source
   const axis=Math.max(.42,Math.hypot(nx,ny,nz))
   const [u,v,t,needle,roll,tile]=sample.slice(12)
   // Opposite banks cancel in an average, turning a rooted fan edge-on.
   const bank=rooted?sample[4]:ny/axis
   const values=[x/size[0]+.5,y/size[1],z/size[2]+.5,
    width/size[0],height/size[1],nx/axis*.5+.5,bank*.5+.5,nz/axis*.5+.5,
    tone+.25,dx*.25+.5,dz*.25+.5,u*.5+.5,v*.5+.5,t*.5+.5,roll*.25+.5]
   for(const v of values)bytes.push(Math.max(0,Math.min(255,Math.round(255*v))))
   bytes.push((pigment<<5)|(needle<<4)|tile)
  }
  for(const {lo,hi,mean,pigment,points} of cells){
   const [x,y,z]=lo.map((v,j)=>.56*mean[j]+.22*(v+hi[j]))
   const sx=mean[9],sy=mean[10]
   const [w,h,d]=lo.map((v,j)=>hi[j]-v)
   // Account for the ragged, partially transparent border of the atlas.
   // Borrow a real brush orientation, tile and roll from this cluster.
   let nearest=Infinity,sample
   for(const p of points){
    const distance=(p[0]-x)**2+(p[1]-y)**2+(p[2]-z)**2
    if(distance<nearest){nearest=distance;sample=p}
   }
   // Needle brushes rotate into their projected branch direction in
   // renderMarks. Measure the footprint in that basis, not in world XY.
   const vertical=sample[15]*Math.min(1,sample[13]*sample[13])
   const across=.92*Math.max(w,d)+.18*Math.min(w,d)
   const growth=needles?(tier?1.04:.88):(tier?.68:.89)
   const width=painted&&!needles?(across+sx)*growth:
    (across*(1-vertical)+(h*1.39+.05)*vertical+sx)*(needles?growth:1)
   const height=painted&&!needles?(h*1.17+sy)*growth:
    ((h*1.06+sy*.11)*(1-vertical)+across*vertical+sy)*(needles?.95:1)
   const fill=fixed?(tier?.732:.89):1
   pack(x,y,z,width*fill,height*fill,mean,pigment,sample)
  }
  // Preserve painter order for coincident and partially covered stamps.
  for(const p of marks){
   const spread=fixed?(tier?1.035:1.068):tier?1+.23/(1+.14*p.area):needles?1.13:1.09
   pack(p[0],p[1],p[2],p[9]*spread,p[10]*spread,p,p[11],p)
  }
  return btoa(String.fromCharCode(...bytes))
 })
}

// A tube is a series of closed rings of adjacent quads. Recover their
// centrelines from the original wood geometry, ignoring lenticels, fruit
// and tiny twigs. This also handles the bent pines and the fluted redwood.
function skeleton(mesh,h,keepStem){
 const {position,color}=mesh.geometry.attributes,segments=[],rings=new Map()
 const equal=(i,j)=>position.getX(i)===position.getX(j)&&position.getY(i)===position.getY(j)&&position.getZ(i)===position.getZ(j)
 const point=i=>{
  const p=new THREE.Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
  p.tone=color.getY(i)
  return p
 }
 const mean=points=>{
  const p=new THREE.Vector3()
  for(const q of points)p.add(q)
  p.divideScalar(points.length)
  const center=[...p,p.distanceTo(points[0])].map(v=>+v.toFixed(4))
  if(keepStem)rings.set(center,points)
  return center
 }
 // An open crown can have a slender, visibly load-bearing arm. Keep the
 // authored scaffold before ranking expendable branches by their width.
 const essential=new Set()
 let remaining=mesh.userData.silhouetteSegments||0
 let first=-1,last=-1,a=[],b=[]
 for(let i=0;i+5<position.count;i+=3){
  if(!equal(i+1,i+3)||!equal(i+2,i+5))continue
  if(last<0||!equal(i,last)){
   a=[];b=[];first=i
  }
  a.push(point(i));b.push(point(i+2))
  last=i+1
  if(equal(last,first)&&a.length>=3){
   const u=mean(a),v=mean(b)
   if(remaining>0){essential.add(u);remaining--}
   if(essential.has(u)||u[3]>h*.002&&v[1]>u[1]-.18*h)segments.push([u,v])
   last=-1
  }
  i+=3
 }
 const paths=[]
 for(const [a,b] of segments){
  const last=paths.at(-1)?.at(-1)
  if(last&&last.every((v,i)=>v===a[i]))paths.at(-1).push(b)
  else paths.push([a,b])
 }
 // Preserve connected branches; a thin branch tip without the segment
 // that reaches the bole would look like a dark speck in the sky.
 paths.sort((a,b)=>Number(essential.has(b[0]))-Number(essential.has(a[0]))||b[0][3]-a[0][3])
 return paths.filter((p,i)=>!i||essential.has(p[0])||p[0][3]>h*.0035&&(p[0][1]>h*.08||keepStem&&p[0][3]>h*.009))
  .slice(0,32).map((path,i)=>{
   const n=essential.has(path[0])?path.length-1:Math.min(path.length-1,i?4:12)
   const line=Array.from({length:n+1},(_,j)=>path[Math.round(j*(path.length-1)/n)])
   // Preserve the actual trunk and load-bearing forks, including their
   // irregular taper. Four bytes per vertex, in local ring coordinates.
   if(!keepStem||i&&path[0][3]<h*.012||!line.every(p=>p[3]&&rings.get(p).length===rings.get(line[0]).length))return line
   return line.map(p=>{
    const bytes=[]
    const ring=rings.get(p),count=Math.min(12,ring.length)
    for(let j=0;j<count;j++){
     const q=ring[Math.floor(j*ring.length/count)]
     for(let k=0;k<3;k++)bytes.push(THREE.MathUtils.clamp(Math.round(128+96*(q.getComponent(k)-p[k])/p[3]),0,255))
     bytes.push(THREE.MathUtils.clamp(Math.round(255*q.tone),0,255))
    }
    return [...p,btoa(String.fromCharCode(...bytes))]
   })
  })
}

export function crownLevels(asset){
 const ramps={}
 asset.root.updateMatrixWorld(true)
 const size=asset.bounds.getSize(new THREE.Vector3()).toArray()
 const leaves=[],colours=[],fruit=[]
 let trunk,brushSeed,brushType,mask,bark,layered,rooted
 asset.root.traverse(o=>{
  if(o.userData.treePart==='wood'){
   trunk=o
   const row=o.geometry.attributes.color.getX(0)
   bark=pigment(barks,row)
   for(const [x,y,z,r] of o.userData.fruit||[]){
    const p=new THREE.Vector3(x,y,z).applyMatrix4(o.matrixWorld)
    fruit.push([...p,r*o.matrixWorld.getMaxScaleOnAxis()].map(v=>+v.toFixed(4)))
   }
  }
  if(o.userData.treePart!=='crown')return
  const brush=o.material.uniforms.brush.value
  brushSeed=brush.userData.brushSeed
  brushType=brush.userData.brushType
  if(!brushType)mask=stampMask(brush.image)
  layered=!!o.userData.layered
  rooted=!!o.material.defines?.ROOTED_SPRAYS
  const {anchor,leafNormal,ink,radial,shape,direction}=o.geometry.attributes
  const normalMatrix=new THREE.Matrix3().getNormalMatrix(o.matrixWorld)
  const rise=rooted?1:asset.root.scale.y/asset.root.scale.x
  const n=new THREE.Vector3()
  for(let i=0;i<anchor.count;i++){
   const row=ink.getX(i)
   const key=ramps[row]??=pigment(crownColours,row)
   if(!colours.includes(key))colours.push(key)
   if(colours.length>8)throw Error('同一树冠最多支持八种色板 '+asset.recipe.id)
   const p=new THREE.Vector3().fromBufferAttribute(anchor,i).applyMatrix4(o.matrixWorld)
   n.fromBufferAttribute(leafNormal,i).applyNormalMatrix(normalMatrix)
   leaves.push([...p,...n,ink.getY(i)+ink.getZ(i),radial.getX(i),radial.getY(i),
    shape.getX(i)*asset.root.scale.x,shape.getY(i)*asset.root.scale.y,colours.indexOf(key),
    direction.getX(i),direction.getY(i)*rise,direction.getZ(i),direction.getW(i),shape.getZ(i),shape.getW(i)])
  }
 })
 // Tall, open conifers have many isolated lateral tips. Give these a
 // larger share of the available dabs than a solid, broad crown.
 const needle=leaves.some(p=>p[15]===1)
 const painted=!rooted
 // Fixed crown sprays can also belong to trees with hand-shaped trunks.
 const fixed=rooted&&!!trunk?.userData.preserveStructure
 const keepStem=painted||fixed
 const wood=trunk&&skeleton(trunk,size[1],keepStem)
 if(!wood?.length||!leaves.length)throw Error('树木缺少枝干或叶簇 '+asset.recipe.id)
 const slender=Math.min(1,Math.max(0,size[1]/Math.max(size[0],size[2])-1.6))
 const rate=needle?4.1+1.4*slender:3.25
 const limit=rooted?780:needle?470:330
 const n=Math.min(limit,Math.max(104,Math.floor(Math.sqrt(leaves.length)*rate*(rooted?1.68:1))))
 const finer=Math.min(n*(needle?6:7),Math.floor(leaves.length*(rooted?.57:.45)))
 const [coarse,detail]=reduce(leaves,size,[n,finer],rooted,needle,fixed)
 const base={colours,brushSeed,brushType,mask,bark,fruit,needle,layered,rooted}
 if(fixed)base.surfaceSprays=true
 return {
  far:{...base,wood:wood.slice(0,keepStem?18:8),leaves:coarse},
  middle:{...base,wood,leaves:detail}
 }
}
