// Fetch no packages or remote assets. Read each reference from this checkout.
import {spawnSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
const root=fileURLToPath(new URL('../../',import.meta.url))
const godot=process.env.GODOT_BIN||'godot'
function run(binary,args,timeout=180000){
 const task=spawnSync(binary,args,{cwd:root,timeout,encoding:'utf8',maxBuffer:8*1024*1024})
 if(task.stdout)process.stdout.write(task.stdout)
 if(task.stderr)process.stderr.write(task.stderr)
 if(task.error)throw task.error
 assert.equal(task.status,0,args.join(' '))
 assert.doesNotMatch(task.stdout+task.stderr,/(?:SCRIPT |SHADER )?ERROR:/)
 return task.stdout
}
const native=(file)=>run(godot,['--headless','--quit-after','250','--path','godot-camp','--script',file])
const rebuild=process.argv.includes('--rebuild')
run(process.execPath,['godot-camp/tools/catalog.mjs',...(rebuild?[]:['--check'])])
if(rebuild){
 run(process.execPath,['godot-camp/tools/export.mjs'],600000)
 native('tools/bake.gd')
 run(process.execPath,['godot-camp/tools/export-valley.mjs'],600000)
 native('tools/bake_valley.gd')
 run(process.execPath,['godot-camp/tools/export-front.mjs'],600000)
 native('tools/bake_front.gd')
}
const result=await build({stdin:{resolveDir:root,contents:`
 export {showerAt,rainAt} from './src/environment/weather.js'
 export {forestYear} from './src/scenes/forest/year.js'
`},format:'esm',bundle:true,write:false})
const {showerAt,rainAt,forestYear}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const weather=Array.from({length:116},(_,t)=>{
 const points=[0,.5,1].flatMap(cover=>[-5,0,5].map(delay=>({
  delay,cover,...rainAt(t,delay/.135,0,cover)
 })))
 return {t,...showerAt(t),points}
})
const labels={spring:'春',summer:'夏',autumn:'秋',winter:'冬',shedding:'落叶',budding:'萌芽'}
const forest=forestYear('autumn',()=>{})
const year=Array.from({length:160},(_,i)=>{
 const position=i/40
 forest.seek(position)
 return {position,phase:labels[forest.phase]}
})
const steps=[0,1,2,3].map(position=>{
 forest.seek(position)
 forest.toggle()
 forest.tick(0)
 forest.tick(175)
 return {position,next:forest.position}
})
mkdirSync(root+'godot-camp/.godot',{recursive:true})
writeFileSync(root+'godot-camp/.godot/reference.json',JSON.stringify({weather,year,steps}))
for(const [test,marker] of [
 ['tests/parity.gd','playback samples match Three.js'],
 ['tools/verify.gd','PASS: 115 s'],
 ['tests/valley.gd','PASS: valley route'],
 ['tests/valley_parity.gd','PASS: valley parity'],
 ['tests/valley_grass.gd','PASS: valley grass'],
 ['tests/valley_stone.gd','valley_stone: OK'],
 ['tests/scene_switch.gd','stable node counts']
])assert.ok(native(test).includes(marker),test+' did not reach its final assertion')
