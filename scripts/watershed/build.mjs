// Reuse the review camera, lighting and controls. Substitute both geometry
// modules at build time, leaving the previous study and game untouched.
import {build} from 'esbuild'
import {resolve,dirname} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {options} from '../options.mjs'
const path=process.argv[2]||'dist-offline/watershed.html'
const {outputFiles,metafile}=await build({...options,metafile:true,entryPoints:['scripts/massif-study.js'],
 plugins:[{name:'isolated-watershed',setup(b){
  b.onResolve({filter:/massif-study\/exposure\.js$/},args=>
   args.importer.endsWith('massif-study.js')?{path:resolve('scripts/watershed/exposure.js')}:undefined)
  b.onResolve({filter:/massif-study\/(pass|main-ridge)\.js$/},()=>({path:resolve('scripts/watershed/relief.js')}))
 }}]})
if(Object.keys(metafile.inputs).some(p=>/massif-study\/(pass|main-ridge)\.js$/.test(p)))throw Error('Unexpected terrain input')
const js=outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const html=readFileSync('scripts/massif-study.html','utf8').replace('远山 · 岩层造型','分水岭 · 远山白模').replace('/*viewer*/',()=>js)
mkdirSync(dirname(path),{recursive:true})
writeFileSync(path,html+'\n<!--\n'+readFileSync('node_modules/three/LICENSE','utf8')+'-->\n')
