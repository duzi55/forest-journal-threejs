// Opt in only from a browser test. The gallery, recorder and published
// scene loader never import these fixtures or offer a switch to them.
import {build} from 'esbuild'
import {readFileSync} from 'node:fs'
import {basename} from 'node:path'
import {options} from './options.mjs'
import {renderSceneHTML} from './scene-template.mjs'
import {levelPlugin,loadCatalogue} from './prepare-levels.mjs'
import {impostorPlugin} from './prepare-impostors.mjs'

export function testPlayer(tail=''){
 return {resolveDir:process.cwd()+'/src/core',contents:`
  import * as testCoast from '../scenes/coast/index.js'
  import * as testHedges from '../scenes/hedgerow/index.js'
  import {testScenes} from '../../library/scenes.js'
  Object.assign(plans,{coast:testCoast,hedgerow:testHedges})
  for(const fixture of testScenes())sceneById[fixture.id]=fixture
  ${readFileSync('src/core/main.js','utf8')}
  ${tail}
 `}
}

// Serve the real dynamic imports to Playwright from memory only. The
// vegetation test must still observe when each level is first requested.
export async function openTestScene(page,id){
 const {testScenes}=await loadCatalogue()
 const {refs:only}=testScenes().find(scene=>scene.id===id)
 const plugins=id==='hedgerow'?[await levelPlugin({only}),await impostorPlugin({only})]:[]
 const bundle=await build({...options,stdin:testPlayer(),plugins,splitting:true,format:'esm',
  outdir:'fixtures',entryNames:'runtime',chunkNames:'[name]-[hash]'})
 const files=new Map(bundle.outputFiles.map(f=>[basename(f.path),f.text]))
 const url='https://scene-test.invalid/'
 const requests=new Set()
 await page.route(url+'**',route=>{
  const path=route.request().url().slice(url.length)
  if(!path)return route.fulfill({contentType:'text/html; charset=utf-8',
   body:renderSceneHTML({preset:id,appScript:'<script type="module" src="runtime.js"></script>'})})
  if(!files.has(path))return route.abort()
  requests.add(path)
  return route.fulfill({contentType:'text/javascript; charset=utf-8',body:files.get(path)})
 })
 await page.goto(url)
 await page.waitForFunction(id=>document.body.matches('.walking')&&document.querySelector('#mode').value===id,id)
 return requests
}
