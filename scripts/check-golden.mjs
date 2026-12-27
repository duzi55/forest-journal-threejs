// Start at the gallery, with all traffic (including visits) handled locally.
// No test API or special URL is needed in the scene or on the live site.
import {chromium} from 'playwright'
import {existsSync,mkdirSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {routeDist} from './serve-dist.mjs'
const base='https://meadow.invalid/mygames/'
const sceneCount=JSON.parse(readFileSync('library/manifest.json','utf8')).scenes.length
const output=process.env.GOLDEN_DIR
if(output)mkdirSync(output,{recursive:true})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({viewport:{width:768,height:478},hasTouch:true})
 const errors=[],files=new Set()
 page.setDefaultTimeout(240000)
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-400))})
 page.on('request',r=>files.add(r.url()))
 await page.route('**/*',route=>route.fulfill({json:{value:7},headers:{'access-control-allow-origin':'*'}}))
 await routeDist(page,base)
 await page.goto(base)
 const card=page.locator('[href="#scene/golden-field"]').first()
 await card.waitFor()
 assert.equal(await page.locator('#entries .landscape').count(),sceneCount)
 assert(![...files].some(f=>f.includes('/js/scenes/')))
 // Hedgerows vary with their site. They now retain their own reduced
 // branches throughout the walk. Only the three tree atlases are fetched.
 const vegetation=['tree.oak','tree.apple','tree.juniper']
 const atlases=Promise.all(vegetation.map(id=>page.waitForRequest(r=>r.url().includes('/js/impostors/'+id+'-'))))
 await card.click()
 const active=page.frameLocator('#world iframe')
 const ready=active.locator('body.walking.flying')
 await ready.waitFor({state:'attached'})
 await active.locator('#pause').evaluate(b=>{if(b.title==='暂停动效')b.click()})
 await page.locator('#world [role=progressbar]').waitFor({state:'hidden'})
 assert.equal(await active.locator('#mode').inputValue(),'golden-field')
 assert.deepEqual([...files].filter(f=>f.includes('/js/scenes/')).map(f=>f.split('/').pop().split('-').slice(0,-1).join('-')),['golden-field'])
 assert(![...files].some(f=>f.endsWith('.mp3')))
 await atlases
 assert(![...files].some(f=>f.includes('/js/impostors/plant.hedgerow-')))
 assert.equal([...files].filter(f=>f.includes('/js/impostors/')).length,vegetation.length)
 const canvas=active.locator('#view')
 const settle=async()=>canvas.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
 // Reuse the real gallery frame. Broad ranges allow for different GPUs
 // and brush antialiasing while catching a lost skylight or a global lift
 // that clips the clouds and flattens the contact shadows under the wheat.
 async function morning(data,stairs=false){
  const levels=await page.evaluate(async ({src,stairs})=>{
   const im=new Image()
   im.src=src
   await im.decode()
   const canvas=document.createElement('canvas')
   const w=canvas.width=stairs?im.width:192,h=canvas.height=stairs?im.height:120
   const ctx=canvas.getContext('2d')
   ctx.drawImage(im,0,0,w,h)
   const px=ctx.getImageData(0,0,w,h).data
   if(stairs){
    let dark=0
    for(let i=0;i<px.length;i+=4)if(Math.max(px[i],px[i+1],px[i+2])<15)dark++
    return {unpainted:dark/(w*h)}
   }
   function region(x0,y0,x1,y1){
    let sum=0,low=0,high=0,white=0
    const n=(x1-x0)*(y1-y0)
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
     const i=4*(y*w+x),v=.28*px[i]+.6*px[i+1]+.12*px[i+2]
     sum+=v
     if(v<83)low++
     if(v>173)high++
     if(v>247)white++
    }
    return {mean:sum/n,low:low/n,high:high/n,white:white/n}
   }
   return {sky:region(0,0,160,40),town:region(104,38,152,62),field:region(0,86,w,h)}
  },{src:'data:image/png;base64,'+data.toString('base64'),stairs})
  if(stairs)return assert(levels.unpainted<.002,'Black terrain at the castle stairs '+levels.unpainted)
  const {sky,town,field}=levels
  assert(sky.mean>134&&sky.white<.035,'Morning sky outside daylight range '+JSON.stringify(sky))
  assert(town.mean>103,'Missing reflected light on the hill '+JSON.stringify(town))
  assert(field.low>.03&&field.high>.04,'Missing dark bases or sunlit ears '+JSON.stringify(field))
 }
 async function snap(name){
  await settle()
  const data=await page.screenshot(output?{path:output+'/'+name+'.png'}:{})
  assert(data.length>9000,name+' should render the scene')
  if(name==='gallery-entry')await morning(data)
  if(name==='gallery-mobile-stairs')await morning(data,true)
  assert.deepEqual(errors,[])
  return createHash('sha256').update(data).digest('hex')
 }
 const click=id=>active.locator('#'+id).evaluate(b=>b.click())
 const input=async(id,n)=>active.locator('#'+id).evaluate((b,value)=>{
  b.value=value;b.dispatchEvent(new Event('input'))
 },n)
 await input('wind',0)
 await canvas.focus()
 await page.keyboard.press('h')
 await active.locator('body.clean').waitFor({state:'attached'})
 const start=await snap('gallery-entry')
 await page.keyboard.down('w')
 await settle()
 await page.keyboard.up('w')
 const moved=await snap('gallery-forward')
 assert.notEqual(moved,start)
 await page.keyboard.press('Home')
 await settle()
 const box=await canvas.boundingBox()
 await page.mouse.move(box.x+box.width*.45,box.y+box.height*.47)
 await page.mouse.down()
 await page.mouse.move(box.x+box.width*.71,box.y+box.height*.51)
 await page.mouse.up()
 assert.notEqual(await snap('gallery-turn'),start)
 console.log('Gallery, lazy scene entry, free view, W and pointer turn passed')
 await page.keyboard.press('h')
 await page.keyboard.press('f')
 await ready.waitFor({state:'detached'})
 await input('distance',330)
 await click('playWalk')
 await settle()
 await click('playWalk')
 assert(Number(await active.locator('#distance').inputValue())>330)
 await input('distance',330)
 await canvas.focus()
 await page.keyboard.press('h')
 const down=await snap('gallery-slope')
 assert.notEqual(down,start)
 await input('distance',590)
 const barn=await snap('gallery-farm')
 await input('distance',860)
 assert.notEqual(await snap('gallery-stairs'),barn)
 await input('hour',1290)
 const dark=await snap('gallery-evening')
 await input('hour',540)
 assert.notEqual(await snap('gallery-morning'),dark)
 await input('distance',330)
 await input('wind',64)
 assert.equal(await active.locator('#strength').textContent(),'64%')
 console.log('Walk, path slider, town, time and wind passed')
 await canvas.focus()
 await page.keyboard.press('h')
 await page.keyboard.press('f')
 await ready.waitFor({state:'attached'})
 await page.setViewportSize({width:390,height:753})
 const pad=active.locator('#flightPad')
 await pad.waitFor()
 const first=await snap('gallery-mobile'),stick=await pad.boundingBox()
 const session=await page.context().newCDPSession(page)
 const send=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints})
 const x=stick.x+stick.width/2,y=stick.y+stick.height/2
 await send('touchStart',[{id:1,x,y},{id:2,x:217,y:323}])
 await send('touchMove',[{id:1,x:x+8,y:y-34},{id:2,x:282,y:354}])
 await settle()
 await send('touchEnd',[])
 assert.notEqual(await snap('gallery-mobile-moved'),first)
 await active.locator('#hideUI').tap()
 assert(!await pad.isVisible())
 await page.touchscreen.tap(210,350)
 await pad.waitFor()
 await active.locator('#freeCamera').tap()
 assert.equal(await active.locator('#distance').inputValue(),'330')
 // Look up the steep bank at the stair landing. A bad atlas sample
 // leaves opaque, almost black triangles underneath the moving blades.
 await canvas.focus()
 await page.keyboard.press('h')
 await active.locator('body.clean').waitFor({state:'attached'})
 await input('distance',855)
 await snap('gallery-mobile-stairs')
 assert.deepEqual(errors,[])
 assert.equal(await canvas.evaluate(c=>c.getContext('webgl2').getError()),0)
 console.log('Simultaneous touch, hide UI, restore rail and WebGL2 passed')
}finally{await browser.close()}
