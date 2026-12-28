import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync,mkdirSync,openSync,writeFileSync,closeSync} from 'node:fs'

const dst='godot-camp/.godot/'
mkdirSync(dst,{recursive:true})
const js=await build({bundle:true,write:false,stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {highClouds} from './src/scenes/stump-valley/high-clouds.js'
 const sky=new T.Scene()
 const banks=highClouds(sky)
 sky.updateMatrixWorld(true)
 const brush=banks[0].brush
 const u=brush.material.uniforms
 const marks=u.marks.value.image,volume=u.volume.value.image
 if(!(marks.data instanceof Float32Array)||marks.width!==416||marks.height!==167||marks.data.length!==416*167*4)throw Error('Unexpected front marks '+marks.width+'x'+marks.height)
 if(!(volume.data instanceof Uint8Array)||volume.width!==181||volume.height!==92||volume.depth!==82||volume.data.length!==181*92*82*2)throw Error('Unexpected front volume '+volume.width+'x'+volume.height+'x'+volume.depth)
 window.front={
  marks:new Blob([new Uint8Array(marks.data.buffer,marks.data.byteOffset,marks.data.byteLength)]),
  volume:new Blob([new Uint8Array(volume.data.buffer,volume.data.byteOffset,volume.data.byteLength)]),
  wisps:u.brush.value.image.toDataURL(),
  meta:{origin:u.origin.value.toArray(),invSize:u.invSize.value.toArray(),thickness:u.thickness.value,matrix:brush.matrixWorld.toArray(),rows:marks.height}
 }
`},loader:{'.gltf':'json','.bin':'dataurl','.png':'dataurl','.webp':'dataurl'}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e))
 page.on('console',m=>console.log(m.text()))
 await page.addScriptTag({content:js.outputFiles[0].text})
 const {origin,invSize,thickness,matrix,rows,wisps,marksBytes,volumeBytes}=await page.evaluate(()=>({
  ...front.meta,wisps:front.wisps,marksBytes:front.marks.size,volumeBytes:front.volume.size
 }))
 writeFileSync(dst+'front.json',JSON.stringify({origin,invSize,thickness,matrix,rows})+'\n')
 writeFileSync(dst+'front_wisps.png',Buffer.from(wisps.split(',')[1],'base64'))
 for(const [name,key,size] of [['front_marks.bin','marks',marksBytes],['front_volume.bin','volume',volumeBytes]]){
  const file=openSync(dst+name,'w')
  try{
   for(let at=0;at<size;at+=1048576){
    const url=await page.evaluate(({key,at})=>new Promise((resolve,reject)=>{
     const reader=new FileReader()
     reader.onload=()=>resolve(reader.result)
     reader.onerror=()=>reject(reader.error)
     reader.readAsDataURL(window.front[key].slice(at,at+1048576))
    }),{key,at})
    writeFileSync(file,Buffer.from(url.split(',')[1],'base64'))
   }
  }finally{closeSync(file)}
 }
 console.log('Front:',rows,'rows,',marksBytes,'mark bytes,',volumeBytes,'volume bytes')
}finally{await browser.close()}
