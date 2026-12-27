// Exercise the modular web gallery in both embedded and standalone modes.
import {strict as assert} from 'node:assert'
import {createRequire} from 'node:module'
import {existsSync} from 'node:fs'
import {routeDist} from './serve-dist.mjs'
const {chromium}=createRequire(import.meta.url)('playwright')
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
async function check(embedded){
 const p=await browser.newPage({offline:true,viewport:{width:998,height:700}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 const url='http://gallery.invalid/'
 await routeDist(p,url)
 let host=p
 if(embedded){
  const hostUrl='http://embed.invalid/app'
  await p.route(hostUrl,r=>r.fulfill({
   contentType:'text/html',
   body:`<!doctype html><body style="margin:0"><iframe src="${url}" style="width:100vw;height:100vh;border:0"></iframe></body>`
  }))
  await p.goto(hostUrl)
  const frameEl=await p.waitForSelector('iframe')
  host=await frameEl.contentFrame()
  await host.waitForLoadState('networkidle')
 }else{
  await p.goto(url)
 }
 await host.waitForSelector('#entries .landscape')
 await host.evaluate(()=>{
  window.uploads=0
  const proto=WebGL2RenderingContext.prototype,upload=proto.bufferData
  proto.bufferData=function(...args){window.uploads++;return upload.apply(this,args)}
 })
 const click=s=>host.locator(s).first().click()
 assert.equal(await host.locator('h1').textContent(),'微缩场景集')
 await click('nav a[href="#assets/tree"]')
 async function open(id){
  await click('#entries a[href="#asset/'+id+'"]')
  await host.waitForSelector('#inspect[open] .loading[hidden]',{state:'attached'})
  assert.equal(await host.locator('.ids code').textContent(),id)
  assert.equal(await host.locator('[data-cmd=turn].on').count(),0)
  assert.ok(await host.evaluate(()=>{
   const el=document.querySelector('.preview canvas')
   window.firstCanvas??=el
   return el===window.firstCanvas&&el.style.opacity==='1'&&!el.getContext('webgl2').isContextLost()
  }))
  console.log(id)
 }
 const closed=()=>host.waitForFunction(()=>!document.querySelector('dialog[open]')&&!location.hash.startsWith('#asset/'))
 await click('[data-cmd="filter:针叶树"]')
 await open('tree.pine')
 assert.equal(await host.locator('#branch').count(),0,'Changed the legacy inspector')
 await click('[data-cmd=turn]')
 const [seed,uploads]=await host.evaluate(()=>[document.querySelector('#seed').value,window.uploads])
 await click('#random')
 await host.waitForFunction(n=>window.uploads>n,uploads)
 assert.notEqual(await host.inputValue('#seed'),seed)
 await click('#inspect .close')
 await closed()
 assert.equal(await host.locator('[href="#asset/tree.apple"]').count(),0,'lost subcategory')
 await open('tree.spruce')
 const {x,y}=await host.locator('.preview canvas').boundingBox()
 await p.mouse.move(x+120,y+90)
 await p.mouse.down()
 await p.mouse.move(x+195,y+140)
 await p.mouse.up()
 // Close before the debounce fires, even on slow machines.
 await host.evaluate(()=>{
  for(let i=0;i<5;i++)document.querySelector('#random').click()
  document.querySelector('#inspect .close').click()
 })
 await closed()
 await open('tree.fir')
 await p.keyboard.press('Escape')
 await closed()
 await click('.sources [value=cc0]')
 for(const id of ['camp.barrow','camp.logs','camp.pail','camp.barrel']){
  await open(id)
  await click('[data-cmd=turn]')
  if(embedded)await click('#inspect .close')
  else await p.goBack()
  await closed()
 }
 await click('.sources [value=cc0]')
 await open('tree.apple')
 assert.deepEqual(errors,[])
 if(embedded)assert.equal(p.url(),'http://embed.invalid/app')
 else assert.equal(p.url(),url+'#asset/tree.apple')
 if(!embedded){
  const group='林缘植物',names=['细叶青团','垂带草','蜜色阔冠树','铜褐枝灌','林下青枝','银边剑叶']
  await p.goto(url+'#assets/all/'+encodeURIComponent(group))
  await p.waitForFunction(value=>document.querySelector('#query').value===value,group)
  const titles=host.locator('#entries .caption strong')
  assert.deepEqual(await titles.allTextContents(),names)
  await open('plant.sword-rosette')
  assert.equal(await host.locator('#inspect .usage').count(),0)
  await click('#inspect .light-toggle')
  assert.ok(await host.locator('.sun-field .orb').isVisible())
  await click('#inspect .credit a')
  await closed()
  assert.deepEqual(await titles.allTextContents(),names)
  const collection='树种叶形'
  await p.goto(url+'#assets/all/'+encodeURIComponent(collection))
  await p.waitForFunction(value=>document.querySelector('#query').value===value,collection)
  assert.ok(await titles.count()>=20)
  await open('tree.windswept-pine')
  assert.ok(!/undefined/.test(await host.locator('.credit').textContent()))
  await host.evaluate(()=>{
   const wind=document.querySelector('[data-key=wind]')
   wind.value=0
   wind.dispatchEvent(new Event('input',{bubbles:true}))
  })
  const sample=()=>host.evaluate(async()=>{
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
   const canvas=document.createElement('canvas')
   canvas.width=canvas.height=36
   const ctx=canvas.getContext('2d')
   ctx.drawImage(document.querySelector('.preview canvas'),0,0,36,36)
   return {pixels:canvas.toDataURL(),uploads:window.uploads}
  })
  const before=await sample()
  await click('#branch')
  const after=await sample()
  assert.notEqual(before.pixels,after.pixels,'Branch shortcut did not move the camera')
  assert.equal(before.uploads,after.uploads,'Opening a close-up rebuilt the model')
  await click('[data-cmd=recenter]')
  assert.equal((await sample()).pixels,before.pixels,'Could not return to the complete tree')
  await click('#inspect .credit a')
  await closed()
  await open('tree.ginkgo-ink')
  await click('#branch')
  await click('#inspect .close')
  await closed()
  assert.deepEqual(errors,[])
 }
 await p.close()
 console.log('Preview navigation passed',embedded?'embedded':'standalone')
}
try{
 await check(true)
 await check(false)
}finally{await browser.close()}
