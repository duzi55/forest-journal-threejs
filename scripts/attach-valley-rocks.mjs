// The valley is being built on a separate branch. After merging the two
// branches, run once without flags to verify the call sites, then --apply.
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'

const apply=process.argv.includes('--apply')
const read=path=>readFileSync(path,'utf8').replaceAll('\r\n','\n')
const hash=text=>createHash('sha256').update(text).digest('hex')
const paths=['library/models/slate.js','src/scenes/stump-valley/grove.js',
 'src/environment/valley-brook.js','src/environment/valley-brook-paint.js']
const files=paths.map(read)
const [model,grove,brook,paint]=files
for(const path of ['library/models/valley-slate','src/environment/valley-facets',
 'src/environment/crag','src/environment/rock-habitat','src/environment/valley-rocks',
 'src/materials/slate'])read(path+'.js')
const bridge="export {slate,slateBed} from './valley-slate.js'\n"
if(model===bridge&&grove.includes('plantRockShelves(scene,herbs,heightAt)')&&
 brook.includes('writeValleyRock(faces,ids')&&paint.includes('return slatePaint(true)')){
 console.log('巨木溪谷已接入岩石生成器')
 process.exit(0)
}
function once(s,before,after){
 assert.equal(s.split(before).length,2,'接入点已变动，请手动合并 '+before.slice(0,60))
 return s.replace(before,()=>after)
}
function section(s,begin,end,expected,after){
 const a=s.indexOf(begin),b=s.indexOf(end,a)
 assert(a>=0&&b>a,'找不到接入位置 '+begin)
 assert.equal(hash(s.slice(a,b)),expected,'上游已改动，请手动合并 '+begin)
 return s.slice(0,a)+after+s.slice(b)
}
// Guard the original single-purpose asset and edit only rock-related
// sections of the three shared valley files. Validate all before writing.
assert.equal(hash(model),'a26c30c3dfc70fd7989caab412309eaabf1396a4153e89fe98da7329980720a7','青黛岩台已有其他改动')
let scene=section(grove,' // Low vegetation follows',' return {trunk',
 '535d051f76319a6ed5bcad997267f2ebd58ca595c4861c5fe13aca4917fab6fd',
 ' scopeHerbs(scene,()=>plantRockShelves(scene,herbs,heightAt))\n')
scene=once(scene,'-.225,354,.17,.16,.225]',"-.225,354,.17,.16,.225,undefined,'slab']")
scene=once(scene,'.22,219,-.185,.19,.106,.137]',".22,219,-.185,.19,.106,.137,'wedge']")
scene="import {plantRockShelves} from '../../environment/rock-habitat.js'\n"+
 "import {capture as scopeHerbs} from '../../materials/batches.js'\n"+scene
let stream=once(brook,"import {facetedRock,writeRock} from './rock-planes.js'",
 "import {facetedRock} from './valley-facets.js'\nimport {writeValleyRock} from './valley-rocks.js'")
stream=once(stream,'[.898,.05,-.149,114]',"[.898,.05,-.149,114,'bank']")
stream=once(stream,'const [angle,tilt,pitch,shape]=plane||angles','const [angle,tilt,pitch,shape,profile]=plane||angles')
stream=once(stream,'const points=[],normals=[],tones=[],ids=[],stones=[]','const bedding=[],points=[],normals=[],tones=[],ids=[],stones=[]')
stream=once(stream,'const vertex=(x,y,z,tone,lichen)=>','const vertex=(x,y,z,tone,lichen,moss)=>')
stream=once(stream,'tones.push(tone,y-section(z).y,lichen)','tones.push(tone,y-section(z).y,lichen,moss)')
stream=once(stream,`  ),true)
  writeRock(faces,ids,({p,local},normal)=>{
   normals.push(normal.x,normal.y,normal.z)
   return vertex(p.x,p.y,p.z,tint+.101+.451*local.y,lichen*local.y)
  })`,`  ),true,profile)
  const radius=Math.sqrt(w*d)
  writeValleyRock(faces,ids,(p,normal,ink,moss,crest,grain,local)=>{
   normals.push(normal.x,normal.y,normal.z)
   bedding.push(local.x,local.y,local.z,radius)
   return vertex(p.x,p.y,p.z,tint+.101+.451*local.y,lichen*local.y,moss*(.5+.5*crest))
  },{seed:shape,cover:lichen,radius,clearance:p=>p.y-section(p.z).y})`)
stream=once(stream," g.setAttribute('tint',new T.Float32BufferAttribute(tones,3))",
 " g.setAttribute('bedding',new T.Float32BufferAttribute(bedding,4))\n g.setAttribute('tint',new T.Float32BufferAttribute(tones,4))")
let shader=section(paint,'export function shalePaint','export function brookPaint',
 'ab9368c677f2b648c07fa33e86ed3bab50b384264ea56c547b8205038509471d',
 'export function shalePaint(){return slatePaint(true)}\n\n')
shader=once(shader,`import {stone,paintStop,meadowGreen} from '../materials/creek-palette.js'
import {valleyLight} from '../materials/valley.js'
import {pigmentAtlas,rockGLSL} from '../materials/gouache.js'

// Both surfaces use the same stable four-channel brush wash. The palette
// is specified in display pigments before lighting and output conversion.`,
 "import {slatePaint} from '../materials/slate.js'\n")
for(const [i,source] of [bridge,scene,stream,shader].entries()){
 if(apply)writeFileSync(paths[i],source)
 console.log(apply?'已接入':'可接入',paths[i])
}
