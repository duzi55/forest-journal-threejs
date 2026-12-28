// Test the web build, the offline gallery (--offline), or a standalone
// guide (--standalone [path]). Never send test traffic to the public site.
import {chromium} from 'playwright'
import {existsSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {routeDist} from './serve-dist.mjs'

const base='https://glossary.invalid/gallery/'
const standalone=process.argv[2]==='--standalone'
const offline=standalone||process.argv[2]==='--offline'
const legacy={
 bank:'mesh-terrain-intersection',stretch:'texture-stretching',layers:'terrain-layer-blending',
 grass:'level-of-detail',cliff:'texture-aliasing',terrain:'terrain-smoothing'
}
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
})
try{
 const page=await browser.newPage({offline:true,viewport:{width:1440,height:1000},hasTouch:true})
 const errors=[],requests=[],drawings=new Map()
 page.on('pageerror',err=>errors.push(err.message))
 page.on('request',r=>{if(/^https?:/.test(r.url()))requests.push(r.url())})
 page.setDefaultTimeout(20000)
 if(offline){
  const path=standalone?(process.argv[3]||'dist-offline/glossary.html'):'dist-offline/index.html'
  await page.setContent(readFileSync(path,'utf8'))
 }else{
  await routeDist(page,base)
  await page.goto(base)
 }
 if(!standalone){
  const open=page.locator('#tabs [href="#saved"] + [href="#glossary"]')
  assert.equal(await open.textContent(),'术语解释')
  await open.click()
  assert.equal(await open.getAttribute('aria-current'),'page')
 }
 const list=page.locator('#term-index'),reader=page.locator('.results')
 const link=id=>list.locator('[href="#glossary/'+id+'"]')
 const field=page.locator('#query')
 async function ready(id){
  const root=page.locator('[data-term="'+id+'"]')
  await root.locator('.term-definition').waitFor()
  assert.equal(await page.locator('.bar h2').textContent(),await link(id).locator('span').textContent())
  assert.equal(await page.locator('.bar [lang=en]').textContent(),await link(id).locator('small').textContent())
  assert(await root.locator('.term-refs a[href^="https://"][rel~="noopener"]').count())
  const svg=root.locator('svg[data-diagram="'+id+'"]')
  assert.equal(await svg.count(),1,id+' needs its own illustration in library/ui/glossary-diagrams.js')
  assert(await root.locator('.term-picture + .term-definition').count(),id+' illustration must precede the definition')
  const shapes=await svg.evaluate(el=>Array.from(el.querySelectorAll('g path,g rect,g circle,g ellipse')).map(node=>node.outerHTML).join(''))
  assert(shapes.length>100,id+' missing illustration geometry')
  assert(!drawings.has(shapes)||drawings.get(shapes)===id,id+' reuses the drawing for '+drawings.get(shapes))
  drawings.set(shapes,id)
  if(!await root.locator('.term-layout figure').count()){
   assert(await root.locator('.term-test').count(),id+' has no verification procedure')
   return
  }
  await root.locator('.pair-note[hidden]').waitFor({state:'attached'})
  const photos=await root.locator('.comparison img').evaluateAll(([a,b])=>[
   a.naturalWidth,b.naturalWidth,a.naturalHeight,b.naturalHeight,a.src!==b.src])
  assert(photos[0]>0&&photos[0]===photos[1]&&photos[2]===photos[3]&&photos[4],id+' needs two distinct captures with matching dimensions')
 }
 await ready(legacy.bank)
 const terms=await list.locator('a').evaluateAll(items=>items.map(a=>a.hash.split('/')[1]))
 assert(terms.length>=19&&new Set(terms).size===terms.length)
 assert(!/巨木溪谷|右岸|其他画面/.test(await list.textContent()))
 assert.equal(await page.locator('.spotlight a').count(),3)
 if(process.env.GLOSSARY_SHOT)await page.screenshot({path:process.env.GLOSSARY_SHOT})
 for(const id of [legacy.stretch,legacy.layers,legacy.bank]){
  await page.locator('.spotlight a[href="#glossary/'+id+'"]').click()
  await ready(id)
 }
 await page.locator('figure input[type=checkbox]').uncheck()
 assert(!await page.locator('.spotlight').isVisible())
 await page.getByRole('button',{name:'左右对照'}).click()
 const slider=page.getByRole('slider')
 await slider.press('ArrowRight')
 assert.equal(await slider.inputValue(),'51')
 await page.getByRole('button',{name:'调整后'}).click()
 assert.equal(await page.locator('.comparison img:visible').count(),1)
 assert.match(await page.locator('.comparison img:visible').getAttribute('alt'),/调整后/)
 // Scroll the index and the article independently while both overflow.
 await page.setViewportSize({width:1200,height:610})
 await list.hover()
 await page.mouse.wheel(0,240)
 await page.waitForFunction(()=>document.querySelector('#term-index').scrollTop>0)
 assert.equal(await reader.evaluate(el=>el.scrollTop),0)
 await list.evaluate(el=>{el.scrollTop=100})
 await reader.evaluate(el=>{el.scrollTop=85})
 assert.deepEqual(await page.evaluate(()=>[document.querySelector('#term-index').scrollTop,document.querySelector('.results').scrollTop,scrollY]),[100,85,0])
 for(const id of terms){
  await link(id).click()
  await ready(id)
 }
 assert.equal(drawings.size,terms.length)
 await link('level-of-detail').click()
 await page.locator('.case-pick a[href$="/tuftShadow"]').click()
 await page.locator('.term-layout.grassshadow').waitFor()
 await ready('level-of-detail')
 await page.locator('.case-pick a[href$="/overlappingShadows"]').click()
 await page.locator('.term-layout.overlap').waitFor()
 await ready('level-of-detail')
 await link('volumetric-cloud-shadows').click()
 await page.locator('.case-pick a[href$="/mountainCloud"]').click()
 await page.locator('.term-layout.farcloud').waitFor()
 await ready('volumetric-cloud-shadows')
 const tri='triplanar-mapping'
 await link(tri).click()
 await ready(tri)
 for(const key of ['cliff','shore']){
  await page.locator('.case-pick a[href$="/'+key+'"]').click()
  await page.locator('.case-pick [aria-current][href$="/'+key+'"]').waitFor()
  await ready(tri)
 }
 for(const [query,id] of [['bevel','bevel'],['加权法线','weighted-normals'],['笔触同向','texture-directionality'],['LOD',legacy.grass],['Light Cookie','light-cookie'],['体积云阴影','volumetric-cloud-shadows'],['Z-FIGHTING','z-fighting'],['阴影粉刺','shadow-acne'],['规则三角形','triangulation-artifacts'],['triangulation artifacts','triangulation-artifacts'],['三平面投影',tri],['横纹',legacy.stretch],['橡皮泥',legacy.terrain]]){
  await field.fill(query)
  await ready(id)
 }
 await field.fill('不存在的术语')
 await page.getByRole('link',{name:'查看全部术语'}).click()
 await ready(legacy.bank)
 for(const width of [320,375,390,520,701,790,830,831,960,1091,1201,1366]){
  await page.setViewportSize({width,height:850})
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&['.results','#entries'].every(s=>{
   const el=document.querySelector(s)
   return el.scrollWidth<=el.clientWidth+1
  })),'horizontal overflow at '+width)
  if(!standalone){
   const button=await page.locator('#tabs .record-link').boundingBox()
   assert(button&&button.x+button.width<=width&&button.y<120,'navigation clipped at '+width)
  }
 }
 await page.setViewportSize({width:390,height:844})
 await page.waitForFunction(()=>document.querySelector('[data-diagram]').viewBox.baseVal.height===330)
 assert(!await list.isVisible())
 await page.locator('.term-toggle').tap()
 assert(await list.evaluate(el=>el.scrollHeight>el.clientHeight))
 await link('shadow-acne').tap()
 await ready('shadow-acne')
 assert(!await list.isVisible())
 if(!standalone){
  await page.locator('#tabs [href="#saved"]').click()
  assert.equal(await page.locator('h1').textContent(),'我的收藏')
  assert.equal(await field.getAttribute('placeholder'),'搜索素材或场景')
  assert(!await page.locator('body.reading-terms').count())
 }
 if(!offline){
  for(const [old,id] of Object.entries(legacy)){
   await page.goto(base+'#glossary/'+old)
   await ready(id)
  }
  await page.goto(base+'#glossary/'+tri+'/cliff')
  await page.reload()
  await ready(tri)
  assert(await page.locator('.term-layout.cliff').count())
  assert(requests.every(url=>url.startsWith(base)))
 }else assert.deepEqual(requests,[])
 assert.deepEqual(errors,[])
 console.log(standalone?'Standalone':offline?'Offline':'Web','glossary passed',terms.length,'terms and illustrations, independent scrolling, cases, search, touch and navigation')
}finally{await browser.close()}
