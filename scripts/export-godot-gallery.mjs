// Export the Godot web gallery from an isolated temporary project.
import {spawnSync} from 'node:child_process'
import {copyFileSync,cpSync,existsSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {buildGodotInspector} from './build-godot-inspector.mjs'

const godot=process.env.GODOT||'godot'
const omitted=resolve('godot-camp/gallery/data/assets')
const owned=[]
const MAIN_FROM='run/main_scene="res://camp.tscn"'
const MAIN_TO='run/main_scene="res://gallery/gallery.tscn"'
const PCK_LIMIT=95*1024*1024

function runGodot(label,args){
 const result=spawnSync(godot,args,{encoding:'utf8',maxBuffer:64*1024*1024,stdio:['ignore','pipe','pipe']})
 if(result.error)throw new Error(`${label}: ${result.error.message}`)
 const output=[result.stdout,result.stderr].filter(Boolean).join('\n')
 const errors=output.split(/\r?\n/).filter(line=>/\bERROR\b/.test(line))
 if(result.status!==0||errors.length){
  const detail=errors.length?errors.join('\n'):output.slice(-4000)
  throw new Error(`${label} failed (exit ${result.status??result.signal}):\n${detail}`)
 }
}

function copyTree(source,target){
 mkdirSync(target,{recursive:true})
 for(const entry of readdirSync(source,{withFileTypes:true})){
  const from=join(source,entry.name),to=join(target,entry.name)
  if(entry.isDirectory())copyTree(from,to)
  else copyFileSync(from,to)
 }
}

try{
 const project=mkdtempSync(join(tmpdir(),'godot-gallery-project-'))
 owned.push(project)
 const output=mkdtempSync(join(tmpdir(),'godot-gallery-web-'))
 owned.push(output)

 mkdirSync(join(project,'art'),{recursive:true})
 for(const file of ['export_presets.cfg','project.godot','art/catalog.json'])
  copyFileSync(join('godot-camp',file),join(project,file))
 cpSync(join('godot-camp','gallery'),join(project,'gallery'),{
  recursive:true,
  filter:source=>resolve(source)!==omitted
 })

 const configPath=join(project,'project.godot')
 const config=readFileSync(configPath,'utf8')
 if(!config.includes(MAIN_FROM))throw new Error(`Missing ${MAIN_FROM} in copied project.godot`)
 writeFileSync(configPath,config.replaceAll(MAIN_FROM,MAIN_TO))

 runGodot('Godot import',['--headless','--editor','--path',project,'--import'])
 runGodot('Godot export',['--headless','--path',project,'--export-release','Web',join(output,'index.html')])

 const required=['index.html','index.pck','index.wasm','index.js']
 const sizes={}
 for(const name of required){
  const file=join(output,name)
  if(!existsSync(file))throw new Error(`Missing export output: ${name}`)
  const stat=statSync(file)
  if(!stat.isFile()||stat.size===0)throw new Error(`Empty export output: ${name}`)
  sizes[name]=stat.size
 }
 if(sizes['index.pck']>=PCK_LIMIT)
  throw new Error(`index.pck is ${sizes['index.pck']} bytes; must be < ${PCK_LIMIT} (95 MiB)`)

 copyTree(output,'godot-web')
 await buildGodotInspector()
 console.log(`Godot gallery exported to godot-web (index.pck ${(sizes['index.pck']/1048576).toFixed(2)} MiB)`)
}finally{
 for(const dir of owned)rmSync(dir,{recursive:true,force:true})
}
