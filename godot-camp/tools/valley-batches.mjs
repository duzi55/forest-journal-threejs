// Keep full source indexing. Only expand the view-dependent brush instances
// into world-space patches. UV2 = material role and local pigment.
export function packValley(T,ground,wood,rock,banks,trees,grassTiles,hills,guests,meadow){
 const tiles=[],arrays=[],stone0=[],stone1=[],stone2=[]
 const timber0=[],timber1=[],timber2=[],water0=[],water1=[]
 let stoneVertices=0,timberVertices=0,waterVertices=0
 function emit(p,n,uv,ink,ids,cell){
  const data=[p,n,uv,ink].map(a=>a instanceof Float32Array?a:Float32Array.from(a))
  const count=p.length/3
  if(!count||p.length%3||n.length!==p.length||uv.length!==count*2||ink.length!==uv.length||
   !ids.length||ids.length%3||data.some(a=>!a.every(Number.isFinite)))throw Error('Invalid valley batch '+tiles.length)
  for(let i=0;i<ids.length;i++)if(!Number.isInteger(ids[i])||ids[i]<0||ids[i]>=count)throw Error('Invalid valley batch '+tiles.length)
  tiles.push(cell||{x:0,z:0,radius:0,range:200})
  arrays.push(...data,Int32Array.from(ids))
 }
 function meshes(list,role){
  if(!Number.isInteger(role)||role<0||role>8||role===5||role===6)throw Error('Invalid valley role '+role)
  if(!list?.length)throw Error('Empty valley layer '+role)
  const p=[],n=[],uv=[],ink=[],ids=[]
  const v=new T.Vector3()
  for(const mesh of list){
   const geometry=mesh?.geometry
   if(!geometry||!mesh.matrixWorld)throw Error('Invalid valley mesh '+role)
   const {attributes:a,index}=geometry
   if(!a?.position?.count||typeof a.position.getX!=='function')throw Error('Missing valley position '+role)
   const start=p.length/3,count=a.position.count
   if(!Number.isInteger(count)||count<=0)throw Error('Empty valley position '+role)
   const need=(name,size)=>{
    const at=a[name]
    if(!at||at.count!==count||at.itemSize<size||typeof at.getX!=='function')throw Error('Invalid valley attribute '+name+' for role '+role)
    return at
   }
   const normal=role===3?null:(a.brushNormal||a.normal)
   if(role!==3&&(!normal||normal.count!==count||normal.itemSize<3||typeof normal.getX!=='function'))throw Error('Missing valley normal for role '+role)
   const wet=role===1&&!!a.tint
   const bedding=role===1?need('bedding',4):null,tint=wet?need('tint',4):null
   const load=role===1&&!wet?need('load',4):null,retention=role===1&&!wet?need('retention',1):null
   if(role===1)need('normal',3)
   let flow=null,woodAttribute=null,section=null,fall=null,fieldScale=null
   switch(role){
    case 0: need('pigments',3); break
    case 1: break
    case 2: need('uv',2); woodAttribute=need('wood',3); flow=need('flow',3); break
    case 3: {
     need('uv',2); section=need('section',4); fall=need('fall',1)
     const scale=mesh?.material?.uniforms?.fieldScale?.value
     if(!scale||!Number.isFinite(scale.x)||!Number.isFinite(scale.y))throw Error('Missing valley water fieldScale')
     fieldScale=scale
     break
    }
    case 4: need('color',2); break
    case 7: need('ridge',4); break
    case 8: need('dye',3); break
    default: throw Error('Invalid valley role '+role)
   }
   if(index){
    if(!index.count||index.count%3||typeof index.getX!=='function')throw Error('Invalid valley index '+role)
    for(let i=0;i<index.count;i++)if(!Number.isInteger(index.getX(i))||index.getX(i)<0||index.getX(i)>=count)throw Error('Out-of-bounds valley index '+role)
   } else if(count%3)throw Error('Invalid valley triangle count '+role)
   const normalMatrix=new T.Matrix3().getNormalMatrix(mesh.matrixWorld)
   for(let i=0;i<count;i++){
    v.fromBufferAttribute(a.position,i).applyMatrix4(mesh.matrixWorld)
    p.push(v.x,v.y,v.z)
    if(role===3)v.set(0,1,0)
    else v.fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix)
    n.push(v.x,v.y,v.z)
    if(role===2){
     timber0.push(a.position.getX(i),a.position.getY(i),a.position.getZ(i),0)
     timber1.push(woodAttribute.getX(i),woodAttribute.getY(i),woodAttribute.getZ(i),0)
     v.fromBufferAttribute(flow,i).transformDirection(mesh.matrixWorld)
     timber2.push(v.x,v.y,v.z,0)
    }
    if(role===3){
     water0.push(section.getX(i),section.getY(i),section.getZ(i),section.getW(i))
     water1.push(fall.getX(i),fieldScale.x,fieldScale.y,0)
    }
    let tone=.5
    switch(role){
     case 0: uv.push(a.pigments.getY(i),a.pigments.getZ(i)); tone=a.pigments.getX(i); break
     case 1: {
      if(wet){
       uv.push(tint.getZ(i)*T.MathUtils.smoothstep(tint.getY(i),.02,.18),1)
       stone1.push(tint.getX(i),tint.getY(i),tint.getZ(i),tint.getW(i))
      }else{
       uv.push(retention.getX(i),0)
       stone1.push(load.getX(i),load.getY(i),load.getZ(i),load.getW(i))
      }
      stone0.push(bedding.getX(i),bedding.getY(i),bedding.getZ(i),bedding.getW(i))
      v.fromBufferAttribute(a.normal,i).applyNormalMatrix(normalMatrix)
      stone2.push(v.x,v.y,v.z,0)
      break
     }
     case 2: uv.push(a.uv.getX(i),a.uv.getY(i)); tone=T.MathUtils.clamp(a.wood.getX(i)/8,0,1); break // ink.y encodes wood height over soil
     case 3: uv.push(a.uv.getX(i),a.uv.getY(i)); break
     case 4: uv.push(0,0); tone=a.color.getY(i); break
     case 7: uv.push(a.ridge.getX(i),a.ridge.getZ(i)); tone=a.ridge.getY(i); break
     case 8: uv.push(a.dye.getX(i),a.dye.getY(i)); tone=a.dye.getZ(i); break
    }
    ink.push(role,role===0||role===7?tone:T.MathUtils.clamp(tone,0,1))
   }
   const at=i=>start+(index?index.getX(i):i)
   for(let i=0;i<(index?.count??count);i+=3)ids.push(at(i),at(i+2),at(i+1))
  }
  if(role===1){
   stoneVertices=p.length/3
   if(stone0.length!==stoneVertices*4||stone1.length!==stoneVertices*4||stone2.length!==stoneVertices*4)throw Error('Invalid valley rock channels')
  }
  if(role===2)timberVertices=p.length/3
  if(role===3)waterVertices=p.length/3
  emit(p,n,uv,ink,ids)
 }
 meshes([ground.mesh],0)
 const stream=[],stone=[rock],trunks=[],crowns=[]
 banks.water.traverse(o=>{
  if(!o.isMesh)return
  const a=o.geometry.attributes
  if(a.section&&a.fall)stream.push(o)
  else if(a.bedding&&a.tint)stone.push(o)
  else throw Error('Unknown river mesh '+o.name)
 })
 if(stream.length!==2||stone.length!==2)throw Error('Incomplete river')
 meshes(stone,1)
 const timber=[wood.hero,...wood.logs,...wood.snags].map(group=>{
  const solid=group.children.filter(o=>o.userData.solidOccluder&&o.geometry.attributes.wood)
  if(solid.length!==1)throw Error('Expected one solid trunk')
  return solid[0]
 })
 meshes(timber,2)
 meshes(stream,3)
 trees.stand.root.traverse(o=>{
  if(o.userData.treePart==='wood')trunks.push(o)
  if(o.userData.treePart==='crown')crowns.push(o)
 })
 meshes(trunks,4)
 meshes([hills],7)
 const mountain=hills?.geometry?.attributes
 const mountainCount=mountain?.position?.count
 const mountainNeed=(name,size)=>{
  const at=mountain?.[name]
  if(!at||at.count!==mountainCount||at.itemSize<size||typeof at.getX!=='function')throw Error('Invalid valley mountain attribute '+name)
  return at
 }
 if(!Number.isInteger(mountainCount)||mountainCount<=0)throw Error('Missing valley mountain position')
 const slopeAxis=mountainNeed('slopeAxis',3),geology=mountainNeed('geology',3),mountainRidge=mountainNeed('ridge',4)
 const custom0=new Float32Array(mountainCount*4),custom1=new Float32Array(mountainCount*4)
 for(let i=0;i<mountainCount;i++){
  const k=i*4
  custom0[k]=slopeAxis.getX(i);custom0[k+1]=slopeAxis.getY(i);custom0[k+2]=slopeAxis.getZ(i);custom0[k+3]=mountainRidge.getW(i)
  custom1[k]=geology.getX(i);custom1[k+1]=geology.getY(i);custom1[k+2]=geology.getZ(i);custom1[k+3]=0
 }
 if(!custom0.every(Number.isFinite)||!custom1.every(Number.isFinite))throw Error('Invalid valley mountain channels')
 const rock0=Float32Array.from(stone0),rock1=Float32Array.from(stone1),rock2=Float32Array.from(stone2)
 if(!stoneVertices||rock0.length!==stoneVertices*4||rock1.length!==stoneVertices*4||rock2.length!==stoneVertices*4||
  ![rock0,rock1,rock2].every(a=>a.every(Number.isFinite)))throw Error('Invalid valley rock channels')
 const timberCustom0=Float32Array.from(timber0),timberCustom1=Float32Array.from(timber1),timberCustom2=Float32Array.from(timber2)
 if(!timberVertices||timberCustom0.length!==timberVertices*4||timberCustom1.length!==timberVertices*4||
  timberCustom2.length!==timberVertices*4||
  ![timberCustom0,timberCustom1,timberCustom2].every(a=>a.every(Number.isFinite)))throw Error('Invalid valley timber channels')
 const streamCustom0=Float32Array.from(water0),streamCustom1=Float32Array.from(water1)
 if(!waterVertices||streamCustom0.length!==waterVertices*4||streamCustom1.length!==waterVertices*4||
  ![streamCustom0,streamCustom1].every(a=>a.every(Number.isFinite)))throw Error('Invalid valley stream channels')
 const mineralImage=rock?.material?.uniforms?.brush?.value?.image,mineral=mineralImage?.data
 if(!mineralImage||mineralImage.width!==512||mineralImage.height!==512||!(mineral instanceof Uint8Array)||
  mineral.byteLength!==512*512*4)throw Error('Invalid valley mineral paper')
 function waterTexture(key,label){
  let found=null
  for(const mesh of stream){
   const texture=mesh?.material?.uniforms?.[key]?.value
   const image=texture?.image,data=image?.data
   if(!image||!Number.isInteger(image.width)||image.width<=0||!Number.isInteger(image.height)||image.height<=0||
    !(data instanceof Uint8Array)||data.byteLength!==image.width*image.height*4)throw Error('Invalid valley water '+label+' texture')
   if(found){
    if(found.data!==data||found.width!==image.width||found.height!==image.height)throw Error('Conflicting valley water '+label+' texture')
   }else found={width:image.width,height:image.height,data}
  }
  if(!found)throw Error('Missing valley water '+label+' texture')
  return found
 }
 function packTexture(texture){
  const out=new Uint8Array(8+texture.data.byteLength)
  const header=new DataView(out.buffer)
  header.setUint32(0,texture.width,true)
  header.setUint32(4,texture.height,true)
  out.set(texture.data,8)
  return out
 }
 const tide=packTexture(waterTexture('brush','brush'))
 const contacts=packTexture(waterTexture('ink','contact'))
 const extras=[custom0,custom1,rock0,rock1,rock2,mineral,timberCustom0,timberCustom1,timberCustom2,streamCustom0,streamCustom1,tide,contacts]
 meshes(guests.children,8)

 function blades(role,cell){
  const p=[],n=[],uv=[],ink=[],ids=[],axis=new T.Vector3()
  function stand(x,y,z,h,wx,wz,sx,sz,lean,tile,tone,crest){
   axis.set(-sx,1,-sz).normalize()
   for(let layer=0;layer<2;layer++){
    const start=p.length/3,id=(tile+7*layer)%16
    const height=h*(1-.39*layer)*(.962+.246*crest)
    for(let row=0;row<2;row++){
     const t=row,scale=.522+.577*t-.074*t*t,bend=t*(.531+.469*t)
     for(const side of [-1,0,1]){
      const plan=layer===0?[side,.073-.236*side*side]:[.51*side-.11,.57*side-.16]
      const lx=(wx*plan[0]-wz*plan[1])*scale,lz=(wz*plan[0]+wx*plan[1])*scale
      const fan=.48*Math.sin(tile*2.18+2.87*side)-.29*layer
      const dx=height*bend*(lean+fan*.52),dz=height*bend*(.22*lean+side*.23)
      const lift=height*(t-.087*side*side+t*.081*Math.sin(tile*1.38))
      p.push(x+lx+dx,y+(lx+.81*dx)*sx+(lz+.81*dz)*sz+lift-height*.197,z+lz+dz)
      n.push(axis.x,axis.y,axis.z)
      uv.push(2*id+(side+1)*0.5+0.20*crest,(t===0?-1:1)*(2+h))
      ink.push(role,T.MathUtils.clamp(tone,0,1))
     }
    }
    for(let col=0;col<2;col++){
     const a=start+col
     ids.push(a,a+4,a+1,a,a+3,a+4)
    }
   }
  }
  return {stand,finish:()=>emit(p,n,uv,ink,ids,cell)}
 }
 if(!crowns.length||!grassTiles.length)throw Error("Missing vegetation")
 const leafP=[],leafN=[],leafUV=[],leafUV2=[],leafIDs=[]
 const leafCustom0=[],leafCustom1=[],leafCustom2=[],leafCustom3=[]
 const localAnchor=new T.Vector3(),anchorWorld=new T.Vector3(),tipLocal=new T.Vector3()
 const along=new T.Vector3(),width=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3(0,1,0),across=new T.Vector3(1,0,0)
 const normal=new T.Vector3(),basis=new T.Matrix3(),normalMatrix=new T.Matrix3()
 const radialWorld=new T.Vector3(),directionWorld=new T.Vector3()
 const corners=[[-0.5,0.5,0,1],[0.5,0.5,1,1],[-0.5,-0.5,0,0],[0.5,-0.5,1,0]]
 let crownVertices=0
 for(const mesh of crowns){
  const attrs=mesh?.geometry?.attributes
  if(!attrs||!attrs.anchor||!attrs.shape||!attrs.ink||!attrs.direction||!attrs.leafNormal||!attrs.radial)throw Error('Missing crown attributes')
  const {anchor,shape,ink,direction,leafNormal,radial}=attrs
  const count=anchor.count
  if(!count||anchor.itemSize<3||shape.count!==count||shape.itemSize<4||ink.count!==count||ink.itemSize<3||
   direction.count!==count||direction.itemSize<4||leafNormal.count!==count||leafNormal.itemSize<3||
   radial.count!==count||radial.itemSize<2)throw Error('Invalid crown attribute size')
  if(!mesh.matrixWorld)throw Error('Missing crown transform')
  const parent=mesh.parent?.name??''
  const group=parent.startsWith('tree.windswept-pine')?0:
   parent.startsWith('tree.black-pine-ink')?1:
   parent.startsWith('plant.hedgerow')?2:-1
  if(group<0)throw Error('Unknown crown brush '+parent)
  const scale=mesh.matrixWorld.getMaxScaleOnAxis()
  if(!Number.isFinite(scale)||scale<=0)throw Error('Invalid crown scale')
  const defines=mesh.material?.defines??{}
  const rooted=!!defines.ROOTED_SPRAYS
  const flags=(rooted?1:0)|(defines.LEAF_CLUSTER?2:0)
  basis.setFromMatrix4(mesh.matrixWorld)
  normalMatrix.getNormalMatrix(mesh.matrixWorld)
  crownVertices+=count
  for(let i=0;i<count;i++){
   const sx=shape.getX(i),sy=shape.getY(i),roll=shape.getZ(i),tile=shape.getW(i)
   if(!Number.isFinite(sx)||!Number.isFinite(sy)||!Number.isFinite(roll)||!Number.isInteger(tile)||tile<0||tile>15)throw Error('Invalid crown shape')
   const lny=leafNormal.getY(i)
   localAnchor.fromBufferAttribute(anchor,i)
   anchorWorld.copy(localAnchor).applyMatrix4(mesh.matrixWorld)
   normal.fromBufferAttribute(leafNormal,i).applyNormalMatrix(normalMatrix)
   radialWorld.set(radial.getX(i),0,radial.getY(i)).applyMatrix3(basis)
   directionWorld.fromBufferAttribute(direction,i).applyMatrix3(basis)
   const directionW=direction.getW(i)
   if(rooted){
    along.fromBufferAttribute(direction,i).normalize()
    width.crossVectors(up,along)
    if(width.lengthSq()<.001)width.crossVectors(across,along)
    width.normalize()
    const bank=lny*2.45
    side.crossVectors(along,width)
    width.multiplyScalar(Math.cos(bank)).addScaledVector(side,Math.sin(bank))
   }
   const cosRoll=Math.cos(roll),sinRoll=Math.sin(roll)
   const base=leafP.length/3
   for(const [px,py,u,v] of corners){
    if(rooted){
     const localX=px*sx*1.24,localY=py*sy*1.62
     tipLocal.copy(localAnchor)
      .addScaledVector(along,cosRoll*localX-sinRoll*localY)
      .addScaledVector(width,sinRoll*localX+cosRoll*localY)
      .applyMatrix4(mesh.matrixWorld)
     leafP.push(tipLocal.x,tipLocal.y,tipLocal.z)
    }else leafP.push(anchorWorld.x,anchorWorld.y,anchorWorld.z)
    leafN.push(normal.x,normal.y,normal.z)
    leafUV.push(u,v)
    leafUV2.push(5,group*16+tile)
    leafCustom0.push(ink.getX(i),ink.getY(i),ink.getZ(i),flags)
    leafCustom1.push(radialWorld.x,radialWorld.z,roll,0)
    leafCustom2.push(directionWorld.x,directionWorld.y,directionWorld.z,directionW)
    leafCustom3.push(sx*scale,sy*scale,lny,0)
   }
   leafIDs.push(base,base+1,base+2,base+2,base+1,base+3)
  }
 }
 if(!crownVertices)throw Error('Empty crown groups')
 const leafVertices=leafP.length/3
 const leaf0=Float32Array.from(leafCustom0),leaf1=Float32Array.from(leafCustom1),
  leaf2=Float32Array.from(leafCustom2),leaf3=Float32Array.from(leafCustom3)
 if(!leafVertices||leaf0.length!==leafVertices*4||leaf1.length!==leafVertices*4||
  leaf2.length!==leafVertices*4||leaf3.length!==leafVertices*4||
  ![leaf0,leaf1,leaf2,leaf3].every(a=>a.every(Number.isFinite)))throw Error('Invalid valley leaf channels')
 emit(leafP,leafN,leafUV,leafUV2,leafIDs)
 extras.push(leaf0,leaf1,leaf2,leaf3)
 const cells=new Map()
 let grassGroups=0
 for(const group of grassTiles){
  const data=group?.data
  if(!data||!data.length||data.length%12||typeof data.subarray!=='function')throw Error('Unknown grass format')
  grassGroups++
  for(let i=0;i<data.length;i+=12){
   const [x,y,z,h,wx,wz,sx,sz,lean,tile,tone,crest]=data.subarray(i,i+12)
   if(![x,y,z,h,wx,wz,sx,sz,lean,tile,tone,crest].every(Number.isFinite)||!Number.isInteger(tile)||tile<0||tile>15||!(h>0)||crest<0||crest>1)throw Error('Invalid grass card')
   if(x< -43||x>48||z< -97||z>34)continue
   const cx=Math.floor(x/12)*12+6,cz=Math.floor(z/12)*12+6,key=cx+256*cz
   if(!cells.has(key))cells.set(key,blades(6,{x:cx,z:cz,radius:10,range:64}))
   cells.get(key).stand(x,y,z,h,wx,wz,sx,sz,lean,tile,tone,crest)
  }
 }
 if(!grassGroups||!cells.size)throw Error('Empty grass groups')
 for(const cell of cells.values())cell.finish()
 if(!meadow?.geometry)throw Error('Missing valley meadow')
 const attributes=meadow.geometry.attributes
 if(!attributes)throw Error('Missing meadow attributes')
 const meadowCount=attributes.position?.count
 if(!meadowCount||attributes.position.itemSize<3||typeof attributes.position.getX!=='function')throw Error('Missing meadow position')
 const meadowNeed=(name,size)=>{
  const at=attributes[name]
  if(!at||at.count!==meadowCount||at.itemSize<size||typeof at.getX!=='function')throw Error('Invalid meadow attribute '+name)
  return at
 }
 const position=attributes.position,load=meadowNeed('load',4),slope=meadowNeed('slope',2),upland=meadowNeed('upland',1),index=meadow.geometry.index
 if(index){
  if(!index.count||index.count%3||typeof index.getX!=='function')throw Error('Invalid meadow index')
  for(let i=0;i<index.count;i++)if(!Number.isInteger(index.getX(i))||index.getX(i)<0||index.getX(i)>=meadowCount)throw Error('Out-of-bounds meadow index')
 }else if(meadowCount%3)throw Error('Invalid meadow triangle count')
 {
  const p=[],n=[],uv=[],ink=[],ids=[],normal=new T.Vector3()
  for(let i=0;i<meadowCount;i++){
   const h=load.getZ(i)
   p.push(position.getX(i),position.getY(i),position.getZ(i))
   normal.set(slope.getX(i),1,slope.getY(i)).normalize()
   n.push(normal.x,normal.y,normal.z)
   const lx=load.getX(i)*4,ly=load.getY(i)*4
   const col=Math.floor(lx),row=Math.floor(ly),u=lx-col
   const tile=row*4+col,base=upland.getX(i)>=.5?32:16
   uv.push(2*(base+tile)+u,h)
   ink.push(6,load.getW(i))
  }
  const at=i=>index?index.getX(i):i
  for(let i=0;i<(index?.count??meadowCount);i+=3)ids.push(at(i),at(i+2),at(i+1))
  emit(p,n,uv,ink,ids)
 }
 return {tiles,arrays,extras}
}
