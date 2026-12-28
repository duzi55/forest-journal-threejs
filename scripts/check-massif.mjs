// Run node scripts/massif-study.mjs first. Read the exported single file
// offline so this also catches accidentally introduced external resources.
import {readFileSync,existsSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'

const html=readFileSync(process.argv[2]||'dist-offline/massif-study.html','utf8')
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--use-gl=angle',process.env.EGL_PLATFORM?'--use-angle=gl-egl':'--use-angle=swiftshader',
  '--ignore-gpu-blocklist','--enable-webgl','--enable-unsafe-swiftshader','--disable-accelerated-2d-canvas']
})
try{
 const page=await browser.newPage({offline:true,viewport:{width:896,height:504}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('requestfailed',r=>errors.push(r.url()))
 await page.evaluate(()=>{
  const proto=WebGL2RenderingContext.prototype,draw=proto.drawElements
  window.stats={calls:0,triangles:0,uploads:0}
  proto.drawElements=function(...args){
   window.stats.calls++
   window.stats.triangles+=args[1]/3
   return draw.apply(this,args)
  }
  const upload=proto.bufferData
  proto.bufferData=function(...args){
   window.stats.uploads++
   return upload.apply(this,args)
  }
 })
 await page.setContent(html)
 async function sample(name){
  const {pixels,stats,error}=await page.evaluate(async()=>{
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   const canvas=document.querySelector('canvas'),small=document.createElement('canvas')
   const ctx=small.getContext('2d')
   small.width=96;small.height=54
   ctx.drawImage(canvas,0,0,96,54)
   const pixels=Array.from(ctx.getImageData(0,0,96,54).data.filter((_,i)=>i%4===1))
   const stats=window.stats
   window.stats={calls:0,triangles:0,uploads:0}
   return {pixels,stats,error:canvas.getContext('webgl2').getError()}
  })
  assert.equal(error,0)
  assert.ok(Math.max(...pixels)-Math.min(...pixels)>40,name)
  console.log(name,stats)
  return pixels
 }
 const delta=(a,b)=>a.reduce((v,u,i)=>v+Math.abs(u-b[i]),0)/a.length
 const home=await sample('home')
 for(const view of ['side','top','home']){
  await page.click('[data-view="'+view+'"]')
  const diff=delta(home,await sample(view))
  assert.ok(view==='home'?diff<.2:diff>6,view)
 }
 for(const solo of [false,true]){
  if(solo)await page.click('#solo')
  const base=await sample('baseline')
  if(solo)assert.ok(delta(home,base)>3)
  await page.click('.light-toggle')
  const box=await page.locator('.sun-field').boundingBox()
  const frames=[],times=[]
  for(const [u,v] of [[-.87,0],[.87,0],[0,.87],[0,-.87],[0,0]]){
   const orb=await page.locator('.orb').boundingBox()
   await page.mouse.move(orb.x+orb.width/2,orb.y+orb.height/2)
   await page.mouse.down()
   const start=performance.now()
   await page.mouse.move(box.x+(1+u)*box.width/2,box.y+(1+v)*box.height/2)
   await page.mouse.up()
   const pixels=await sample(await page.locator('.sun-field output').textContent())
   times.push(Math.round(performance.now()-start))
   for(const other of frames)assert.ok(delta(other,pixels)>1)
   frames.push(pixels)
  }
  console.log('Drag through readback (ms)',times)
  await page.locator('.orb').press('Home')
  assert.ok(delta(await sample('reset'),base)<.2)
  await page.click('.light-toggle')
 }
 await page.click('#solo')
 assert.ok(delta(await sample('restore'),home)<.2)
 await page.setViewportSize({width:390,height:844})
 await sample('portrait')
 assert.ok(await page.evaluate(()=>Array.from(document.querySelectorAll('nav button')).every(b=>{
  const r=b.getBoundingClientRect()
  return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight
 })))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
