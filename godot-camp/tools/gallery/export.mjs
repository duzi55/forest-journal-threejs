// Export Three.js catalogue geometry into the temporary gallery batch format.
// Every asset gets a fresh browser realm so its palette rows stay reproducible
// across full and incremental runs.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {options} from '../../../scripts/options.mjs'
import {
 existsSync, mkdirSync, openSync, writeSync, closeSync, readSync,
 renameSync, rmSync, truncateSync, unlinkSync, readFileSync, writeFileSync
} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const project=join(root,'godot-camp')
const staging=join(project,'.godot','gallery')
const catalogPath=join(project,'art','catalog.json')
const CHUNK=1<<20

const browserSource=`
import {createAsset} from './library/create.js'
import {light} from './src/lighting/light.js'
import * as solid from './godot-camp/tools/gallery/solid.mjs'
import * as sprays from './godot-camp/tools/gallery/sprays.mjs'
import * as instances from './godot-camp/tools/gallery/instances.mjs'

function fail(message){throw new Error(message)}

function floats(value,name,count,size,required){
 if(value===undefined||value===null){
  if(required)fail('missing '+name)
  return null
 }
 const out=value instanceof Float32Array?value:Float32Array.from(value)
 if(!out.length)fail('empty '+name)
 if(count!==null&&out.length!==count*size)fail(name+' has '+out.length+' values, expected '+count*size)
 return out
}

function indicesOf(value,count){
 if(value===undefined||value===null)fail('missing indices')
 const out=value instanceof Int32Array?value:Int32Array.from(value)
 if(!out.length||out.length%3)fail('indices length must be a positive multiple of 3')
 for(let i=0;i<out.length;i++){
  const v=out[i]
  if(v<0||v>=count)fail('index '+v+' outside '+count+' vertices')
 }
 return out
}

function brushPixels(texture){
 const src=texture&&texture.image
 if(!src)fail('brush texture has no image')
 const w=src.width||src.videoWidth||src.naturalWidth
 const h=src.height||src.videoHeight||src.naturalHeight
 if(!(w>0&&h>0))fail('brush texture has no dimensions')
 let rgba
 if(src.data){
  const pixels=w*h
  const channels=src.data.length/pixels
  if(!Number.isInteger(channels)||channels<1||channels>4)fail('unsupported brush texture data')
  if(channels===4)rgba=src.data
  else{
   rgba=new Uint8Array(pixels*4)
   for(let i=0;i<pixels;i++){
    const s=i*channels,d=i*4
    rgba[d]=src.data[s]
    rgba[d+1]=channels>1?src.data[s+1]:0
    rgba[d+2]=channels>2?src.data[s+2]:0
    rgba[d+3]=255
   }
  }
 }else{
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  if(!ctx)fail('cannot read brush texture')
  ctx.drawImage(src,0,0,w,h)
  rgba=ctx.getImageData(0,0,w,h).data
 }
 // CanvasTexture has flipY=true in Three.js. Store the bytes already flipped
 // so Godot can upload the raw RGBA8 rows directly.
 const out=new Uint8Array(w*h*4)
 if(texture.flipY){
  for(let y=0;y<h;y++){
   const from=(h-1-y)*w*4
   out.set(rgba.subarray(from,from+w*4),y*w*4)
  }
 }else out.set(rgba)
 return {width:w,height:h,data:out}
}

window.buildGalleryAsset=async function(id){
 const asset=await createAsset(id,{},{preview:true})
 const root=asset&&asset.root
 if(!root||!root.isObject3D)fail('asset '+id+' has no 3D root')
 root.updateMatrixWorld(true)
 const meshes=[]
 root.traverseVisible(o=>{
  if(o.isMesh&&o.geometry&&o.geometry.attributes&&o.geometry.attributes.position)meshes.push(o)
 })
 const batches=[],textures=[],textureMap=new Map()
 for(const o of meshes){
  const g=o.geometry
  const converter=g.isInstancedBufferGeometry?(g.attributes.shape?sprays:instances):solid
  if(typeof converter.convert!=='function')fail('missing converter for '+id)
  const result=converter.convert(o,id)
  if(!Array.isArray(result))fail('converter for '+id+' did not return an array')
  for(const b of result){
   if(!b||typeof b!=='object')fail('invalid batch for '+id)
   if(typeof b.kind!=='string'||!/^[A-Za-z0-9_-]+$/.test(b.kind))fail('invalid shader kind '+b.kind+' for '+id)
   const position=floats(b.position,'position',null,3,true)
   if(position.length%3)fail('position length is not divisible by 3 for '+id)
   const count=position.length/3
   const normal=floats(b.normal,'normal',count,3,false)
   const uv=floats(b.uv,'uv',count,2,false)
   const a=floats(b.a,'a',count,4,false)
   const bb=floats(b.b,'b',count,4,false)
   const c=floats(b.c,'c',count,4,false)
   const d=floats(b.d,'d',count,4,false)
   const indices=indicesOf(b.indices,count)
   let brush=-1
   if(b.brush!==undefined&&b.brush!==null){
    if(!b.brush.isTexture)fail('brush is not a THREE.Texture for '+id)
    if(!textureMap.has(b.brush)){
     textureMap.set(b.brush,textures.length)
     textures.push(brushPixels(b.brush))
    }
    brush=textureMap.get(b.brush)
   }
   batches.push({kind:b.kind,position,normal,uv,a,b:bb,c,d,indices,brush})
  }
 }
 if(!batches.length)fail('asset '+id+' has no visible mesh batches')

 // Read the original Three palette texture only after all meshes are built.
 const swatches=light.swatches.value
 const image=swatches&&swatches.image
 if(!image||image.width!==256||!image.data)fail('missing original swatches for '+id)
 let swData
 if(image.data instanceof Uint8Array)swData=new Uint8Array(image.data)
 else swData=Uint8Array.from(image.data)
 if(swData.length!==image.width*image.height*4)fail('invalid swatch data for '+id)

 let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity
 for(const b of batches){
  const p=b.position
  for(let i=0;i<p.length;i+=3){
   const x=p[i],y=p[i+1],z=p[i+2]
   if(x<minX)minX=x;if(x>maxX)maxX=x
   if(y<minY)minY=y;if(y>maxY)maxY=y
   if(z<minZ)minZ=z;if(z>maxZ)maxZ=z
  }
 }
 const box=asset.bounds
 let viewBounds=null
 if(box&&box.min&&box.max){
  const values=[box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z]
  if(values.every(Number.isFinite)){
   viewBounds=values
   minX=Math.min(minX,values[0]);minY=Math.min(minY,values[1]);minZ=Math.min(minZ,values[2])
   maxX=Math.max(maxX,values[3]);maxY=Math.max(maxY,values[4]);maxZ=Math.max(maxZ,values[5])
  }
 }
 if(![minX,minY,minZ,maxX,maxY,maxZ].every(Number.isFinite))fail('invalid bounds for '+id)

 const parts=[]
 let size=0
 const put=typed=>{
  const view=typed instanceof Uint8Array?typed:new Uint8Array(typed.buffer,typed.byteOffset,typed.byteLength)
  const ref={offset:size,length:view.byteLength}
  parts.push(view);size+=view.byteLength
  return ref
 }
 const outBatches=[]
 for(const b of batches){
  const item={kind:b.kind,vertex_count:b.position.length/3,index_count:b.indices.length,position:put(b.position)}
  for(const key of ['normal','uv','a','b','c','d'])if(b[key])item[key]=put(b[key])
  item.indices=put(b.indices)
  item.brush=b.brush
  outBatches.push(item)
 }
 const swatchesMeta={width:image.width,height:image.height,...put(swData)}
 const textureStart=size
 const textureMeta=textures.map(t=>({width:t.width,height:t.height,...put(t.data)}))
 window.galleryBlob=new Blob(parts)
 return {
  bounds:[minX,minY,minZ,maxX,maxY,maxZ],
  view_bounds:viewBounds,
  swatches:swatchesMeta,textures:textureMeta,textureStart,
  batches:outBatches,size
 }
}
`

async function readChunk(page, offset, length){
 return page.evaluate(async ({offset,length})=>{
  const data=new Uint8Array(await window.galleryBlob.slice(offset,offset+length).arrayBuffer())
  let raw=''
  for(let k=0;k<data.length;k+=16384)raw+=String.fromCharCode(...data.subarray(k,k+16384))
  return btoa(raw)
 },{offset,length})
}

async function main(){
 const catalog=JSON.parse(readFileSync(catalogPath,'utf8'))
 if(!catalog||!catalog.assets||typeof catalog.assets!=='object')throw new Error('invalid '+catalogPath)
 const entries=Object.entries(catalog.assets)
 const byId=new Map(entries)
 const order=new Map(entries.map(([id],i)=>[id,i]))
 const requested=process.argv.slice(2).flatMap(value=>value.split(',')).map(value=>value.trim()).filter(Boolean)
 const full=requested.length===0
 let ids
 if(full){
  ids=entries.filter(([,asset])=>asset.kind!=='audio').map(([id])=>id)
 }else{
  const unique=[...new Set(requested)]
  for(const id of unique){
   if(!byId.has(id))throw new Error('unknown catalog asset: '+id)
   if(byId.get(id).kind==='audio')throw new Error('audio assets are baked by bake.gd: '+id)
   if(!/^[A-Za-z0-9._-]+$/.test(id))throw new Error('unsupported asset id for a filename: '+id)
  }
  ids=unique.sort((a,b)=>(order.get(a)??0)-(order.get(b)??0))
 }
 if(full)for(const id of ids)if(!/^[A-Za-z0-9._-]+$/.test(id))throw new Error('unsupported asset id for a filename: '+id)

 const manifestPath=join(staging,'manifest.json')
 let manifest
 if(full){
  rmSync(staging,{recursive:true,force:true})
  manifest={schema:1,full:true,dirty:[],assets:{},textures:{}}
 }else{
  if(existsSync(manifestPath)){
   manifest=JSON.parse(readFileSync(manifestPath,'utf8'))
   if(!manifest||manifest.schema!==1||typeof manifest.assets!=='object'||typeof manifest.textures!=='object')
    throw new Error('existing gallery manifest is incompatible; run a full export first')
  }else{
   manifest={schema:1,full:false,dirty:[],assets:{},textures:{}}
  }
  manifest.full=false
 }
 for(const dir of ['assets','textures','tmp'])mkdirSync(join(staging,dir),{recursive:true})
 if(full)manifest.dirty=[...ids]
 else manifest.dirty=[...new Set([...(Array.isArray(manifest.dirty)?manifest.dirty:[]),...ids])]

 const result=await build({...options,stdin:{resolveDir:root,contents:browserSource},write:false})
 if(!result.outputFiles?.length)throw new Error('esbuild produced no browser bundle')
 if(result.outputFiles.length!==1)throw new Error('esbuild produced multiple browser bundles')
 const code=result.outputFiles[0].text
 const browser=await chromium.launch({
  executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
 })
 try{
  for(const [number,id] of ids.entries()){
   const page=await browser.newPage()
   try{
    page.on('pageerror',error=>console.error('[browser '+id+']',error.message))
    page.on('console',message=>{if(message.type()==='error')console.error('[browser '+id+']',message.text())})
    await page.addScriptTag({content:code})
    let meta
    try{
     meta=await page.evaluate(id=>window.buildGalleryAsset(id),id)
    }catch(error){
     throw new Error(error?.message||String(error))
    }
    if(!meta||!Number.isFinite(meta.size)||meta.size<0)throw new Error('invalid build metadata')
    const tmpPath=join(staging,'tmp',id+'.bin')
    const fd=openSync(tmpPath,'w')
    let received=0
    try{
     for(let offset=0;offset<meta.size;offset+=CHUNK){
      const length=Math.min(CHUNK,meta.size-offset)
      const buffer=Buffer.from(await readChunk(page,offset,length),'base64')
      if(buffer.length!==length)throw new Error('short binary chunk')
      writeSync(fd,buffer)
      received+=buffer.length
     }
    }finally{closeSync(fd)}
    if(received!==meta.size)throw new Error('incomplete binary transfer')

    const textureHashes=[]
    const readFd=openSync(tmpPath,'r')
    try{
     if(!Array.isArray(meta.textures))throw new Error('missing texture metadata')
     for(const tex of meta.textures){
      if(tex.offset<meta.textureStart||tex.length<0||tex.offset+tex.length>meta.size)
       throw new Error('texture range outside asset binary')
      const data=Buffer.alloc(tex.length)
      if(readSync(readFd,data,0,tex.length,tex.offset)!==tex.length)throw new Error('short texture read')
      const hash=createHash('sha256').update(tex.width+'x'+tex.height+':').update(data).digest('hex')
      const file='textures/'+hash+'.bin'
      const path=join(staging,file)
      if(!existsSync(path))writeFileSync(path,data)
      manifest.textures[hash]={width:tex.width,height:tex.height,bytes:tex.length,file}
      textureHashes.push(hash)
     }
    }finally{closeSync(readFd)}
    if(meta.textureStart<0||meta.textureStart>meta.size)throw new Error('invalid texture section start')
    truncateSync(tmpPath,meta.textureStart)
    const dest=join(staging,'assets',id+'.bin')
    if(existsSync(dest))unlinkSync(dest)
    renameSync(tmpPath,dest)

    if(!Array.isArray(meta.batches))throw new Error('missing batch metadata')
    for(const batch of meta.batches){
     const index=batch.brush
     if(index===undefined||index===null||index<0)batch.brush=null
     else if(!Number.isInteger(index)||index>=textureHashes.length)throw new Error('invalid brush reference')
     else batch.brush=textureHashes[index]
    }
    manifest.assets[id]={
     bounds:meta.bounds,view_bounds:meta.view_bounds,bin:'assets/'+id+'.bin',
     swatches:meta.swatches,batches:meta.batches
    }
    console.log('['+(number+1)+'/'+ids.length+'] '+id+': '+meta.batches.length+' batch(es), '+meta.textureStart+' bytes')
   }catch(error){
    throw new Error('asset '+id+': '+(error?.message||String(error)))
   }finally{await page.close()}
  }
  const tmpManifest=manifestPath+'.tmp'
  writeFileSync(tmpManifest,JSON.stringify(manifest))
  renameSync(tmpManifest,manifestPath)
  rmSync(join(staging,'tmp'),{recursive:true,force:true})
  console.log('Gallery export complete: '+ids.length+' asset(s)'+ (full?'':' (incremental)'))
 }finally{await browser.close()}
}

try{await main()}catch(error){
 console.error('Gallery export failed:',error?.stack||error)
 process.exitCode=1
}
