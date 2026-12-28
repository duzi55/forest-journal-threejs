// Standalone geometry review, separate from the published valley.
import {build} from 'esbuild'
import {dirname} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {options} from './options.mjs'
const out=process.argv[2]||'dist-offline/massif-study.html'
const license=readFileSync('node_modules/three/LICENSE','utf8')
const {outputFiles}=await build({...options,entryPoints:['scripts/massif-study.js']})
const script=outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
const html=readFileSync('scripts/massif-study.html','utf8').replace('/*viewer*/',()=>script)
mkdirSync(dirname(out),{recursive:true})
writeFileSync(out,html+'\n<!--\n'+license+'-->\n')
console.log(out)
