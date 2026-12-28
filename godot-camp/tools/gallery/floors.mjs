// Export the original Three.js specimen-floor brush maps and gallery references.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {options} from '../../../scripts/options.mjs'
import {copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const project=join(root,'godot-camp')
const catalogPath=join(project,'art','catalog.json')
const floorsDir=join(project,'gallery','floors')
const referenceDir=join(project,'gallery','reference')

const browserSource=`
import * as THREE from 'three'
import {specimenFloor} from './library/models/specimen-floor.js'

function fail(message){throw new Error(message)}

function floorMaterial(result){
 const values=Array.isArray(result)?result:[
  result,result?.mat,result?.material,result?.mesh,result?.mesh?.material,
  result?.floor,result?.floor?.material
 ]
 return values.find(value=>value?.uniforms?.marks?.value?.image)||null
}

window.specimenFloorPng=function(asset){
 const id=asset.id
 const model={recipe:{params:asset.defaults},content:{children:[]}}
 const result=specimenFloor(
  model,
  {...asset,id,baseId:id.replace(/-ink$/,'')},
  new THREE.Vector3(1,1,1),
  false
 )
 const material=floorMaterial(result)
 const image=material?.uniforms?.marks?.value?.image
 if(!image||typeof image.toDataURL!=='function')fail('missing marks canvas for '+id)
 const data=image.toDataURL('image/png')
 if(typeof data!=='string'||!data.startsWith('data:image/png;base64,'))fail('invalid marks PNG for '+id)
 return data
}
`

async function main(){
 const catalog=JSON.parse(readFileSync(catalogPath,'utf8'))
 if(!catalog||!catalog.assets||typeof catalog.assets!=='object')throw new Error('invalid '+catalogPath)
 const entries=Object.entries(catalog.assets)
 const floors=[],references=[]
 for(const [id,asset] of entries){
  if(!/^[A-Za-z0-9._-]+$/.test(id))throw new Error('unsupported asset id for a filename: '+id)
  if(asset.kind!=='audio')references.push(id)
  if((asset.category==='tree'||asset.category==='plant')&&asset.kind!=='grassland')floors.push([id,asset])
 }

 mkdirSync(floorsDir,{recursive:true})
 mkdirSync(referenceDir,{recursive:true})
 for(const id of references){
  const source=join(root,'library','thumbs',id+'.webp')
  if(!existsSync(source))throw new Error('missing reference thumbnail: '+id)
  copyFileSync(source,join(referenceDir,id+'.webp'))
 }
 console.log('Copied '+references.length+' reference thumbnail(s)')

 const result=await build({...options,stdin:{resolveDir:root,contents:browserSource},write:false})
 if(!result.outputFiles?.length)throw new Error('esbuild produced no browser bundle')
 if(result.outputFiles.length!==1)throw new Error('esbuild produced multiple browser bundles')
 const code=result.outputFiles[0].text
 const browser=await chromium.launch({
  executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
 })
 try{
  for(const [number,[id,asset]] of floors.entries()){
   const page=await browser.newPage()
   try{
    page.on('pageerror',error=>console.error('[browser '+id+']',error.message))
    page.on('console',message=>{if(message.type()==='error')console.error('[browser '+id+']',message.text())})
    await page.addScriptTag({content:code})
    let data
    try{
     data=await page.evaluate(asset=>window.specimenFloorPng(asset),{...asset,id})
    }catch(error){
     throw new Error(error?.message||String(error))
    }
    if(typeof data!=='string'||!data.startsWith('data:image/png;base64,'))throw new Error('invalid floor PNG')
    const png=Buffer.from(data.slice('data:image/png;base64,'.length),'base64')
    writeFileSync(join(floorsDir,id+'.png'),png)
    console.log('['+(number+1)+'/'+floors.length+'] '+id+': '+png.length+' bytes')
   }catch(error){
    throw new Error('asset '+id+': '+(error?.message||String(error)))
   }finally{await page.close()}
  }
 }finally{await browser.close()}
 console.log('Floors export complete: '+floors.length+' asset(s), '+references.length+' reference(s)')
}

try{await main()}catch(error){
 console.error('Floors export failed:',error?.stack||error)
 process.exitCode=1
}
