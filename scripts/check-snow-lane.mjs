// Run the actual player with a stationary sun and stopped wind. Check the
// walk, the camera hand-off and the same snow mesh in five light directions.
import {strict as assert} from 'node:assert'
import {existsSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {options} from './options.mjs'
import {testPlayer} from './test-scenes.mjs'
import {renderSceneHTML} from './scene-template.mjs'

const bundle=await build({...options,stdin:testPlayer(`
 import {setSunDirection,setHour} from '../lighting/light.js'
 import {wing} from '../../library/models/hamlet/snow-farm.js'
 import {trackX} from '../environment/snow-track.js'
 import {snowTree,snowFarm} from '../../library/scenes.js'
 const ground=scene.getObjectByName('积雪车辙'),original=ground.geometry
 const objects=scene.children.slice(),floor=plans['snow-lane'].floorY
 const wood=scene.children.find(o=>o.userData.recipe?.id===snowTree.id)
 const block=view.flight.blocked
 renderer.info.autoReset=false
 wind.value=0
 setHour(9)
 const flakes=scene.getObjectByName('雪野 · 飘雪')
 let initial
 function captureView(){
  drawScene(performance.now())
  const pixels=new Uint8Array(canvas.width*canvas.height*4)
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  return pixels
 }
 window.snow={
  roof(){
   const house=scene.getObjectByName('snow-farm')
   if(!house?.userData.solidOccluder||house.material.transparent)throw Error('missing opaque roof')
   house.updateWorldMatrix(true,false)
   const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
   const paint=house.geometry.attributes.paint
   const {bed,bounds}=flakes.material.uniforms
   const {width,height,data}=bed.value.image,domain=bounds.value
   let samples=0
   // Include the eaves on both sides and all four corners. Each column
   // must hit the painted cap, followed by the structural timber deck.
   function through(x,z){
    ray.set(house.localToWorld(new T.Vector3(x,9,z)),down)
    const hits=ray.intersectObject(house,false)
    if(!hits.length||paint.getW(hits[0].face.a)!==0||
       !hits.some(h=>h.distance-hits[0].distance>.14&&paint.getW(h.face.a)===2/255)){
     throw Error('open roof at '+x+','+z)
    }
    const u=Math.floor((ray.ray.origin.x-domain.x)*domain.z*width)
    const v=Math.floor((ray.ray.origin.z-domain.y)*domain.w*height)
    if(data[(v*width+u)*4]<hits[0].point.y-.31)throw Error('snow through roof '+x+','+z)
    samples++
    return hits[0].distance
   }
   for(const z of [-7.81,-7.1,-5.3,-3,0,3,5.3,7.1,7.81]){
    for(const x of [-3.04,-2.4,-1.2,-.05,.05,1.2,2.4,3.04])through(x,z)
   }
   // The shorter roof must extend *across* the space beside the main
   // gable. A freestanding narrow shed would leave these rays open.
   for(const dz of [-2.41,-1.61,-.84,-.05,.05,.84,1.61,2.41]){
    for(const x of [-5.61,-5.1,-4.7,-4.1,-3.6,-3.24,-3.08,-2.82,-2.3]){
     through(x,wing.z+dz)
    }
   }
   const wingCentre=house.localToWorld(new T.Vector3(-4.2,1,wing.z))
   if(!block(wingCentre.x,wingCentre.z,wingCentre.y))throw Error('missing wing collision')
   return samples
  },
  volume(){
   // Read actual triangles, with material and lighting out of play.
   // The cut bank and the rut must belong to the same walkable surface.
   if(!ground.userData.solidOccluder||ground.children.length)throw Error('snow mesh')
   const depth=[],rise=[],width=[]
   for(let k=0;k<150;k++){
    const z=-3-k*.06,x=trackX(z)
    for(const s of [-1,1]){
     const track=floor(x+s*.53,z)
     depth.push(floor(x,z)-track)
     let top=0,run=0
     for(let j=0;j<37;j++){
      const u=.63+.019*j
      const h=floor(x+s*u,z)-track
      if(h>top){top=h;run=u}
     }
     rise.push(top)
     width.push(run)
    }
   }
   const range=values=>[Math.min(...values),Math.max(...values)]
   const [low,high]=range(rise),[a,b]=range(width)
   if(!(Math.min(...depth)>.015&&high>.19&&high-low>.083&&b-a>.125))throw Error('snow cross section')
   return {depth:range(depth),rise:[low,high],crest:[a,b]}
  },
  route(){
   let last
   for(let k=0;k<=410;k++){
    walk.seek(k/410,{yaw:0,pitch:0})
    const {position:p}=walk.update(0)
    if(block(p.x,p.z,p.y)||Math.abs(p.y-floor(p.x,p.z)-1.47)>.049)throw Error('walk at '+k)
    if(last&&p.distanceTo(last)>.115)throw Error('step at '+k)
    last=p.clone()
   }
   const {position}=original.attributes
   for(let i=0;i<position.count;i+=107){
    const y=floor(position.getX(i),position.getZ(i))
    if(Math.abs(y-position.getY(i))>.0001)throw Error('snow sample '+i)
   }
   for(const z of [-4,-6,-9,-16,-23]){
    const x=trackX(z)
    for(const s of [-1,1]){
     if(floor(x+s*.53,z)>floor(x,z)-.021)throw Error('track '+z)
    }
   }
   for(const {x,z} of [snowTree,snowFarm]){
    if(!block(x,z,floor(x,z)+1.47))throw Error('missing collision')
   }
   if(wood.children[0].children.find(o=>o.userData.treePart==='crown').visible)throw Error('winter leaves')
  },
  eaves(){
   // Walk up to the painted wing. Its raised bristles must survive a
   // close camera and be visible independently of the base texture.
   const groups=[]
   scene.traverse(o=>{if(o.material?.defines?.IMPASTO&&o.material.defines.SNOW_LIGHT)groups.push(o)})
   if(!groups.length||groups.some(o=>o.material.defines.WALKABLE_WALLS))throw Error('missing close impasto')
   const lengths={snow:0,oak:0}
   for(const {geometry:g} of groups){
    const {U,paint}=g.attributes,v=new T.Vector3()
    for(let i=0;i<g.instanceCount;i++){
     const span=v.fromBufferAttribute(U,i).length()
     if(paint.getW(i)===0&&span>.3)lengths.snow++
     if(paint.getW(i)===2/255&&span>.14)lengths.oak++
    }
   }
   if(!lengths.snow||!lengths.oak)throw Error('lost broad roof or timber strokes')
   setFlight(true,walk.update(0))
   flight.eye.position.set(-1.7,1.6,-45.75)
   flight.eye.rotation.set(.35,-.05,0,'YXZ')
   const before=captureView()
   for(const o of groups)o.visible=false
   const after=captureView()
   for(const o of groups)o.visible=true
   setFlight(false)
   let touched=0
   for(let i=0;i<before.length;i+=4)if(Math.abs(before[i]-after[i])>4)touched++
   return touched*4/before.length
  },
  treeShadow(){
   // Freeze the view at the door. Subtract a render with just the
   // maple caster disabled so dry paint isn't mistaken for shadow aliasing.
   setFlight(true,walk.update(0))
   flight.eye.position.set(-4.62,1.6,-42.4)
   flight.eye.rotation.set(.11,-1.01,0,'YXZ')
   flight.eye.fov=32.5
   const casters=[]
   wood.traverse(o=>{
    if(o.userData.treePart==='wood'||o.name==='枝头积雪')casters.push(o)
   })
   function isolate(z){
    setSunDirection(new T.Vector3(-.88,.492,z))
    const on=captureView()
    for(const o of casters)o.userData.shadowSource=false
    const off=captureView()
    for(const o of casters)o.userData.shadowSource=undefined
    const delta=new Int16Array(on.length/4)
    for(let i=0;i<delta.length;i++)delta[i]=off[i*4]-on[i*4]
    return delta
   }
   const mask=isolate(.36),moved=isolate(.44)
   setFlight(false)
   setSunDirection(null)
   // Preserve a main limb and a graded penumbra. Count high-contrast
   // single-pixel jumps relative to the image area covered by the tree.
   let dark=0,half=0,steps=0,travel=0
   const w=canvas.width
   for(let i=w;i<mask.length;i++){
    const v=mask[i]
    if(v>62)dark++
    if(v>12&&v<58)half++
    if(Math.abs(v-mask[i-w])>42||i%w&&Math.abs(v-mask[i-1])>42)steps++
    if(Math.abs(v-moved[i])>32)travel++
   }
   return {dark:dark/mask.length,half:half/mask.length,steps:steps/mask.length,travel:travel/mask.length}
  },
  pigment(){
   // Keep the actual mesh, normals, sun and pressure channel. Neutralise
   // only the painted pigment to catch a shader that reads relief alone.
   const map=ground.material.uniforms.slopeInk.value
   const {width,height}=map.image,ctx=map.image.getContext('2d')
   const original=ctx.getImageData(0,0,width,height)
   const neutral=ctx.getImageData(0,0,width,height)
   for(let i=1;i<neutral.data.length;i+=4)neutral.data[i]=128
   ctx.putImageData(neutral,0,0)
   map.needsUpdate=true
   try{return this.draw(0).change}
   finally{ctx.putImageData(original,0,0);map.needsUpdate=true}
  },
  snowfall(){
   const count=()=>flakes.visible?flakes.geometry.instanceCount:0
   if(count()!==0||weather.choice!==0)throw Error('initial weather')
   const set=(t,n)=>{weather.set(t,n);weather.update(t)}
   set(0,1)
   weather.update(1.2)
   const mid=count()
   if(!(mid>0&&mid<5750))throw Error('snow transition')
   set(1.2,2)
   if(count()!==mid)throw Error('interrupted snow')
   weather.update(4)
   if(count()!==22300||weather.squall.value!==1)throw Error('storm')
   const saved=weather.save(4)
   weather.seek(5,0)
   weather.update(5)
   if(count()||weather.squall.value)throw Error('clearing')
   weather.seek(6,saved.time)
   weather.update(6)
   if(count()!==22300)throw Error('restore weather')
   weather.seek(elapsed,0)
   weather.update(elapsed)
  },
  set(k){weather.seek(elapsed,k)},
  weather(){
   const eye=walk.update(0),cloud=farSky.scene.children.find(o=>o.userData.recipe?.id==='sky.fractus')
   wind.value=.4
   const paints=new Set()
   for(const o of farSky.scene.children){
    const spec=o.userData.recipe
    if(!spec?.id.startsWith('sky.'))continue
    const style=spec.params.cloudStyle,material=o.children[0].children[0].material
    if(!material.defines.SNOW_LIGHT||!!material.defines.THIN_VEIL!==(style===2)||
       material.uniforms.squall!==weather.squall)throw Error('winter cloud mismatch')
    paints.add(style)
   }
   if(!paints.has(1)||!paints.has(2))throw Error('missing cloud recipes')
   const a=cloud.position.clone()
   animateScene(elapsed+15,eye)
   const b=cloud.position.clone()
   wind.value=0
   animateScene(elapsed+30,eye)
   if(a.equals(b)||!cloud.position.equals(b))throw Error('cloud wind and stop')
  },
  draw(t,dir,free=false,cast=true,hour=9){
   if(flight.active)setFlight(false)
   walk.seek(t,{yaw:0,pitch:0})
   const cam=walk.update(0)
   if(free)setFlight(true,cam)
   setHour(hour)
   setSunDirection(dir?new T.Vector3(...dir):null)
   ground.userData.shadowSource=cast?undefined:false
   wood.traverse(o=>{if(o.userData.treePart==='wood')o.userData.shadowSource=cast?undefined:false})
   renderer.info.reset()
   const now=performance.now()
   drawScene(now)
   const pixels=new Uint8Array(canvas.width*canvas.height*4)
   gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   const ms=Math.round(performance.now()-now)
   if(gl.isContextLost()||gl.getError())throw Error('webgl')
   if(original!==ground.geometry||!objects.every(o=>scene.children.includes(o)))throw Error('rebuild')
   if(!initial)initial=pixels
   let change=0,bright=0,cold=0,lit=0
   const n=canvas.width*Math.floor(.454*canvas.height)
   for(let i=0;i<n*4;i+=4){
    const red=pixels[i],blue=pixels[i+2]
    if(Math.abs(initial[i]-red)>4)change++
    if(red>176&&red>blue+30)bright++
    if(blue>red+10)cold++
    lit+=red
   }
   const axis=light.beam.value.clone().multiplyScalar(1200).add(cam.position).project(cam)
   const {calls,triangles}=renderer.info.render
   return {x:(1+axis.x)/2,y:(1-axis.y)/2,change:change/n,bright:bright/n,cold:cold/n,red:lit/n,calls,triangles,ms}
  }
 }
`)})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:270,height:480},offline:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,640))})
 await page.setContent(renderSceneHTML({preset:'snow-lane'}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const draw=(...args)=>page.evaluate(a=>window.snow.draw(...a),args)
 console.log('opaque roof',await page.evaluate(()=>window.snow.roof()))
 console.log('relief',await page.evaluate(()=>window.snow.volume()))
 await page.evaluate(()=>window.snow.route())
 const first=await draw(0)
 console.log('entry',first)
 assert(Math.abs(first.x-.116)<.021&&Math.abs(first.y-.371)<.02,'sun position')
 assert(first.bright>.013&&first.cold>.34,'light on snow')
 const timings=[]
 for(const t of [.08,.26,.39,.51,.69,.87,1,.5,0]){
  const frame=await draw(t)
  if(!timings.length)console.log('warm frame',frame.calls,frame.triangles)
  timings.push(frame.ms)
  assert(t?frame.change>.19:frame.change<.001,'walk '+t)
 }
 console.log('walk + readback (ms)',timings)
 assert((await draw(0,null,true)).change<.003,'takeover')
 for(const dir of [[-1,.38,0],[1,.38,0],[0,.38,-1],[0,.38,1],[0,1,0]]){
  const frame=await draw(0,dir)
  console.log('sun',dir,frame.red,frame.change)
  assert(frame.change>.18)
 }
 assert((await draw(0,null,false,false)).change>.001,'shadow')
 assert((await draw(0,null,false,true,0)).red<first.red*.56,'night')
 assert((await draw(0)).change<.001,'restore')
 const paint=await page.evaluate(()=>window.snow.pigment())
 console.log('visible pigment',paint)
 assert(paint>.07,'brush pigment missing')
 await page.evaluate(()=>window.snow.snowfall())
 for(const k of [1,2,0]){
  await page.evaluate(k=>window.snow.set(k),k)
  const f=await draw(0)
  console.log('weather',k,f.calls,f.triangles,f.change)
  assert(k?f.change>.26:f.change<.001,'snow '+k)
 }
 const strokes=await page.evaluate(()=>window.snow.eaves())
 console.log('close bristles',strokes)
 assert(strokes>.03,'paint below eaves')
 const tree=await page.evaluate(()=>window.snow.treeShadow())
 console.log('tree shadow',tree)
 assert(tree.dark>.02&&tree.half>.03&&tree.travel>.05,'missing or fixed tree shadow')
 assert(tree.steps<.04,'stepped tree shadow')
 await page.evaluate(()=>window.snow.weather())
 assert.deepEqual(errors,[])
 console.log('Snow lane passed')
}finally{await browser.close()}
