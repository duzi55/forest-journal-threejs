// Simulate the Pages subpath without a running server or network access.
import {chromium} from 'playwright'
import {openTestScene} from './test-scenes.mjs'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const base='https://duzi55.github.io/forest-journal-threejs/'
const counter='https://countapi.mileshilliard.com/api/v1/'
const hits=[],reads=[]
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.setDefaultTimeout(90000)
 const errors=[],files=new Map()
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 await page.route('**/*',route=>{
  const url=route.request().url()
  // Mock the counter in this offline browser. No test traffic goes to production.
  if(url.startsWith(counter)){
   const [op,key]=url.slice(counter.length).split('/')
   const increment=op==='hit'
   const req=route.request()
   assert.equal(req.method(),increment?'POST':'GET')
   assert.equal(req.headers().referer,undefined)
   assert.equal(req.headers().cookie,undefined)
   assert.equal(req.postData(),null)
   const id=key.replace(/^duzi55-mygames-v1-/,'')
   ;(increment?hits:reads).push(id)
   const value=increment?(id==='site'?12345:88):87
   return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{key,value}})
  }
  const path=url.slice(base.length).split('?')[0]||'index.html'
  if(!url.startsWith(base)||path.includes('..')||!existsSync('dist/'+path)){
   errors.push('Unexpected request '+url);return route.abort()
  }
  files.set(path,readFileSync('dist/'+path))
  return route.fulfill({path:'dist/'+path})
 })
 await page.goto(base)
 await page.waitForSelector('#entries .landscape')
 await page.waitForLoadState('networkidle')
 assert.equal(await page.locator('h1').textContent(),'微缩场景集')
 assert.equal(await page.locator('nav [aria-current]').getAttribute('href'),'#scenes')
 const cards=await page.locator('#entries .hit').evaluateAll(links=>links.map(a=>a.hash.split('/')[1]))
 assert(cards.includes('golden-field')&&!cards.includes('grove'))
 assert(cards.includes('stump-valley')&&existsSync('dist/scenes/stump-valley.html'))
 assert.equal(cards.filter(id=>id==='jade-alley').length,1)
 assert.equal(cards.filter(id=>id==='snow-lane').length,1)
 assert(existsSync('dist/scenes/snow-lane.html'))
 for(const id of ['hedgerow','coast','vermilion-lane']){
  assert(!cards.includes(id))
  assert(!existsSync('dist/scenes/'+id+'.html'))
  assert(!existsSync('dist/library/thumbs/'+id+'.webp'))
 }
 assert(cards.includes('shrine')&&cards.includes('camp')&&cards.includes('forest'))
 assert.deepEqual(hits,['site'])
 assert.deepEqual(reads.sort(),cards.map(id=>'scene-'+id).sort())
 assert.equal(await page.locator('[data-views="site"]').textContent(),'全站访问 12,345 次')
 let raw=0,gzip=0,code=0
 for(const [path,body] of files){
  assert(!path.endsWith('.mp3')&&!path.startsWith('scene.html')&&!path.startsWith('js/scenes/')&&!path.startsWith('js/assets/')&&!path.startsWith('js/levels/'))
  if(path.startsWith('library/thumbs/'))assert(cards.includes(path.split('/').pop().slice(0,-5)))
  const text=/\.(js|css|html)$/.test(path)
  if(text)code+=body.length
  raw+=body.length
  gzip+=text?gzipSync(body).length:body.length
 }
 assert([...files.keys()].some(p=>p.startsWith('styles/gallery-')))
 console.log('Home',{requests:files.size,raw,gzip,code,cards})
 assert(code<150000,'Initial HTML, CSS and JavaScript should not include 3D or inline media')
 assert.deepEqual(errors,[])
 if(process.env.HOME_SHOT)await page.screenshot({path:process.env.HOME_SHOT})
 await page.setViewportSize({width:680,height:480})
 // Withhold just the shrine module. The progress UI must stay usable until
 // the chosen module arrives, even if the common renderer is already cached.
 let release
 const hold=new Promise(resolve=>{release=resolve})
 await page.route('**/js/scenes/shrine-*.js',async route=>{await hold;await route.fallback()})
 await page.locator('[href="#scene/shrine"]').first().click()
 const progress=page.locator('#world [role=progressbar]')
 await progress.waitFor()
 await page.waitForFunction(()=>Number(document.querySelector('[role=progressbar]').getAttribute('aria-valuenow'))>5)
 assert.equal(await page.locator('.gl-label').textContent(),'四季山门')
 assert(Number(await progress.getAttribute('aria-valuenow'))<100)
 if(process.env.LOADING_SHOT)await page.screenshot({path:process.env.LOADING_SHOT})
 assert.deepEqual(hits,['site'])
 release()
 await progress.waitFor({state:'hidden'})
 assert.equal(await progress.getAttribute('aria-valuenow'),'100')
 const requestedScenes=()=>[...files.keys()].filter(f=>f.startsWith('js/scenes/'))
 assert.equal(requestedScenes().length,1)
 assert(requestedScenes()[0].startsWith('js/scenes/shrine-'))
 assert([...files.keys()].some(p=>p.startsWith('styles/scene-')))
 assert(![...files.keys()].some(path=>path.endsWith('.mp3')&&!path.endsWith('/steps.mp3')))
 const frame=page.frameLocator('#world iframe')
 await frame.locator('#music').waitFor()
 await frame.locator('#mode option[value="shrine"]:checked').waitFor({state:'attached'})
 assert.equal(await frame.locator('#mode').inputValue(),'shrine')
 await page.waitForFunction(()=>document.querySelector('[data-views="scene-shrine"]').textContent==='88 次浏览')
 assert.deepEqual(hits,['site','scene-shrine'])
 assert(!await frame.locator('.orb').isVisible())
 console.log('Scene ready, visits counted once')
 assert(files.has('scene.html'))
 await page.locator('.worldbar [data-cmd=close]').click()
 await page.waitForSelector('#world iframe',{state:'detached'})
 await page.locator('nav [href="#assets/tree"]').click()
 await page.locator('#entries [href="#asset/tree.pine"]').click()
 await page.waitForSelector('#inspect[open] .loading[hidden]',{state:'attached'})
 // Only the tree asset category chunk should load; camp/animal/shrine/nature stay unloaded.
 const assetChunks=()=>[...files.keys()].filter(f=>f.startsWith('js/assets/'))
 assert.equal(assetChunks().length,1)
 assert(assetChunks()[0].startsWith('js/assets/tree-'))
 const levels=()=>[...files.keys()].filter(p=>p.startsWith('js/levels/'))
 const atlases=()=>[...files.keys()].filter(p=>p.startsWith('js/impostors/'))
 assert.equal(atlases().length,0)
 assert.equal(levels().length,0)
 assert.equal(await page.locator('[data-level=near]').getAttribute('aria-pressed'),'true')
 assert(!await page.locator('#inspect .orb').isVisible())
 await page.locator('#inspect .light-toggle').click()
 assert(await page.locator('#inspect .orb').isVisible())
 for(const name of ['far','middle','near','impostor']){
  await page.locator('[data-level='+name+']').click()
  await page.waitForSelector('#inspect[open] .loading[hidden]',{state:'attached'})
  assert.equal(await page.locator('[data-level='+name+']').getAttribute('aria-pressed'),'true')
  assert(await page.locator('#inspect #capture').isEnabled())
  assert(await page.evaluate(()=>{
   const a=document.querySelector('#inspect .controls').getBoundingClientRect()
   const b=document.querySelector('#inspect .levels').getBoundingClientRect()
   return a.right<=b.left||a.top>=b.bottom
  }),'preview controls overlap')
  assert(await page.locator('#inspect .orb').isVisible())
  assert.equal(levels().length,name==='far'?1:2)
  if(name==='impostor'){
   assert.equal(atlases().length,1)
   assert.match(atlases()[0],/^js\/impostors\/tree\.pine-[A-Z0-9]{8}\.js$/)
  }else{
   assert.equal(atlases().length,0)
   if(name!=='near')assert(levels().at(-1).startsWith('js/levels/tree.pine.'+name+'-'))
  }
 }
 await page.setViewportSize({width:390,height:844})
 const sun=page.locator('#inspect .orb')
 await sun.press('ArrowRight')
 await sun.blur()
 await page.mouse.move(2,2)
 const reset=page.locator('#inspect .reset-light')
 await reset.waitFor()
 const strip=await page.locator('#inspect .levels').boundingBox()
 assert(strip.y+strip.height<=(await reset.boundingBox()).y,'light reset covers the level controls')
 await reset.click()
 await page.locator('#inspect .light-toggle').click()
 assert(!await sun.isVisible())
 // A single large wheel gesture must pass through each pair, even when
 // the clock is stopped and a level still needs to arrive over the network.
 async function zoomLevels(expected){
  const wind=page.locator('#inspect [data-key=wind]')
  if(await wind.count())await wind.fill('0')
  await page.locator('[data-level=auto]').click()
  await page.waitForSelector('#inspect .loading[hidden]',{state:'attached'})
  const settled=level=>page.waitForFunction(level=>{
   const active=document.querySelectorAll('#inspect [data-weight]')
   return active.length===1&&active[0].dataset.level===level
  },level)
  await settled('near')
  await page.evaluate(()=>{
   const picker=document.querySelector('#inspect .levels')
   const history=[]
   function read(){
    const group=Array.from(picker.querySelectorAll('[data-weight]'),el=>el.dataset)
    const names=group.map(d=>d.level).join('+')
    if(history.at(-1)!==names)history.push(names)
    if(Math.abs(group.reduce((n,d)=>n+Number(d.weight),0)-1)>.0011)throw Error('Inconsistent level weights')
   }
   const observer=new MutationObserver(read)
   observer.observe(picker,{attributes:true,attributeFilter:['data-weight'],subtree:true})
   window.finishZoom=()=>{observer.disconnect();return history}
   read()
   document.querySelector('#inspect canvas').dispatchEvent(new WheelEvent('wheel',{deltaY:2400}))
  })
  await settled(expected.at(-1))
  await page.locator('#inspect [data-cmd=recenter]').click()
  await settled('near')
  const history=await page.evaluate(()=>window.finishZoom())
  assert.deepEqual(history,[...expected,...expected.slice(0,-1).reverse()])
  assert.equal(await page.locator('[data-level=auto]').getAttribute('aria-pressed'),'true')
  await page.locator('[data-level=middle]').click()
  await page.waitForSelector('#inspect .loading[hidden]',{state:'attached'})
  assert.equal(await page.locator('#inspect [data-weight]').count(),0)
  console.log('Automatic zoom',history.join(' → '))
 }
 await zoomLevels(['near','near+middle','middle','middle+far','far','far+impostor','impostor'])
 await page.locator('#inspect .close').click()
 await page.setViewportSize({width:1440,height:900})
 // Switching to camp category loads the camp chunk on demand.
 await page.locator('aside [href="#assets/camp"]').click()
 await page.locator('#entries [href="#asset/camp.pail"]').click()
 await page.waitForSelector('#inspect[open] .loading[hidden]',{state:'attached'})
 assert.equal(await page.locator('[data-level=near]').getAttribute('aria-pressed'),'true')
 assert.equal(await page.locator('[data-level=impostor]').count(),0)
 assert(assetChunks().some(f=>f.startsWith('js/assets/camp-')))
 assert(!assetChunks().some(f=>f.startsWith('js/assets/animal-')||f.startsWith('js/assets/shrine-')))
 await zoomLevels(['near','near+middle','middle','middle+far','far'])
 assert.equal(atlases().length,1,'an object with no impostor must stop at far')
 await page.locator('#inspect .close').click()
 // A winter bank is a reusable style on the original cloud. Its
 // catalogue recipe must survive changing detail and exporting it.
 await page.locator('aside [href="#assets/sky"]').click()
 await page.locator('#entries [href="#asset/sky.fractus"]').click()
 await page.waitForSelector('#inspect[open] .loading[hidden]',{state:'attached'})
 const style=page.locator('#params select[data-key=cloudStyle]')
 assert.equal(await style.inputValue(),'0')
 await style.selectOption('2')
 await page.waitForSelector('#inspect #capture:enabled')
 await page.locator('#inspect [data-level=middle]').click()
 await page.waitForSelector('#inspect .loading[hidden]',{state:'attached'})
 assert.equal(await style.inputValue(),'2')
 const download=page.waitForEvent('download')
 await page.locator('#inspect #download').click()
 const cloud=JSON.parse(readFileSync(await (await download).path(),'utf8'))
 assert.equal(cloud.id,'sky.fractus')
 assert.equal(cloud.params.cloudStyle,2)
 await page.locator('#inspect #restore').click()
 assert.equal(await style.inputValue(),'0')
 await page.locator('#inspect .close').click()
 await page.locator('aside [href="#assets/music"]').click()
 await page.locator('#entries .hit').first().click()
 await page.waitForFunction(()=>document.querySelector('#inspect audio')?.readyState>0)
 const musicId=await page.locator('#inspect .ids code').textContent()
 const song=JSON.parse(readFileSync('library/manifest.json')).assets.find(a=>a.id===musicId)
 assert.equal(await page.locator('#inspect .asset-guide p').textContent(),song.guide.intro)
 assert.equal(await page.locator('#inspect .asset-guide details').count(),0)
 assert([...files.keys()].some(file=>file.endsWith('.mp3')))
 await page.locator('#inspect .close').click()
 await page.locator('.brand').click()
 await page.locator('nav [href="#scenes"][aria-current]').waitFor()
 assert.deepEqual(hits,['site','scene-shrine'])
 assert.equal(reads.length,cards.length)
 assert.equal(await page.locator('[data-views="scene-shrine"]').textContent(),'88 次浏览')
 assert.deepEqual(errors,[])
 console.log('Web scene, categorized preview, music and home navigation passed')
 // Verify direct categorized standalone scene page (dist/scenes/trees.html).
 const direct=await browser.newPage({viewport:{width:640,height:480}})
 const directFiles=new Set()
 direct.on('pageerror',e=>errors.push(e.message))
 direct.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 await direct.route('**/*',route=>{
  const url=route.request().url()
  if(url.startsWith(counter))return route.fulfill({headers:{'access-control-allow-origin':'*'},json:{key:'mock',value:1}})
  const path=url.slice(base.length).split('?')[0]||'index.html'
  if(!url.startsWith(base)||path.includes('..')||!existsSync('dist/'+path)){
   errors.push('Direct unexpected request '+url);return route.abort()
  }
  directFiles.add(path)
  return route.fulfill({path:'dist/'+path})
 })
 await direct.goto(base+'scenes/trees.html')
 await direct.locator('.grove-loading').waitFor({state:'hidden'})
 assert.equal(await direct.locator('#mode').inputValue(),'trees')
 assert([...directFiles].some(f=>f.startsWith('js/scenes/trees-')))
 assert(![...directFiles].some(f=>f.startsWith('js/scenes/shrine-')||f.startsWith('js/scenes/giants-')))
 for(const id of ['hedgerow','coast'])assert.equal(await direct.locator('#mode option[value="'+id+'"]').count(),0)
 // The retired hedge walk remains a load-on-approach regression fixture.
 direct.setDefaultTimeout(90000)
 const requested=await openTestScene(direct,'hedgerow')
 assert(![...requested].some(f=>/^tree-|\.middle-|\.far-/.test(f)))
 async function seek(value,match){
  const arrival=direct.waitForRequest(r=>match.test(r.url()))
  await direct.locator('#distance').evaluate((bar,n)=>{
   bar.value=n;bar.dispatchEvent(new Event('input'))
  },value)
  await arrival
 }
 await seek(580,/\/tree\..+\.middle-/)
 assert(![...requested].some(f=>f.startsWith('tree-')))
 await seek(950,/\/tree-/)
 assert(![...requested].some(f=>f.includes('.far-')))
 console.log('Distant, middle and original tree requests passed')
 await direct.close()
 console.log('Direct categorized scene page passed')
 // A blocked counter must leave the gallery usable. Other deployments
 // should never even attempt to contact the public service.
 const fallback=await browser.newPage({viewport:{width:375,height:810}})
 const preview='https://preview.invalid/mygames/'
 let blocked=0
 fallback.on('pageerror',e=>errors.push(e.message))
 await fallback.route('**/*',route=>{
  const url=route.request().url()
  if(url.startsWith(counter)){blocked++;return route.abort()}
  const root=[base,preview].find(prefix=>url.startsWith(prefix))
  if(!root)return route.abort()
  return route.fulfill({path:'dist/'+(url.slice(root.length)||'index.html')})
 })
 for(const url of [base,preview]){
  await fallback.goto(url,{waitUntil:'networkidle'})
  assert.equal(blocked,cards.length+1)
  assert.equal(await fallback.locator('[data-views="site"]').textContent(),'实时三维漫游')
  assert.deepEqual(await fallback.locator('.view-count').allTextContents(),cards.map(()=>''))
  await fallback.locator('nav [href="#assets/tree"]').click()
  await fallback.locator('#entries [href="#asset/tree.pine"]').waitFor()
 }
 assert.deepEqual(errors,[])
 console.log('Blocked counters and non-production gallery passed')
}finally{await browser.close()}
