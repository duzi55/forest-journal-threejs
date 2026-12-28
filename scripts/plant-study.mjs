import {build} from 'esbuild'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {options} from './options.mjs'

// Bundle only the categories used by each self-contained study.
// Leave the gallery's dynamic import registry unchanged in normal builds.
const all=process.argv.includes('--collection')
const destination=all?'dist-offline/plants.html':'dist-offline/larch.html'
const study={
 name:'plant-study',
 setup(builder){
  builder.onResolve({filter:/^\.\/builders\//},({path,importer})=>{
   if(!importer.endsWith('/library/create.js')||path==='./builders/tree.js')return
   if(all&&path==='./builders/plant.js')return
   return {path,namespace:'unused-category'}
  })
  builder.onLoad({filter:/.*/,namespace:'unused-category'},()=>({contents:'export {}'}))
 }
}
const {outputFiles}=await build({...options,entryPoints:['scripts/plant-study.js'],plugins:[study],
 define:{PLANT_COLLECTION:String(all)}})
const html=readFileSync('scripts/plant-study.html','utf8')
 .replace('/*bundle*/',()=>outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
 .replace('<!--license-->',()=>'<!--\n'+readFileSync('node_modules/three/LICENSE','utf8')+'\n-->')
mkdirSync('dist-offline',{recursive:true})
writeFileSync(destination,html)
console.log(destination,Buffer.byteLength(html),'bytes')
