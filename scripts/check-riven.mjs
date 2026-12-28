import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {options} from './options.mjs'

// Run from the project root. The tilted floor also exercises the ground
// offsets stored on the duplicate vertices of the split end grain.
async function inspect({T,rivenStump,light,setHour,setSunDirection,treeShadows,disposeObject},bench){
 const check=(ok,reason)=>{if(!ok)throw Error(reason)}
 const V=(...a)=>new T.Vector3(...a)
 const heightAt=(x,z)=>.08*x-.038*z+.14*Math.sin(x+z*.3)
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1.6,.04,260)
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 const info=renderer.info,gl=renderer.getContext(),shadows=treeShadows(renderer)
 info.autoReset=false
 renderer.setSize(320,200)
 light.canvasHeight.value=200
 light.enabledForest.value=1
 setHour(9)
 const pixels=()=>{const data=new Uint8Array(320*200*4)
  gl.readPixels(0,0,320,200,gl.RGBA,gl.UNSIGNED_BYTE,data)
  check(gl.getError()===gl.NO_ERROR&&!gl.isContextLost(),'WebGL readback')
  return data
 }
 const difference=(a,b)=>{
  let sum=0
  for(let i=0;i<a.length;i++)if(i%4!==3)sum+=Math.abs(a[i]-b[i])
  return sum/(320*200*3)
 }
 function point(angle){
  camera.position.set(43*Math.sin(angle),7.6,43*Math.cos(angle))
  camera.lookAt(0,10,0)
 }
 const attach=()=>shadows.attach(scene,72,{center:[0,10,0],resolution:512})
 const start=performance.now()
 const root=rivenStump({heightAt}),mesh=root.children[0]
 const {geometry,material}=mesh
 scene.add(root)
 point(-.23);attach()
 info.reset();shadows.update()
 const shadow={calls:info.render.calls,faces:info.render.triangles}
 info.reset()
 renderer.render(scene,camera)
 const dawn=pixels()
 const coldMs=Math.round(performance.now()-start)
 const main={calls:info.render.calls,faces:info.render.triangles}
 const tips=root.children[1],strokeCount=tips.geometry.instanceCount
 check(main.calls===2&&shadow.calls===1&&main.faces===shadow.faces+2*strokeCount,'Solid wood, brush tips and single caster')
 tips.visible=false
 renderer.render(scene,camera)
 const tipDelta=difference(dawn,pixels())
 check(tipDelta>.002,'Brush tips missing')
 tips.visible=true
 const lights=[]
 for(const dir of [[-1,.69,0],[1,.69,0],[0,.69,1],[0,.69,-1],[0,1,0],null]){
  setSunDirection(dir?V(...dir):null)
  info.reset();shadows.update()
  check(info.render.calls===1,'Moving the sun did not invalidate the shadow')
  shadows.update()
  check(info.render.calls===1,'Stationary shadow was redrawn')
  renderer.render(scene,camera)
  check(mesh.geometry===geometry&&mesh.material===material,'Relight recreated the wood')
  const frame=pixels()
  if(dir){
   check(difference(frame,dawn)>.15&&lights.every(prev=>difference(frame,prev)>.15),'Repeated lighting')
   lights.push(frame)
  }else check(difference(frame,dawn)<.02,'09:00 light did not return')
 }
 const report={main,shadow,strokeCount,tipDelta,coldMs,lighting:lights.length,cases:0}
 if(bench){
  const next=()=>new Promise(requestAnimationFrame)
  const percentile=(values,f)=>values.slice().sort((a,b)=>a-b)[Math.ceil(values.length*f)-1]
  const longTasks=[]
  const observer=new PerformanceObserver(list=>{for(const task of list.getEntries())longTasks.push(task.duration)})
  observer.observe({type:'longtask'})
  // A detached canvas need not present at a browser refresh. Read one
  // pixel so the queue cannot grow behind an apparently fast rAF stream.
  const probe=new Uint8Array(4)
  function paint(time,relight){
   const a=time*.00026
   if(relight)setSunDirection(V(Math.cos(a),.71,Math.sin(a)))
   else point(a-.23)
   shadows.update();renderer.render(scene,camera)
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,probe)
  }
  const runs=[]
  let last=await next(),begin=last
  while(last-begin<5000){paint(last-begin,false);last=await next()}
  for(const relight of [false,true])for(let k=0;k<3;k++){
   longTasks.length=0
   observer.takeRecords()
   console.info('riven-bench',relight?'sun':'orbit',k+1)
   point(-.23)
   const first=performance.now()
   paint(100,relight)
   pixels()
   const feedback=performance.now()-first
   const intervals=[]
   begin=last=await next()
   while(last-begin<30000){
    paint(last-begin,relight)
    const t=await next()
    intervals.push(t-last)
    last=t
   }
   for(const task of observer.takeRecords())longTasks.push(task.duration)
   runs.push({mode:relight?'sun':'orbit',fps:1000*intervals.length/(last-begin),
    p50:percentile(intervals,.5),p95:percentile(intervals,.95),max:Math.max(...intervals),
    inputToReadback:feedback,longTasks:longTasks.length,maxTask:Math.max(0,...longTasks)})
  }
  observer.disconnect();setSunDirection(null)
  report.runs=runs
 }
 // Read back the actual pigment before lighting. A fixed seed only
 // guarantees stable positions, not that light has stayed out of the paint.
 point(-.23)
 for(const child of root.children){
  const m=child.material
  for(const key of ['beam','sky','crownMap','sunView'])
   check(m.uniforms[key]===light[key],'Private light '+key)
  m.defines.INSPECT_ALBEDO=1
  m.needsUpdate=true
 }
 let pigment,drift=0
 for(const direction of [[-1,.69,0],[1,.69,0],[0,.69,1],[0,.69,-1],[0,1,0]]){
  setSunDirection(V(...direction))
  shadows.update()
  renderer.render(scene,camera)
  const raw=pixels()
  if(!pigment)pigment=raw
  for(let i=0;i<raw.length;i++)drift=Math.max(drift,Math.abs(raw[i]-pigment[i]))
 }
 check(drift===0&&difference(pigment,dawn)>.25,'Light baked into pigment or pigment debug missing')
 report.albedoMaxDelta=drift
 setSunDirection()
 const a=V(),b=V(),c=V()
 const ray=new T.Raycaster(V(0,37,0),V(0,-1,0))
 for(const variant of ['hero','snag','log'])for(const seed of [4711,0,278,432,984,17274]){
  let count=Infinity
  for(const detail of [1,.51,.38]){
   const object=rivenStump({heightAt,variant,seed,detail})
   const part=object.children[0],g=part.geometry,indices=g.index.array
   check(part.userData.solidOccluder&&part.userData.treePart==='trunk','Missing solid wood')
   check(indices.length<count&&indices.length%3===0,'Detail levels')
   count=indices.length
   const {position:p,wood,normal,growth,flow}=g.attributes
   for(const attr of Object.values(g.attributes)){
    check(attr.count===p.count&&attr.array.every(Number.isFinite),'Invalid vertex data')
   }
   for(let i=0;i<p.count;i++){
    a.fromBufferAttribute(p,i)
    check(Math.abs(a.y-wood.getX(i)-heightAt(a.x,a.z))<.0001,'Offset from sloping terrain')
    for(const attr of [normal,growth,flow])check(Math.abs(a.fromBufferAttribute(attr,i).length()-1)<.001,'Normal length')
   }
   for(let i=0;i<indices.length;i+=3){
    a.fromBufferAttribute(p,indices[i]);b.fromBufferAttribute(p,indices[i+1]);c.fromBufferAttribute(p,indices[i+2])
    check(b.sub(a).cross(c.sub(a)).lengthSq()>1e-16,'Invalid index or degenerate face')
   }
   if(variant==='log'){
    // Cut through the bearing length, excluding the projecting splinters.
    for(const x of [-3,0,3]){
     let bottom=Infinity,top=-Infinity
     for(let i=0;i<indices.length;i+=3)for(let k=0;k<3;k++){
      const a=indices[i+k],b=indices[i+(k+1)%3]
      const dx=p.getX(b)-p.getX(a)
      if(!dx)continue
      const t=(x-p.getX(a))/dx
      if(t<0||t>1)continue
      const height=(1-t)*wood.getX(a)+t*wood.getX(b)
      bottom=Math.min(bottom,height)
      top=Math.max(top,height)
     }
     check(bottom<.05&&top>.1,'Floating or buried log '+[seed,detail,x,bottom,top])
    }
   }
   const relief=part.material.uniforms.paintAtlas?.value
   if(variant==='hero'){
    const [solid,strokes]=object.children
    check(relief?.source===material.uniforms.paintAtlas.value.source&&relief!==material.uniforms.paintAtlas.value,
     'Stroke relief should be cached across trees with independent lifetimes')
    check(relief.source===strokes.material.uniforms.paintAtlas.value.source&&relief.generateMipmaps&&
     relief.wrapS===T.RepeatWrapping&&relief.wrapT===T.RepeatWrapping,'Unfiltered or mismatched fibre strokes')
    const brushes=strokes.geometry,attrs=brushes.attributes
    check(brushes.isInstancedBufferGeometry&&brushes.instanceCount>0&&!strokes.userData.solidOccluder,'Dry brush batch')
    check(solid.material.uniforms.ink.value.source===strokes.material.uniforms.ink.value.source,'Different pigment for tips')
    for(const attr of Object.values(attrs)){
     if(!attr.isInstancedBufferAttribute)continue
     check(attr.count===brushes.instanceCount&&attr.array.every(Number.isFinite),'Invalid stroke data')
    }
    const box=brushes.boundingBox.clone().expandByScalar(.00001)
    const corner=V(),origin=V()
    for(let i=0;i<brushes.instanceCount;i++){
     const tile=attrs.splash.getZ(i)
     check(tile===Math.floor(tile)&&tile>=0&&tile<16,'Brush index')
     const width=a.fromBufferAttribute(attrs.U,i).length()
     const span=b.fromBufferAttribute(attrs.V,i).length()
     origin.fromBufferAttribute(attrs.origin,i)
     for(const u of [-.5,.5])for(const v of [-.5,.5]){
      corner.copy(origin).addScaledVector(a,u).addScaledVector(b,v)
      check(box.containsPoint(corner),'Tip outside the view bounds')
     }
     check(width>.005&&span>.005&&a.cross(b).length()>width*span*.77,'Collapsed brush')
    }
    const hit=ray.intersectObject(part)[0]
    check(hit&&hit.point.y>4&&hit.point.y<7,'Hollow is sealed or bottomless')
    if(seed===4711&&detail===1){
     const ref=geometry.attributes.position.array
     check(ref.length===p.array.length&&p.array.every((v,i)=>v===ref[i]),'Unstable seed')
    }
   }else check(!relief,'Distant wood should not load hero strokes')
   const map=part.material.uniforms.ink.value,shared=material.uniforms.ink.value
   check(map!==shared&&map.source===shared.source,'Independent lifetime and shared ink')
   disposeObject(object);report.cases++
  }
 }
 let freed=0
 for(const part of root.children)part.material.uniforms.paintAtlas.value.addEventListener('dispose',()=>freed++)
 shadows.attach(null);disposeObject(root)
 check(freed===2,'Unreleased stroke atlas on solid wood or brush tips')
 const samples=[]
 for(let i=0;i<20;i++){
  const object=rivenStump({variant:['hero','snag','log'][i%3],seed:214+i,detail:.51})
  scene.add(object);attach();shadows.update();renderer.render(scene,camera)
  shadows.attach(null);disposeObject(object)
  samples.push({...info.memory})
 }
 check(samples.every(s=>s.geometries===0&&s.textures===samples[0].textures),'Resource leak on reopen')
 shadows.dispose()
 report.unloaded={...info.memory}
 check(info.memory.geometries===0&&info.memory.textures<=1,'Unreleased resources')
 renderer.dispose()
 return report
}

const result=await build({...options,stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {rivenStump} from './library/models/riven-stump.js'
 import {light,setHour,setSunDirection} from './src/lighting/light.js'
 import {treeShadows} from './src/lighting/shadows.js'
 import {disposeObject} from './src/core/resources.js'
 window.checkRiven=bench=> (${inspect})({T,rivenStump,light,setHour,setSunDirection,treeShadows,disposeObject},bench)
`}})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const errors=[]
 const page=await browser.newPage({offline:true})
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',msg=>{
  if(msg.type()==='error')errors.push(msg.text().slice(0,500))
  if(msg.text().startsWith('riven-bench '))console.error(msg.text())
 })
 await page.addScriptTag({content:result.outputFiles[0].text})
 const report=await page.evaluate(bench=>window.checkRiven(bench),process.argv.includes('--bench'))
 assert.deepEqual(errors,[])
 console.log(JSON.stringify(report,null,2))
}finally{await browser.close()}
