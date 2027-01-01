// Exercise the real scene state machines on a controlled clock. Inspect
// camera transforms here, leaving GPU readback to check-giants.mjs.
import {build} from 'esbuild'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'
import {testPlayer} from './test-scenes.mjs'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const bundle=await build({...options,stdin:testPlayer(`
  renderer.render=(world,eye)=>{
   if(world===scene)window.pose=[...eye.position,...eye.quaternion]
  }
  window.nextFrame=()=>{render(last+60);return window.pose}
 `)})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:900,height:540},hasTouch:true,offline:true})
 page.setDefaultTimeout(120000)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent(renderSceneHTML({preset:'giants'}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const tick=()=>page.evaluate(()=>window.nextFrame())
 const frames=n=>page.evaluate(n=>Array.from({length:n},()=>window.nextFrame()),n)
 const mode=()=>page.locator('#motionMode').textContent()
 async function movement(){
  const home=await tick()
  assert.equal(await mode(),'步行')
  await page.keyboard.down('w')
  const walking=await frames(10)
  await page.keyboard.down('Shift')
  const running=await frames(10)
  await page.keyboard.up('Shift')
  await page.keyboard.up('w')
  const stop=(await frames(9)).at(-1)
  assert.equal(stop[2],running.at(-1)[2])
  assert.equal(stop[1],home[1])
  const walk=home[2]-walking.at(-1)[2],run=walking.at(-1)[2]-stop[2]
  assert(walk>0&&Math.abs(run/walk-1.8)<.001)
  const amplitude=poses=>Math.max(...poses.map(p=>Math.abs(p[1]-home[1])))
  assert(amplitude(walking)>.015&&amplitude(running)>amplitude(walking)&&amplitude(running)<.04)

  await page.keyboard.press('Home')
  await page.keyboard.down('Space')
  await page.keyboard.down('Space') // auto-repeat cannot engage flight
  const arc=await frames(14)
  await page.keyboard.up('Space')
  assert.equal(await mode(),'步行')
  assert(amplitude(arc)>1&&amplitude(arc)<1.2)
  assert.deepEqual(arc.at(-1),home)
  await page.keyboard.press('Home')
  async function doubleSpace(){
   await page.keyboard.press('Space')
   await page.keyboard.press('Space')
  }
  await doubleSpace()
  assert.equal(await mode(),'飞行')
  const hover=(await frames(16)).at(-1)
  assert(hover[1]>home[1]+.25)
  assert.deepEqual(hover,await tick())
  await page.keyboard.down('Space')
  const up=await tick()
  await page.keyboard.up('Space')
  assert(up[1]>hover[1])
  await page.keyboard.down('q')
  assert((await tick())[1]<up[1])
  await page.keyboard.up('q')
  await page.mouse.dblclick(345,255)
  assert.equal(await mode(),'步行')
  assert.deepEqual((await frames(14)).at(-1),home)
  await page.mouse.dblclick(345,255)
  assert.equal(await mode(),'飞行')
  await doubleSpace()
  assert.equal(await mode(),'步行')
  await page.keyboard.press('Home')
  await page.keyboard.down('d')
  const wall=(await frames(27)).at(-1)
  assert(wall[0]>1&&wall[0]<=1.16)
  assert.deepEqual(wall,await tick())
  await page.keyboard.up('d')
  await page.keyboard.press('Home')
  await page.keyboard.press('Space')
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await page.keyboard.press('Space')
  assert.equal(await mode(),'步行')
  await page.keyboard.press('Home')
  assert.deepEqual(await tick(),home)
  console.log('Jump, repeat, blur, landing, double tap, sprint, stride and wall passed')
 }
 const check=async id=>{
  const pose=await tick()
  assert(pose.every(Number.isFinite))
  await page.locator('#freeCamera').click()
  const first=await tick()
  assert(await page.locator('body.flying').count(),id)
  if(id==='jade-alley')await movement()
  for(const key of ['w','s','a','d','e','q']){
   await page.keyboard.down(key)
   const a=await tick()
   await page.keyboard.up(key)
   assert.notDeepEqual(a.slice(0,3),first.slice(0,3),id+' '+key)
   await page.keyboard.press('Home')
   await tick()
  }
  await page.mouse.move(450,240)
  await page.mouse.down()
  await page.mouse.move(492,225)
  await page.mouse.up()
  const last=await tick()
  assert.notDeepEqual(first.slice(3),last.slice(3))
  assert.deepEqual(last.slice(0,3),first.slice(0,3))
  await page.keyboard.press('Escape')
  assert.deepEqual(await tick(),pose)
  assert(!await page.locator('body.flying').count())
  console.log(id,'WASD, height, drag and return passed')
 }
 for(const id of ['giants','jade-alley','coast','meadow','trees','camp','shrine','hedgerow','forest']){
  if(id!=='giants')await page.selectOption('#mode',id)
  await check(id)
 }
 // Same clock through a change of camera, including a frozen airborne frame.
 const result=await page.evaluate(()=>{
  const year=document.querySelector('#yearTime'),toggle=document.querySelector('#yearPlay')
  function seek(t){year.value=t;year.dispatchEvent(new Event('input',{bubbles:true}))}
  seek(2000);document.querySelector('#seasons [value=winter]').click()
  for(let i=0;i<5;i++)window.nextFrame()
  const inMotion=year.valueAsNumber
  toggle.click();window.nextFrame()
  const stop=year.valueAsNumber
  document.querySelector('#freeCamera').click()
  seek(2450)
  const label=document.querySelector('#yearLabel').textContent
  window.nextFrame()
  document.querySelector('#freeCamera').click();window.nextFrame()
  const held=year.valueAsNumber
  toggle.click();window.nextFrame();window.nextFrame()
  const resumed=year.valueAsNumber
  seek(2000)
  return {inMotion,stop,label,held,resumed}
 })
 assert(result.inMotion>2000&&result.inMotion===result.stop)
 assert.equal(result.label,'落叶')
 assert(result.held===2450&&result.resumed>result.held)
 console.log('forest season in free camera',result)
 await page.click('#walk')
 for(let i=0;i<45;i++)await tick()
 const bar=page.locator('#distance'),at=await bar.inputValue()
 await page.keyboard.press('f')
 await tick();await tick()
 assert.equal(await bar.inputValue(),at)
 await page.keyboard.press('f');await tick()
 assert.notEqual(await bar.inputValue(),at)
 // Seek and leave the rail in the same input task, before any draw.
 // The free camera should inherit the requested point, not the last frame.
 const prior=await tick()
 await bar.evaluate(el=>{
  el.value='870'
  el.dispatchEvent(new Event('input'))
  document.getElementById('freeCamera').click()
 })
 assert.equal(await page.locator('body.flying').count(),1)
 const landing=await tick()
 assert.notDeepEqual(landing.slice(0,3),prior.slice(0,3))
 await page.keyboard.press('f')
 assert.deepEqual((await tick()).slice(0,3),landing.slice(0,3))
 assert.equal(await bar.inputValue(),'870')
 console.log('Seek and free camera in one input task passed')
 await page.click('#leaveWalk')
 await page.click('#spin')
 const rotated=await tick()
 await page.click('#freeCamera')
 const still=await tick()
 assert.deepEqual(still,await tick())
 await page.click('#freeCamera')
 assert.notDeepEqual(rotated,await tick())
 await page.setViewportSize({width:390,height:780})
 await page.selectOption('#mode','giants')
 await tick()
 await page.tap('#freeCamera')
 const initial=await tick(),pad=await page.locator('#flightPad').boundingBox()
 const session=await page.context().newCDPSession(page)
 const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 const x=pad.x+pad.width/2,y=pad.y+pad.height/2
 await send('touchStart',[{id:1,x,y},{id:2,x:220,y:360}])
 await send('touchMove',[{id:1,x:x+26,y:y-18},{id:2,x:270,y:338}])
 const moved=await tick()
 await send('touchEnd',[])
 assert.notDeepEqual(moved.slice(0,3),initial.slice(0,3))
 assert.notDeepEqual(moved.slice(3),initial.slice(3))
 // Only the vertical and roll offsets may ease back after release.
 const release=await frames(9)
 for(const p of release){
  assert.equal(p[0],moved[0]);assert.equal(p[2],moved[2])
  assert(Math.abs(p[1]-moved[1])<.015)
 }
 assert.deepEqual(release.at(-1),await tick())
 await page.tap('#jump')
 assert((await tick())[1]>release.at(-1)[1])
 await page.tap('#jump')
 assert.equal(await mode(),'飞行')
 assert(await page.locator('[data-lift="-1"]').isVisible())
 await page.tap('#motionToggle')
 await page.tap('#resetFree')
 assert.deepEqual(await tick(),initial)
 await page.tap('#motionToggle')
 await page.tap('#toggleFly')
 assert.equal(await mode(),'飞行')
 await page.tap('#consoleToggle')
 assert(!await page.locator('#consoleBody').isVisible())
 assert(await page.locator('#jump').isVisible())
 assert.equal(await page.locator('#compactMode').textContent(),'飞行')
 await page.tap('#consoleToggle')
 await page.tap('#motionToggle')
 await page.tap('#weatherToggle')
 assert(!await page.locator('#motionPanel').isVisible())
 assert(await page.locator('#weatherPanel').isVisible())
 await page.keyboard.press('Escape')
 assert(!await page.locator('#weatherPanel').isVisible())
 assert(await page.locator('body.flying').count())
 await page.tap('#motionToggle')
 await page.tap('#resetFree')
 await page.tap('#motionToggle')
 await page.tap('#sway')
 assert(!await page.locator('#sway').isChecked())
 await page.locator('#view').focus()
 await page.keyboard.down('w')
 const steady=await frames(10)
 await page.keyboard.up('w')
 assert(steady[0][2]>steady.at(-1)[2])
 assert.deepEqual(steady.at(-1),await tick())
 for(const p of steady)assert.deepEqual(p.slice(3),initial.slice(3))
 console.log('Touch jump, flight, console, motion switch and Escape passed')
 await page.tap('#hideUI')
 assert(!await page.locator('#flightPad').isVisible())
 await page.touchscreen.tap(204,406)
 assert(await page.locator('#flightPad').isVisible())
 await page.tap('#freeCamera')
 assert.deepEqual(initial.slice(0,3),(await tick()).slice(0,3))
 assert.deepEqual(errors,[])
 console.log('Automatic cameras, simultaneous touch, photo mode and release passed')
}finally{await browser.close()}
