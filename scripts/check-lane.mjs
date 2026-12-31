// Render the production player in memory. Freeze the wind before comparing
// changes in sunlight, framing and the round trip along the lane.
import {strict as assert} from 'node:assert'
import {existsSync,writeFileSync} from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {options} from './options.mjs'
import {testPlayer} from './test-scenes.mjs'
import {renderSceneHTML} from './scene-template.mjs'

const bundle=await build({...options,stdin:testPlayer(`
 import {setSunDirection} from '../lighting/light.js'
 import {lanePlan,laneTree} from '../../library/scenes.js'
 let first,original
 function draw(){
  renderer.info.reset()
  const start=performance.now()
  drawScene(start)
  const pixels=new Uint8Array(canvas.width*canvas.height*4)
  gl.readPixels(0,0,canvas.width,canvas.height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  const ms=performance.now()-start
  if(gl.isContextLost()||gl.getError())throw Error('Readback failed')
  if(!original){
   original=scene.children.slice()
   first=pixels
  }
  let blank=0,red=0,changed=0
  for(let i=0;i<pixels.length;i+=4){
   const x=(i/4%canvas.width)/canvas.width,y=1-Math.floor(i/4/canvas.width)/canvas.height
   if(x<.31&&y<.286&&pixels[i+1]>232)blank++
   if(y<.46&&pixels[i]>162&&pixels[i]>pixels[i+1]+78)red++
   if(Math.abs(first[i]-pixels[i])>5)changed++
  }
  const area=canvas.width*canvas.height,v=new T.Vector3(laneTree.x,0,laneTree.z).project(shown)
  const {calls,triangles}=renderer.info.render
  return {blank:blank/area,red:red/area,delta:changed/area,x:(1+v.x)/2,y:(1-v.y)/2,
   stable:original.every(o=>scene.children.includes(o)),memory:{...renderer.info.memory},calls,triangles,ms}
 }
 renderer.info.autoReset=false
 wind.value=0
 window.lane={
  frame(dir,t=0){
   const bar=$('distance')
   bar.value=t*1000;bar.dispatchEvent(new Event('input'))
   setSunDirection(dir?new T.Vector3(...dir):null)
   return draw()
  },
  route(){
   for(let i=0;i<=100;i++){
    const bar=$('distance')
    bar.value=i*10;bar.dispatchEvent(new Event('input'))
    const {x,y,z}=walk.update(0).position
    if(view.flight.blocked(x,z,y))throw Error('Blocked path at '+i)
   }
   return lanePlan().every(({id})=>scene.children.some(c=>c.userData.recipe?.id===id))
  },
  release(){
   const pass=optics.finish
   let released=false
   const dispose=pass.dispose
   pass.dispose=()=>{released=true;dispose()}
   loadScene('trees')
   drawScene(performance.now())
   return released&&!optics.finish&&light.lampCount.value===0
  },
  shot(){resize();draw();return canvas.toDataURL('image/png')}
 }
`)})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const errors=[]
 const page=await browser.newPage({viewport:{width:270,height:480},offline:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',entry=>{if(entry.type()==='error')errors.push(entry.text().slice(0,800))})
 await page.setContent(renderSceneHTML({preset:'vermilion-lane'}))
 await page.evaluate(()=>{window.requestAnimationFrame=()=>1})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const frame=(dir,t)=>page.evaluate(([dir,t])=>window.lane.frame(dir,t),[dir,t])
 const start=await frame()
 console.log('Opening',start)
 assert(start.blank>.084&&start.red>.087,'lost the white space or the vermilion canopy')
 assert(Math.abs(start.x-.84)<.025&&Math.abs(start.y-.884)<.018,'root moved')
 assert(await page.evaluate(()=>window.lane.route()))
 const ms=[]
 for(const xz of [[-1,0],[1,0],[0,1],[0,-1],[0,0]]){
  const result=await frame([xz[0],.74,xz[1]])
  assert(result.stable&&result.delta>.03,'lighting did not change in place')
  ms.push(Math.round(result.ms))
 }
 assert.equal((await frame()).delta,0)
 const walking=[]
 for(const t of [.05,.11,.17,.26,.34,.47,.62,.78,.95,1]){
  const s=await frame(null,t)
  assert(s.stable&&s.delta>.025)
  walking.push([Math.round(s.ms),s.calls,s.triangles])
 }
 const end=await frame()
 console.log('Sun with readback (ms)',ms,'walk [ms, calls, triangles]',walking,'return',end)
 assert.equal(end.delta,0)
 assert.deepEqual(end.memory,start.memory)
 if(process.env.LANE_SHOT){
  await page.setViewportSize({width:876,height:1552})
  const data=await page.evaluate(()=>window.lane.shot())
  writeFileSync(process.env.LANE_SHOT,Buffer.from(data.split(',')[1],'base64'))
 }
 assert(await page.evaluate(()=>window.lane.release()),'paper pass or lanterns still active after exit')
 assert.deepEqual(errors,[])
 console.log('Lane composition, five-way lighting, walk, return and release passed')
}finally{await browser.close()}
