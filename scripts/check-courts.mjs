// Test the real player in memory. Read pixels before the browser swaps its
// back buffer and keep the wind, sun, camera and clock fixed while scrubbing.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {options} from './options.mjs'
import {testPlayer} from './test-scenes.mjs'
import {renderSceneHTML} from './scene-template.mjs'

const bundle=await build({...options,stdin:testPlayer(`
 import {sampleTake} from '../camera/take.js'
 import {jadeTree} from '../../library/scenes.js'

 const passes=[],submit=renderer.render.bind(renderer)
 let shadowWorld
 renderer.render=(world,eye)=>{
  const target=renderer.getRenderTarget()
  submit(world,eye)
  const {calls,triangles}=renderer.info.render
  const pass=target?.depthTexture===light.crownMap.value&&target?'shadow':
   !target&&world===scene?'main':'unexpected'
  if(pass==='shadow')shadowWorld=world
  passes.push({pass,calls,triangles})
 }
 const expect=(ok,note)=>{if(!ok)throw Error(mode+' / '+note)}
 function input(id,value){
  const el=$(id)
  el.value=value
  el.dispatchEvent(new Event('input'))
 }
 function courtFrame(render=()=>drawScene(performance.now())){
  passes.length=0
  const pixels=new Uint8Array(canvas.width*canvas.height*4)
  const start=performance.now()
  render()
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  const ms=performance.now()-start
  expect(!gl.isContextLost()&&!gl.getError(),'WebGL readback')
  expect(passes.at(-1)?.pass==='main'&&(passes.length===1||
   passes.length===2&&passes[0].pass==='shadow'),'extra pass '+JSON.stringify(passes))
  return {pixels,ms,main:passes.at(-1),shadow:passes.length===2?passes[0]:null}
 }
 function changed(a,b){
  let count=0
  for(let k=0;k<a.pixels.length;k+=4){
   if(Math.abs(a.pixels[k]-b.pixels[k])+Math.abs(a.pixels[k+1]-b.pixels[k+1])+
    Math.abs(a.pixels[k+2]-b.pixels[k+2])>12)count++
  }
  return count
 }
 function same(a,b,note){
  expect(a.pixels.every((v,i)=>v===b.pixels[i]),note)
 }
 function without(parts){
  for(const o of parts)o.visible=false
  const sample=courtFrame()
  for(const o of parts)o.visible=true
  return sample
 }
 function noCrownShadow(crowns){
  for(const c of crowns)c.userData.shadowSource=false
  const sample=courtFrame()
  for(const c of crowns)delete c.userData.shadowSource
  expect(sample.shadow,'no update when removing shadow casters')
  return sample
 }

 // Cast through the entire masonry, not just the moving boards. A leftover
 // wall behind the gate would let the camera slider pass through solid stone.
 function gateTrip(){
  const leaves=['左扇','右扇'].map(name=>scene.getObjectByName(name))
  const houses=[]
  scene.traverse(o=>{if(o.userData.recipe?.id.startsWith('house.'))houses.push(o)})
  function hit(x,y,d=-1){
   const ray=new T.Raycaster(new T.Vector3(x,y,d<0?-9.5:-14),new T.Vector3(0,0,d),0,4.5)
   return ray.intersectObjects(houses)[0]?.object
  }
  function door(){
   for(const [i,leaf] of leaves.entries()){
    const proxy=shadowWorld.children.find(o=>o.userData.source===leaf)
    expect(proxy?.visible&&proxy.geometry===leaf.userData.draft&&
     proxy.matrixWorld.equals(leaf.matrixWorld),'stale gate shadow '+i)
   }
   const [left,right]=leaves.map(o=>o.parent.rotation.y)
   expect(left===-right,'door panels out of sync')
   return left
  }
  function visit(value,moving){
   input('distance',value)
   const frame=courtFrame()
   expect(!!frame.shadow===moving,'gate shadow invalidation at '+value)
   return frame
  }
  expect(door()===0&&leaves.every((o,i)=>hit(i ? .31 : -.31,1.68)===o),'unsealed entrance')
  const half=visit(590,true),angle=door()
  expect(angle>0&&angle<Math.PI/2,'no partial opening')
  visit(660,true)
  expect(Math.abs(shown.position.z+11)<.35&&Math.abs(shown.position.y-2.17)<.03,'missed the raised sill')
  expect(door()===Math.PI/2,'door obstructs crossing')
  let rays=0
  for(const x of [-.42,0,.42])for(const y of [.66,1.68,2.64])for(const d of [-1,1]){
   expect(!hit(x,y,d),'blocked doorway at '+[x,y,d])
   rays++
  }
  // Reverse which surface wins equal depth. A second coplanar rectangle
  // over the gate used to pass all collision and static return checks.
  const reversed=[]
  for(const root of houses){
   const {id}=root.userData.recipe
   if(!['house.lime-wall','house.courtyard-gate','house.lane-paving'].includes(id))continue
   root.traverse(o=>{if(o.isGroup||o.isMesh)reversed.push([o,o.renderOrder])})
  }
  let orderPixels=0
  for(const t of [525,609,618,653,688]){
   let first
   input('distance',t)
   const pose=walk.update(0)
   const rear=t===688
   if(rear){
    setFlight(true,pose)
    flight.eye.rotation.set(0,Math.PI,0)
    flight.eye.position.z=-14.1
   }
   // Check the real draw order while the gate updates its shadow, then
   // compare the two forced orders against the same cached depth map.
   const actual=courtFrame()
   same(actual,courtFrame(),'unstable lighting or geometry on approach '+t)
   for(const dir of [1,-1]){
    for(const [i,[o]] of reversed.entries())o.renderOrder=dir*(i+1)
    const frame=courtFrame()
    if(dir===1)first=frame
    else orderPixels+=changed(first,frame)
   }
   for(const [o,order] of reversed)o.renderOrder=order
   if(rear)setFlight(false)
  }
  expect(orderPixels<6,'unstable surface order near door '+orderPixels)
  const yard=visit(1000,false)
  expect(shown.position.z< -19&&door()===Math.PI/2,'did not reach the white lane')
  same(half,visit(590,true),'return to partially open gate')
  expect(door()===angle,'wrong return angle')
  visit(0,true)
  expect(door()===0&&hit(.31,1.68)===leaves[1],'gate failed to close')
  return {rays,orderPixels,halfDegrees:Math.round(angle*180/Math.PI),yard:yard.main}
 }
 const clear=({x,y,z})=>!view.flight.blocked(x,z,y)
 function advance(code,n){
  flight.key(new KeyboardEvent('keydown',{code}))
  for(let i=0;i<n;i++){
   const {eye}=flight.update(.1)
   animateScene?.(elapsed,eye)
   expect(clear(eye.position),'entered a solid using '+code)
   if(eye.position.z< -10.65)expect(scene.getObjectByName('左扇').parent.rotation.y===Math.PI/2,
    'door closed on free camera')
  }
  flight.stop()
 }
 function flyThrough(p){
  // Press into the right jamb and lintel from the alley, then step back
  // and cross in both directions without teleporting through the doorway.
  for(const [x,y] of [[.77,2.06],[0,3.34]]){
   p.set(x,y,-10.45)
   advance('KeyW',9)
   expect(p.z> -10.9,'passed through a jamb or lintel')
  }
  p.set(0,1.68,-7.4)
  advance('KeyW',44)
  expect(p.z< -13.5&&Math.abs(p.y-2.17)<.001,'free camera failed to climb into the yard')
  advance('KeyS',44)
  expect(Math.abs(p.z+7.4)<.001&&Math.abs(p.y-1.68)<.001,'free camera failed to return')
 }
 function walkAndTurn(home,tree){
  for(let i=0;i<=200;i++){
   input('distance',5*i)
   expect(clear(walk.update(0).position),'blocked path at '+i/200)
  }
  expect(changed(home,courtFrame())>1000,'walk made no progress')
  input('distance',0)
  same(home,courtFrame(),'walk did not return')
  const gate=gateTrip()
  setFlight(true)
  const drag={pointerId:1,clientX:120,clientY:150}
  flight.start(drag)
  flight.drag({...drag,clientX:156,clientY:132})
  flight.end(drag)
  expect(changed(home,courtFrame())>1000,'free camera did not rotate')
  // Strafe directly into the planted trunk at eye level.
  const p=flight.eye.position
  p.set(tree.x-.86,1.68,tree.z)
  flight.eye.rotation.set(0,0,0)
  advance('KeyD',14)
  expect(p.x>tree.x-.7&&p.x<tree.x,'missed the trunk')
  flyThrough(p)
  setFlight(false)
  same(home,courtFrame(),'camera moved on return')
  return gate
 }

 window.checkCourt=()=>{
  paused=true
  input('wind',0)
  const home=courtFrame(),tree=jadeTree
  expect(walk.active&&home.shadow&&!$('forestYear').hidden,'missing route, shadow or year control')
  expect(seasons.querySelector(':checked').value==='spring'&&seasonPaint.selected==='spring','wrong default')
  const meshes=[],crowns=[],wood=[],litter=[],release=new Set()
  scene.traverse(o=>{
   if(!o.isMesh)return
   meshes.push([o,o.geometry,o.material])
   for(const x of [o.geometry,o.material,o.customDepthMaterial,o.userData.draft,
    o.material.uniforms?.brush?.value,o.material.uniforms?.paintAtlas?.value])if(x)release.add(x)
   if(o.userData.treePart==='wood')wood.push(o)
   if(o.userData.treePart==='crown'){
    crowns.push(o)
    const year=o.material.uniforms.woodlandYear
    expect(o.geometry.attributes.flush&&year&&o.customDepthMaterial?.uniforms.woodlandYear===year,
     'colour and depth must follow the same season')
   }
   if(o.userData.courtLitter)litter.push(o)
  })
  expect(crowns.length&&wood.length&&litter.length,'missing maple, wood or litter')
  const memory=JSON.stringify(renderer.info.memory),timing=[]
  function seek(t){
   input('yearTime',Math.round(t*1000))
   const sample=courtFrame()
   expect(seasonPaint.position===t&&sample.shadow,'year slider or solar depth at '+t)
   expect(meshes.every(([o,g,m])=>o.geometry===g&&o.material===m&&scene.getObjectById(o.id)===o),
    'model replaced at '+t)
   expect(JSON.stringify(renderer.info.memory)===memory,'GPU allocations at '+t)
   timing.push(Math.round(sample.ms))
   return sample
  }

  const spring=seek(0),summer=seek(1),autumn=seek(2)
  same(home,spring,'default season pigments')
  expect(changed(spring,summer)>100&&changed(summer,autumn)>100,'lost seasonal colour')
  const shadowPixels=changed(autumn,noCrownShadow(crowns))
  expect(shadowPixels>10,'no autumn leaf shadows')
  const fall=seek(2.4)
  expect(seasonPaint.phase==='shedding','missing autumn transition')
  const winter=seek(3)
  same(winter,without(crowns),'winter canopy still present')
  expect(changed(winter,without(wood))>100,'winter trunk missing')
  expect(changed(winter,without(litter))>5,'winter litter missing')
  same(winter,noCrownShadow(crowns),'bare branches carry a crown shadow')
  const bud=seek(3.5)
  expect(seasonPaint.phase==='budding'&&changed(bud,spring)>100&&changed(bud,winter)>100,
   'no spring transition')
  same(spring,seek(4),'annual loop does not close')
  same(fall,seek(2.4),'reverse scrub changed the fall')
  expect(changed(fall,autumn)>100&&changed(fall,winter)>100,'no partial shedding')
  const cached=courtFrame()
  expect(!cached.shadow,'stationary frame rebuilt the shadow map')
  same(fall,cached,'stationary frame changed')

  const take=groveSceneCapture({renderer,camera:shown,animate:animateScene,lamps,shadows,
   elapsed,paused,seasonPaint})
  const pose=sampleTake({motion:'still',sun:'keep',duration:4,seasonMode:'year',seasonFrom:'spring'},1)
  const recorded=courtFrame(()=>take.render(pose,canvas.width,canvas.height))
  expect(recorded.shadow&&changed(recorded,winter)<10,'recorder did not reach winter')
  take.restore()
  same(fall,courtFrame(),'recording changed interactive season or lighting')
  const back=seek(0)
  same(home,back,'lost initial season')
  const gate=walkAndTurn(home,tree)
  for(const x of release)x.addEventListener('dispose',()=>release.delete(x))
  loadScene('trees')
  expect(!release.size,'unreleased resources '+release.size)
  expect(light.lampCount.value===0,'stale lanterns after scene change')
  expect($('forestYear').hidden,'stale year control')
  return {main:home.main,shadow:home.shadow,shadowPixels,gate,seasonMs:timing,
   cachedMs:Math.round(cached.ms),memory:JSON.parse(memory)}
 }
`)})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({viewport:{width:270,height:480},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,1000))})
 await page.setContent(renderSceneHTML({preset:'jade-alley'}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const report=await page.evaluate(()=>window.checkCourt())
 assert.deepEqual(errors,[])
 console.log('jade-alley 270x480, including readback',report)
}finally{await browser.close()}
