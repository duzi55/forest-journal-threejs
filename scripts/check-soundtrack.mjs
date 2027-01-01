import {strict as assert} from 'node:assert'
import {createRequire} from 'node:module'
import {existsSync,readFileSync} from 'node:fs'
import {routeDist} from './serve-dist.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const p=await browser.newPage({offline:true,deviceScaleFactor:.5,viewport:{width:1120,height:788}})
 p.setDefaultTimeout(100000)
 const errors=[]
 p.on('pageerror',e=>{errors.push(e.message);console.log('error',e.message)})
 p.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(-450))})
 // Skip expensive WebGL draws inside the scene iframe while still running real loading and audio.
 await p.addInitScript(()=>{
  if(top!==self){
   for(const fn of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
    WebGL2RenderingContext.prototype[fn]=()=>{}
   }
  }
 })
 const base='http://gallery.invalid/'
 await routeDist(p,base)
 await p.goto(base)
 await p.waitForSelector('#entries .landscape')
 const click=async s=>p.locator(s).first().click()
 assert.equal(await p.locator('h1').textContent(),'微缩场景集')
 await click('nav a[href="#assets/tree"]')
 await click('a[href="#assets/music"]')
 const tracks=JSON.parse(readFileSync('library/manifest.json','utf8')).assets.filter(a=>a.kind==='audio')
 const ambient=tracks.find(track=>track.id==='music.snow-wind')
 assert.equal(ambient?.ambience,true)
 assert.deepEqual(ambient.usedBy,['snow-lane'])
 const passage=tracks.find(song=>song.id==='music.passage')
 assert.equal(passage.seconds,24)
 assert.deepEqual(passage.usedBy,['jade-alley'])
 assert.equal(await p.locator('#entries .hit').count(),tracks.length)
 for(const track of tracks){
  await click('#entries [href="#asset/'+track.id+'"]')
  const audio=p.locator('#inspect audio')
  await audio.evaluate(a=>a.play())
  await p.waitForFunction(()=>document.querySelector('#inspect audio').currentTime>.25)
  assert.equal(await audio.evaluate(a=>a.currentSrc),base+track.source)
  if(track===ambient){
   assert.equal(await p.locator('#inspect .usage a').getAttribute('href'),'#scene/snow-lane')
   assert(Math.abs(await audio.evaluate(a=>a.duration)-36)<.1)
  }
  if(track.id===passage.id){
   assert(Math.abs(await audio.evaluate(a=>a.duration)-passage.seconds)<.1)
   const link=p.locator('#inspect .usage a')
   assert.equal(await link.count(),1)
   assert.equal(await link.getAttribute('href'),'#scene/jade-alley')
  }
  await click('#inspect .close')
  await p.locator('#inspect').waitFor({state:'hidden'})
 }
 console.log('preview passed')
 await click('a[href="#scenes"]')
 await click('a[href="#scene/shrine"]')
 await p.locator('#world .grove-loading').waitFor({state:'hidden'})
 const f=p.frameLocator('#world iframe')
 await f.locator('#music').waitFor({timeout:80000})
 const hit=async id=>f.locator(id).evaluate(b=>b.click())
 const score=p.locator('#world iframe')
 const waitForPlayback=()=>score.evaluate(frame=>{
  const a=frame.grovePlayer.audio
  if(!a.paused&&a.readyState>=3)return
  return new Promise((resolve,reject)=>{
   a.onplaying=()=>resolve()
   a.onerror=()=>reject(Error('Audio decode failed'))
   setTimeout(()=>reject(Error('Timed out starting playback')),10000)
  })
 })
 const playing=()=>score.evaluate(({grovePlayer:{audio:a}})=>[a.dataset.track,!a.paused,a.volume])
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.steps',true,.45])
 assert.equal(await f.locator('#player #hideUI').count(),0)
 assert(!await f.locator('#nextMusic').isVisible())
 await hit('#music')
 assert(await f.locator('#nextMusic').isVisible())
 await hit('#nextMusic')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.brook',true,.45])
 await hit('#prevMusic')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.steps',true,.45])
 await f.locator('#seekMusic').evaluate(e=>{e.value=50;e.dispatchEvent(new Event('input'))})
 assert(await score.evaluate(frame=>frame.grovePlayer.audio.currentTime>15))
 console.log('autoplay, next, previous, seek passed')
 await hit('[data-id="music.leaves"]')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.leaves',true,.45])
 await f.locator('#loudness').evaluate(e=>{e.value=23;e.dispatchEvent(new Event('input'))})
 await hit('#hideUI')
 assert(!await p.locator('.worldbar').isVisible())
 assert(!await f.locator('.interface').isVisible())
 assert.equal((await p.locator('iframe').boundingBox()).height,788)
 await p.keyboard.press('h')
 assert(await p.locator('.worldbar').isVisible())
 await hit('#hideUI')
 await p.mouse.click(150,181)
 assert(await p.locator('.worldbar').isVisible())
 await hit('#hideUI')
 await p.keyboard.press('Escape')
 assert(await p.locator('.worldbar').isVisible())
 console.log('photo passed')
 const mode=async id=>{
  await f.locator('#mode').selectOption(id,{timeout:100000})
  await p.locator('#world .grove-loading').waitFor({state:'hidden'})
 }
 await mode('trees')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.leaves',true,.45])
 await hit('#music');await hit('[data-id="music.brook"]')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.brook',true,.45])
 await mode('shrine')
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.leaves',true,.23])
 console.log('per-scene passed')
 await p.setViewportSize({width:375,height:810})
 const box=async id=>f.locator('#'+id).boundingBox()
 const bar=await box('player'),seasons=await box('seasons')
 const consoleBox=await box('consoleBody')
 assert(bar.y+bar.height<=seasons.y)
 assert(bar.x>=consoleBox.x&&bar.x+bar.width<=consoleBox.x+consoleBox.width)
 await hit('#music');await hit('#playMusic')
 assert.equal((await playing())[1],false)
 await hit('#closeMusic')
 await click('.worldbar [data-cmd=close]')
 assert.equal(await p.locator('#world iframe').count(),0)
 await click('a[href="#scene/jade-alley"]')
 await p.locator('#world .grove-loading').waitFor({state:'hidden'})
 assert(!await f.locator('#consoleBody').isVisible())
 await f.locator('#consoleToggle').click()
 await f.locator('#playMusic').waitFor()
 assert.equal(await f.locator('#songTitle').textContent(),passage.name)
 assert.equal(await score.evaluate(f=>f.grovePlayer.audio.getAttribute('src')),null)
 await hit('#playMusic')
 await waitForPlayback()
 assert.deepEqual(await playing(),[passage.id,true,.45])
 // Manual travel through the gate must leave the score and its playhead alone.
 const walkTo=async value=>{
  await f.locator('#distance').evaluate((bar,v)=>{
   bar.value=v
   bar.dispatchEvent(new Event('input'))
  },value)
  await f.locator('#distance[aria-valuetext="'+Math.round(value/10)+'%"]').waitFor({state:'attached'})
  assert.equal(await f.locator('#mode').inputValue(),'jade-alley')
 }
 await score.evaluate(frame=>{
  const a=frame.grovePlayer.audio
  a.currentTime=4
  return new Promise(done=>a.addEventListener('seeked',()=>done(),{once:true}))
 })
 await walkTo(800)
 assert.deepEqual(await playing(),[passage.id,true,.45])
 assert(await score.evaluate(frame=>frame.grovePlayer.audio.currentTime>=4))
 await hit('#playMusic')
 const stopped=await score.evaluate(frame=>frame.grovePlayer.audio.currentTime)
 await walkTo(0)
 assert.deepEqual(await playing(),[passage.id,false,.45])
 assert.equal(await score.evaluate(frame=>frame.grovePlayer.audio.currentTime),stopped)

 // The shared gallery transport is the clock, even if the GPU misses frames.
 const cue=async seconds=>score.evaluate((frame,s)=>{frame.grovePlayer.audio.currentTime=s},seconds)
 const inScene=fn=>p.waitForFunction(fn)
 assert.equal(await f.locator('#passage span').textContent(),passage.name)
 const launch=await box('passage')
 const year=await box('forestYear')
 assert(year.y+year.height<=launch.y)
 await hit('#passage')
 await waitForPlayback()
 assert.equal(await score.evaluate(frame=>frame.grovePlayer.audio.loop),false)
 await f.locator('body.clean').waitFor({state:'attached'})
 await inScene(()=>document.querySelector('#world iframe').contentDocument.querySelector('#yearLabel').textContent==='夏')
 await cue(14)
 await inScene(()=>{
  const doc=document.querySelector('#world iframe').contentDocument
  return +doc.querySelector('#distance').value>655&&doc.querySelector('#yearLabel').textContent==='秋'
 })
 await cue(23.8)
 await f.locator('body.clean').waitFor({state:'detached'})
 assert.equal(await f.locator('#distance').inputValue(),'705')
 assert.equal(await score.evaluate(frame=>frame.grovePlayer.audio.loop),true)
 assert.equal((await playing())[1],false)
 await hit('#passage')
 await waitForPlayback()
 await f.locator('#view').dispatchEvent('pointerdown')
 assert.equal((await playing())[1],false)
 assert(!await f.locator('body.clean').count())
 console.log('Walk, automatic seasons, end pose and return to manual control passed')
 await click('.worldbar [data-cmd=close]')
 await click('a[href="#scene/snow-lane"]')
 await p.locator('#world .grove-loading').waitFor({state:'hidden'})
 assert(!await f.locator('#consoleBody').isVisible())
 await f.locator('#consoleToggle').click()
 await f.locator('#playMusic').waitFor()
 await waitForPlayback()
 assert.deepEqual(await playing(),['music.snowlight',true,.45])
 await hit('#weatherToggle')
 assert.equal(await f.locator('#songChoices [data-id="music.snow-wind"]').count(),0)
 const ambience=f.locator('#snowPanel audio')
 const waitForWind=()=>inScene(()=>{
  const a=document.querySelector('#world iframe').contentDocument.querySelector('#snowPanel audio')
  return a?.currentTime>0&&!a.paused
 })
 await f.locator('#snowPanel').waitFor()
 assert(!await f.locator('#showerPanel').isVisible())
 await f.locator('#snowLevel button').nth(1).click()
 await waitForWind()
 assert.equal(await ambience.evaluate(a=>a.currentSrc),base+'library/music/snow-wind.mp3')
 assert(await ambience.evaluate(a=>a.loop&&Math.abs(a.duration-36)<.12))
 await hit('#playMusic')
 assert(!(await playing())[1])
 await waitForWind()
 await hit('#playMusic')
 await waitForPlayback()
 await hit('#winterSound')
 assert(await ambience.evaluate(a=>a.paused))
 assert((await playing())[1])
 await f.locator('#winterVolume').evaluate(e=>{e.value=25;e.dispatchEvent(new Event('input'))})
 await waitForWind()
 assert(await ambience.evaluate(a=>a.volume<=.25))
 await f.locator('#snowLevel button').last().click()
 assert.equal(await f.locator('#snowLevel [aria-pressed=true]').textContent(),'风雪')
 await inScene(()=>document.querySelector('#world iframe').contentDocument.querySelector('#snowPanel audio').volume>.19)
 await hit('#weatherToggle')
 // The gallery hides its in-scene select during immersive walks.
 // Exercise the same switch used by the standalone player.
 await f.locator('#mode').selectOption('trees',{force:true})
 await ambience.waitFor({state:'detached'})
 await click('.worldbar [data-cmd=close]')
 console.log('Snowfall, music and independent wind loop passed')
 assert.deepEqual(errors,[])
 console.log('photo and soundtrack passed')
}finally{await browser.close()}
