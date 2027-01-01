// Exercise the real UI and scene without waiting for software rasterisation.
// The WebGL colour and occlusion checks live in check-valley.mjs.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {testPlayer} from './test-scenes.mjs'
import {renderSceneHTML} from './scene-template.mjs'
import {options} from './options.mjs'
const bundle=await build({...options,stdin:testPlayer(`
 renderer.render=()=>{}
 optics.render=()=>{}
 shadows.update=()=>{}
 window.receivers=()=>{
  const types=new Set()
  scene.traverse(o=>{
   const m=o.material
   if(m?.uniforms?.shower!==weather.uniforms.shower)return
   if(m.fragmentShader.includes('shoulderWet'))types.add(m.defines.WET_STONE?'shale':'slate')
   if(m.fragmentShader.includes('rainMarks(world,2.24'))types.add('brook')
   if(m.vertexShader.includes('float pull=squall'))types.add('sprays')
  })
  return [...types].sort()
 }
 window.advance=(n=1)=>{
  for(let i=0;i<n;i++)render(last+100)
  return {sample:weather?.save(elapsed),state:weather?.uniforms.shower.value.toArray(),
   label:$('showerPhase').textContent,hidden:$('showerPanel').hidden}
 }
`)})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({offline:true,viewport:{width:390,height:844}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent(renderSceneHTML({preset:'stump-valley'}))
 await page.evaluate(()=>{
  window.requestAnimationFrame=()=>1
  // The first synchronous load runs before the test hooks in the bundle.
  // Leave WebGL resource creation intact, skip only draw submissions.
  for(const op of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced'])
   WebGL2RenderingContext.prototype[op]=()=>{}
 })
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 await page.locator('#view[aria-busy=true]').waitFor({state:'detached',timeout:180000})
 const advance=n=>page.evaluate(n=>window.advance(n),n)
 const click=id=>page.evaluate(id=>document.getElementById(id).click(),id)
 const seek=t=>page.evaluate(t=>{
  const slider=document.getElementById('showerTime')
  slider.value=t
  slider.dispatchEvent(new Event('input'))
 },t)
 assert.deepEqual((await advance()).state,[0,0,0])
 assert.deepEqual(await page.evaluate(()=>window.receivers()),['brook','shale','slate','sprays'])
 await page.locator('#consoleToggle').click()
 await click('weatherToggle')
 assert.ok(await page.locator('#showerPanel').isVisible())
 await click('showerPlay')
 assert.ok((await advance(3)).sample.time>.2)
 await seek(45)
 await click('showerSound')
 const peak=await advance()
 assert.equal(await page.locator('#showerSound').getAttribute('aria-pressed'),'true')
 assert.deepEqual(peak.state,[45,1,1])
 assert.equal(peak.sample.playing,false)
 await click('freeCamera')
 assert.deepEqual((await advance()).state,peak.state)
 await click('showerPlay')
 assert.ok((await advance(2)).sample.time>45)
 await click('pause')
 const stopped=await advance()
 assert.deepEqual((await advance(3)).state,stopped.state)
 await seek(90)
 assert.deepEqual((await advance()).state,[90,0,0])
 await click('showerPlay')
 assert.ok((await advance()).sample.time<1)
 await seek(45)
 assert.deepEqual((await advance()).state,peak.state)
 await click('showerReset')
 assert.deepEqual((await advance()).state,[0,0,0])
 await page.selectOption('#mode','camp',{force:true})
 assert.ok((await advance()).hidden)
 assert.equal(await page.locator('#showerSound').getAttribute('aria-pressed'),'false')
 // The valley and forest share the weather panel, but keep separate clocks.
 await page.selectOption('#mode','forest',{force:true,timeout:180000})
 assert.ok((await advance()).hidden)
 assert.equal(await page.locator('#forestYear').evaluate(el=>el.hidden),false)
 for(const [value,phase] of [[2300,'落叶'],[3000,'冬'],[3700,'萌芽'],[2000,'秋']]){
  await page.locator('#yearTime').evaluate((el,value)=>{
   el.value=value
   el.dispatchEvent(new Event('input'))
  },value)
  assert.equal(await page.locator('#yearLabel').textContent(),phase)
 }
 await page.selectOption('#mode','stump-valley',{force:true,timeout:180000})
 await page.locator('#view[aria-busy=true]').waitFor({state:'detached',timeout:180000})
 const back=await advance()
 assert.equal(back.hidden,false)
 assert.deepEqual(back.state,[0,0,0])
 assert.equal(await page.locator('#forestYear').evaluate(el=>el.hidden),true)
 assert.deepEqual(errors,[])
 console.log('Valley weather controls, playback, cameras, rewind, seasonal UI and unload passed')
}finally{await browser.close()}
