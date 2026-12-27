// Run with node scripts/check-foliage.mjs. Inspect the actual canopy
// buffers, so changing a label, seed or palette alone cannot pass as a new
// leaf. check-levels.mjs separately tests light, silhouettes and shadows.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {options} from './options.mjs'

const source=`
 import {assets,byId} from './library/catalog.js'
 import {createAsset} from './library/create.js'
 import {leafBrush} from './library/models/leaf-brushes.js'
 function check(value,message){
  if(!value)throw Error(message)
 }
 function read(asset){
  const crown=asset.content.children.find(o=>o.userData.treePart==='crown')
  const {anchor,shape,leafNormal}=crown.geometry.attributes
  const atlas=crown.material.uniforms.brush.value
  return {crown,atlas,anchor,shape,leafNormal}
 }
 function mask(brush){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=192
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(brush.image,0,0,192,192)
  const {data}=ctx.getImageData(0,0,192,192)
  return Uint8Array.from({length:192*192},(_,i)=>Number(data[i*4+3]>=107))
 }
 function similarity(a,b){
  let both=0,either=0
  for(let i=0;i<a.length;i++){both+=a[i]&b[i];either+=a[i]|b[i]}
  return both/either
 }
 window.inspectTrees=async()=>{
  const variants=assets.filter(a=>a.foliage)
  const parents=new Set(variants.map(a=>a.baseId))
  const masks=new Map()
  let closest=0,pair,tiles=0
  for(const a of variants){
   const original=a.baseId&&await createAsset(a.baseId)
   const earlier=original&&read(original)
   const before=earlier&&mask(earlier.atlas)
   const first=earlier&&earlier.shape.array.slice()
   const current=await createAsset(a.id)
   const {atlas,shape,anchor,leafNormal}=read(current)
   const one=mask(atlas)
   check(atlas.userData.brushType==='foliage/'+a.foliage,a.id+' uses a fallback atlas')
   check(shape.count===anchor.count&&anchor.count===leafNormal.count,a.id+' missing geometry')
   const used=new Set()
   for(let i=0;i<anchor.count;i++){
    used.add(shape.getW(i))
    check(shape.getX(i)>0&&shape.getY(i)>0&&Number.isFinite(anchor.getX(i)+anchor.getY(i)+anchor.getZ(i)),a.id+' malformed placement')
    const d=Math.hypot(leafNormal.getX(i),leafNormal.getY(i),leafNormal.getZ(i))
    check(d>.97&&d<1.03,a.id+' non-unit leaf normal')
   }
   check(used.size===16,a.id+' unused variations')
   const cells=new Set()
   for(let row=0;row<4;row++)for(let col=0;col<4;col++){
    let pattern=''
    for(let y=0;y<48;y++){
     const pos=(row*48+y)*192+col*48
     pattern+=one.subarray(pos,pos+48).join('')
    }
    cells.add(pattern)
    check(pattern.includes('1')&&pattern.includes('0'),a.id+' empty or solid stamp')
   }
   check(cells.size===16,a.id+' repeated tiles')
   tiles+=cells.size
   const copy=leafBrush(a.foliage)
   check(similarity(one,mask(copy))===1,a.id+' changed when regenerated')
   copy.dispose()
   for(const [id,previous] of masks){
    const sim=similarity(previous,one)
    if(sim>closest){closest=sim;pair=[id,a.id]}
   }
   masks.set(a.id,one)
   if(original){
    check(byId[a.id]!==byId[a.baseId]&&current.recipe.id!==original.recipe.id,a.id+' aliases old recipe')
    check(earlier.atlas!==atlas&&similarity(one,before)<.93,a.id+' reused older silhouette')
    current.dispose()
    check(similarity(mask(earlier.atlas),before)===1,a.id+' changed old brush')
    check(first.every((v,i)=>v===earlier.shape.array[i]),a.id+' changed old geometry')
    original.dispose()
   }else current.dispose()
  }
  const forms=['tree','signature','highland','longleaf','honeyCrown']
  const missing=assets.filter(a=>forms.includes(a.kind)&&!a.foliage&&!parents.has(a.id)).map(a=>a.id)
  return {count:variants.length,tiles,closest,pair,missing}
 }`
const bundle=await build({...options,stdin:{resolveDir:process.cwd(),contents:source}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||['/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync),args:['--disable-accelerated-2d-canvas']})
try{
 const page=await browser.newPage({offline:true})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const stats=await page.evaluate(()=>window.inspectTrees())
 console.log(stats)
 assert(stats.count>=20)
 assert.equal(stats.tiles,16*stats.count)
 assert(stats.closest<.9)
 assert.deepEqual(stats.missing,[])
}finally{await browser.close()}
