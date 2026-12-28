import {build} from 'esbuild'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {options} from './options.mjs'

// Only the tree factory can be selected in this self-contained study.
// Leave the gallery's dynamic import registry unchanged in normal builds.
const treeOnly={
 name:'larch-study',
 setup(builder){
  builder.onResolve({filter:/^\.\/builders\//},({path,importer})=>{
   if(!importer.endsWith('/library/create.js')||path==='./builders/tree.js')return
   return {path,namespace:'unused-category'}
  })
  builder.onLoad({filter:/.*/,namespace:'unused-category'},()=>({contents:'export {}'}))
 }
}
const {outputFiles}=await build({...options,entryPoints:['scripts/larch-study.js'],plugins:[treeOnly]})
const html=readFileSync('scripts/larch-study.html','utf8')
 .replace('/*bundle*/',()=>outputFiles[0].text.replace(/<\/script/gi,'<\\/script'))
 .replace('<!--license-->',()=>'<!--\n'+readFileSync('node_modules/three/LICENSE','utf8')+'\n-->')
mkdirSync('dist-offline',{recursive:true})
writeFileSync('dist-offline/larch.html',html)
console.log('dist-offline/larch.html',Buffer.byteLength(html),'bytes')
