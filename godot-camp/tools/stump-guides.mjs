import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'

const dst='godot-camp/.godot/'
mkdirSync(dst,{recursive:true})
const inject="if(variant==='hero'){globalThis.guide.paths.push({path,n,steps,tear,root,heart,ripple,shape:Array.from(shape),slips});globalThis.guide.breakLine=breakLine}"
const js=await build({
 bundle:true,
 write:false,
 format:'iife',
 loader:{'.gltf':'json','.bin':'dataurl','.png':'dataurl','.webp':'dataurl'},
 stdin:{
  contents:`
import {resetSeed} from './src/materials/batches.js'
import {buildGround} from './src/scenes/stump-valley/terrain.js'
import {deadwood} from './src/scenes/stump-valley/grove.js'

resetSeed()
globalThis.guide={paths:[]}
const g=buildGround(),w=deadwood(g.heightAt),hero=w.hero
const geo=hero.children.find(o=>o.userData.solidOccluder).geometry
globalThis.rivenAtlas=hero.children.find(o=>o.userData.solidOccluder).material.uniforms.paintAtlas.value.image.toDataURL()
const origin=hero.position.toArray()
const heights=[]
for(let iz=0;iz<161;iz++){
 const z=-40+iz*0.5
 const row=[]
 for(let ix=0;ix<161;ix++){
  const x=-40+ix*0.5
  const h=g.heightAt(origin[0]+x,origin[2]+z)
  row.push(typeof h==='number'&&Number.isFinite(h)?h-origin[1]:0)
 }
 heights.push(row)
}
Object.assign(globalThis.guide,{
 origin,
 vertexCount:geo.attributes.position.count,
 indexCount:geo.index.count,
 seed:hero.userData.recipe.params.seed,
 heights,
})
`,
  resolveDir:resolve('.'),
  loader:'js',
 },
 plugins:[{
  name:'riven-stump-guides',
  setup(build){
   build.onLoad({filter:/riven-stump\.js$/},args=>{
    const source=readFileSync(args.path,'utf8')
    const lines=source.split('\n')
    const hits=[]
    for(let i=0;i<lines.length;i++)if(lines[i].trimStart().startsWith('function sweep(path,'))hits.push(i)
    if(hits.length!==1)throw new Error(`Expected exactly one sweep(path, line in ${args.path}, found ${hits.length}`)
    const index=hits[0],line=lines[index],brace=line.lastIndexOf('{')
    if(brace<0)throw new Error(`Missing sweep body opening brace in ${args.path}`)
    lines[index]=line.slice(0,brace+1)+inject+line.slice(brace+1)
    return {contents:lines.join('\n'),loader:'js'}
   })
  },
 }],
})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e))
 page.on('console',m=>console.log(m.text()))
 await page.addScriptTag({content:js.outputFiles[0].text})
 const guide=await page.evaluate(()=>globalThis.guide)
 writeFileSync(dst+'stump-paint.png',Buffer.from((await page.evaluate(()=>globalThis.rivenAtlas)).split(',')[1],'base64'))
 const assertFinite=(value,where='guide')=>{
  if(typeof value==='number'){
   if(!Number.isFinite(value))throw new Error(`${where} is not finite: ${value}`)
  }else if(Array.isArray(value)){
   for(let i=0;i<value.length;i++)assertFinite(value[i],`${where}[${i}]`)
  }else if(value&&typeof value==='object'){
   for(const [key,item] of Object.entries(value))assertFinite(item,`${where}.${key}`)
  }else if(value===undefined||value===null||typeof value==='function'||typeof value==='symbol'||typeof value==='bigint'){
   throw new Error(`${where} is not JSON data: ${String(value)}`)
  }
 }
 assertFinite(guide)
 if(!Array.isArray(guide.paths)||guide.paths.length<=30)throw new Error(`Expected more than 30 hero paths, found ${guide.paths?.length}`)
 for(const [i,entry] of guide.paths.entries())if(!Array.isArray(entry.shape))throw new Error(`guide.paths[${i}].shape is not an array`)
 writeFileSync(dst+'stump-guides.json',JSON.stringify(guide)+'\n')
 console.log('Stump guides:',guide.paths.length,'paths,',guide.vertexCount,'vertices,',guide.indexCount,'indices')
}finally{await browser.close()}
