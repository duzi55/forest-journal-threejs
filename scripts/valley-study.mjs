// Independent, offline studies of the terrain and sunlight in the valley.
// Usage from the repository root: node scripts/valley-study.mjs [--light] [output.html]
import {build} from 'esbuild'
import {dirname} from 'node:path'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {options} from './options.mjs'

const light=process.argv[2]==='--light'
const name=light?'valley-light':'valley-study'
const out=process.argv[light?3:2]||'dist-offline/'+name+'.html'
const template=readFileSync('scripts/'+name+'.html','utf8')
const license=readFileSync('node_modules/three/LICENSE','utf8')
const result=await build({...options,entryPoints:['scripts/'+name+'.js']})
const code=result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')
mkdirSync(dirname(out),{recursive:true})
writeFileSync(out,template.replace('/*valley*/',()=>code)+'\n<!--\n'+license+'-->\n')
console.log(light?'云影对照已生成':'地形样例已生成',out)
