import {build} from 'esbuild'
import {strict as assert} from 'node:assert'
import {readFileSync,existsSync} from 'node:fs'
import {chromium} from 'playwright'
const bundle=await build({stdin:{contents:"export {scenes} from './library/scenes.js'; export {sceneCredits,creditLabel} from './library/scene-credits.js'; export {renderSceneCredit} from './src/ui/scene-credit.js';",resolveDir:process.cwd(),loader:'js'},bundle:true,format:'esm',platform:'browser',write:false})
const mod=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const docs=readFileSync('docs/SCENE_CREDITS.md','utf8')
assert.deepEqual(Object.keys(mod.sceneCredits).sort(),mod.scenes.map(s=>s.id).sort())
for(const s of mod.scenes){
 assert.ok(s.credit,s.id+' missing credit')
 assert.ok(docs.includes(s.id+'.html'),s.id+' missing doc')
 assert.ok(['post-verified','watermark-verified','source-pending','no-specific-source-recorded'].includes(s.credit.status))
 if(s.credit.url){assert.ok(s.credit.url.startsWith('https://'));assert.ok(docs.includes(s.credit.url))}
 if(s.credit.account)assert.ok(docs.includes(s.credit.account))
}
assert.equal(mod.sceneCredits['golden-field'].account,'Yezzzi_')
assert.equal(mod.sceneCredits['stump-valley'].account,'94177799043')
const court=mod.sceneCredits['jade-alley']
assert.equal(court.entrance.status,'source-pending')
assert.equal(court.status,'post-verified')
assert.equal(court.publisher,'李小果hub')
const row=docs.split('\n').find(line=>line.includes('jade-alley.html'))
assert.ok(row.includes('院门前')&&row.includes('院门后')&&row.includes(court.url))
console.log('PASS credits catalogue, provenance and document parity: '+mod.scenes.length+' scenes')
if(process.argv.includes('--static'))process.exit(0)

const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||['/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync),args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1280,height:800}})
 await page.setContent('<details id="c" hidden></details><script type="module">import {scenes,renderSceneCredit} from "data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64')+'"; window.scenes=Object.fromEntries(scenes.map(x=>[x.id,x]));window.draw=(id)=>renderSceneCredit(document.querySelector("#c"),window.scenes[id]?.credit);window.draw("jade-alley");</script>')
 await page.waitForFunction(()=>typeof window.draw==='function')
 assert.match(await page.locator('#c summary').textContent(),/李小果hub/)
 await page.locator('#c summary').click()
 const details=await page.locator('#c .credit-body').textContent()
 assert.ok(details.includes(court.entrance.detail)&&details.includes(court.detail))
 assert.ok(await page.locator('#c a[href="https://xhslink.com/o/27CjDpqoTbO"]').isVisible())
 for(const [id,account] of [['golden-field','Yezzzi_'],['stump-valley','94177799043']]){
  await page.evaluate(id=>window.draw(id),id)
  assert.match(await page.locator('#c summary').textContent(),new RegExp(account))
  assert.equal(await page.locator('#c').getAttribute('open'),null)
  await page.locator('#c summary').click()
  assert.ok((await page.locator('#c .credit-body').textContent()).includes(account))
 }
 await page.evaluate(()=>window.draw('giants'))
 assert.match(await page.locator('#c summary').textContent(),/来源待核实/)
 assert.equal(await page.locator('#c a').count(),1)
 await page.evaluate(()=>window.draw('test-only'))
 assert.ok(await page.locator('#c').isHidden())
 console.log('PASS interactive credits expanded, source link and scene-switch clearing')
}finally{await browser.close()}
