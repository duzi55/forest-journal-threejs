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
 let initial
 window.snow={
  roof(){
   const house=scene.getObjectByName('snow-farm')
   if(!house?.userData.solidOccluder||house.material.transparent)throw Error('missing opaque roof')
   house.updateWorldMatrix(true,false)
   const ray=new T.Raycaster(),down=new T.Vector3(0,-1,0)
   const paint=house.geometry.attributes.paint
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
  weather(){
   const eye=walk.update(0),cloud=farSky.scene.children.find(o=>o.userData.recipe?.id==='sky.fractus')
   wind.value=.4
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
 await page.evaluate(()=>window.snow.weather())
 assert.deepEqual(errors,[])
 console.log('Snow lane passed')
}finally{await browser.close()}
