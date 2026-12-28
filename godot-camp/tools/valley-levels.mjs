import {MeshoptSimplifier as reducer} from 'meshoptimizer'

// Godot selects the index buffer per ArrayMesh, so split the continuous
// surface first. Duplicate boundary vertices verbatim and lock them during
// reduction. Adjacent patches can then change detail independently.
function splitGround([position,normal,uv,ink,indices]){
 const groups=new Map()
 for(let i=0;i<indices.length;i+=3){
  const k=3*indices[i]
  const x=Math.floor(position[k]/32),z=Math.floor(position[k+2]/32)
  const id=x+z*256
  if(!groups.has(id))groups.set(id,{x:x*32+16,z:z*32+16,ids:[]})
  groups.get(id).ids.push(indices[i],indices[i+1],indices[i+2])
 }
 const result=[]
 for(const {x,z,ids} of groups.values()){
  const local=Uint32Array.from(ids)
  const [remap,n]=reducer.compactMesh(local)
  function copy(data,size){
   const dst=new Float32Array(n*size)
   for(let i=0;i<remap.length;i++)if(remap[i]<n){
    for(let j=0;j<size;j++)dst[remap[i]*size+j]=data[i*size+j]
   }
   return dst
  }
  const attrs=[copy(position,3),copy(normal,3),copy(uv,2),copy(ink,2),local]
  const lods=[]
  if(local.length>9000){
   const locks=new Uint8Array(n)
   const normals=attrs[1]
   const sharp=(u,v)=>{
    const p=3*u,q=3*v
    return normals[p]*normals[q]+normals[p+1]*normals[q+1]+normals[p+2]*normals[q+2]<.927
   }
   for(let i=0;i<local.length;i+=3){
    const a=local[i],b=local[i+1],c=local[i+2]
    const m0=attrs[2][2*a],m1=attrs[2][2*b],m2=attrs[2][2*c]
    // Negative exposed loam is pigments.z (UV.y), not turf.
    const lock=(Math.min(m0,m1,m2)<.44&&Math.max(m0,m1,m2)>-.30)||
     attrs[2][2*a+1]<0||attrs[2][2*b+1]<0||attrs[2][2*c+1]<0
    if(lock)locks[a]=locks[b]=locks[c]=1
    // Keep abrupt shoulders and ledge breaks; smooth slopes stay free.
    if(sharp(a,b))locks[a]=locks[b]=1
    if(sharp(b,c))locks[b]=locks[c]=1
    if(sharp(c,a))locks[c]=locks[a]=1
   }
   for(const error of [.035,.09]){
    const [coarse]=reducer.simplifyWithAttributes(local,attrs[0],3,attrs[1],3,[.12,.12,.12],locks,Math.floor(local.length/15)*3,error,['LockBorder','ErrorAbsolute'])
    if(coarse.length<.85*(lods.at(-1)?.indices.length??local.length)){
     const used=new Uint8Array(n)
     for(const i of coarse)used[i]=1
     for(let v=0;v<n;v++)if(locks[v]&&!used[v])throw Error('Protected valley vertex dropped from LOD')
     lods.push({error,indices:coarse})
    }
   }
  }
  result.push({tile:{x,z,radius:25,range:200},attrs,lods})
 }
 return result
}

export async function levels({tiles,arrays},route){
 await reducer.ready
 const entries=[]
 for(const [i,tile] of tiles.entries()){
  const attrs=arrays.slice(i*5,i*5+5)
  if(!attrs[3]?.length)throw Error('Missing valley UV2')
  // Material role is UV2.x at source vertex 0, before any ground split or LOD.
  const role=attrs[3][0]
  if(!Number.isInteger(role)||role<0||role>8)throw Error('Invalid valley role')
  if(role===0)entries.push(...splitGround(attrs).map(entry=>({...entry,role})))
  else if(tile.range>=200||route.some(([x,,z])=>Math.hypot(x-tile.x,z-tile.z)<=tile.radius+tile.range))
   entries.push({tile,attrs,lods:[],role})
 }
 const manifest=[],buffers=[]
 for(const {tile,attrs,lods,role} of entries){
  manifest.push({...tile,role,name:'valley_'+manifest.length,lods:lods.map(l=>l.error)})
  buffers.push(...attrs,...lods.map(l=>l.indices))
 }
 return {tiles:manifest,arrays:buffers}
}
