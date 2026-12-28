import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync,mkdirSync,openSync,writeFileSync,closeSync} from 'node:fs'

const dst='godot-camp/.godot/'
mkdirSync(dst,{recursive:true})
const js=await build({bundle:true,write:false,entryPoints:['godot-camp/tools/valley-source.mjs'],
 loader:{'.gltf':'json','.bin':'dataurl','.png':'dataurl','.webp':'dataurl'}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
try{
 const page=await browser.newPage()
 page.on('pageerror',e=>console.error(e))
 page.on('console',m=>console.log(m.text()))
 await page.addScriptTag({content:js.outputFiles[0].text})
 const {bytes,manifest,brushes}=await page.evaluate(()=>window.collect())
 for(const [name,url] of Object.entries(brushes))writeFileSync(dst+name+'.png',Buffer.from(url.split(',')[1],'base64'))
 const file=openSync(dst+'valley.bin','w')
 try{
  for(let at=0;at<bytes;at+=1048576){
   const url=await page.evaluate(offset=>new Promise((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(reader.result)
    reader.onerror=()=>reject(reader.error)
    reader.readAsDataURL(window.binary.slice(offset,offset+1048576))
   }),at)
   writeFileSync(file,Buffer.from(url.split(',')[1],'base64'))
  }
 }finally{closeSync(file)}
 writeFileSync(dst+'valley.json',JSON.stringify(manifest)+'\n')
 console.log('Valley:',manifest.route.length,'poses,',manifest.tiles.length,'tiles,',bytes,'bytes')
}finally{await browser.close()}
