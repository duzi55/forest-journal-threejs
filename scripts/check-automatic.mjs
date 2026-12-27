// Exercise the public controller on the whole catalogue. Then compare the
// actual framebuffer with an independently rendered pair of manual passes.
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {build} from 'esbuild'
import assert from 'node:assert/strict'
import {options} from './options.mjs'
import {levelPlugin,loadCatalogue} from './prepare-levels.mjs'
import {impostorPlugin} from './prepare-impostors.mjs'

const {assets,hasImpostor}=await loadCatalogue()
const requested=process.argv.slice(2)
const ids=assets.filter(a=>a.kind!=='audio'&&(!requested.length||requested.includes(a.id)))
assert.ok(ids.length&&requested.every(id=>ids.some(a=>a.id===id)))
const only=ids.map(a=>a.id)
const source=`
import {Vector3} from 'three'
import {createAutoThumbnail} from './library/create.js'
import {shrinePlan} from './library/scenes.js'
import {setSunDirection} from './src/lighting/light.js'
import {stage} from './library/stage.js'
const tiers=['near','middle','far','impostor']
window.lifecycle=async id=>{
 let attempts=0,errors=0,wakes=0
 const auto=await createAutoThumbnail(id,{},{
  prepare(m){
   if(m.level==='middle'&&++attempts===1)throw Error('Simulated lost level')
   if(m.level==='far')throw Error('Late preparation after dispose')
  },
  failed(){errors++},wake(){wakes++}
 })
 auto.step(250)
 await auto.pending
 for(let i=0;i<80;i++)auto.step(250)
 if(auto.weights.near!==1||errors!==1||attempts!==1)throw Error('Lost fallback or repeated request')
 auto.step(400)
 auto.step(250)
 await auto.pending
 for(let i=0;i<10;i++)auto.step(166,.1)
 if(auto.weights.middle!==1||attempts!==2||wakes!==2)throw Error('Did not recover')
 auto.step(38)
 const late=auto.pending
 if(!late)throw Error('Missing far request')
 auto.dispose()
 await late
 if(wakes!==2||errors!==1)throw Error('Stale callback')
}
window.check=async id=>{
 const bank=new Set(),errors=[]
 const auto=await createAutoThumbnail(id,{},{
  failed:e=>errors.push(e),
  prepare(m){
   bank.add(m)
   const release=m.dispose
   m.dispose=()=>{bank.delete(m);release()}
  }
 })
 const {bounds}=auto.dominant
 const history=[]
 let previous=0
 try{
  for(const size of [32,440]){
   for(let i=0;i<60;i++){
    auto.step(size,.1)
    const weights=auto.weights,group=Object.keys(weights).join('+')
    if(group!==history.at(-1))history.push(group)
    if(Math.abs(Object.values(weights).reduce((a,b)=>a+b)-1)>.00001)throw Error('Invalid coverage')
    const position=tiers.reduce((sum,key,i)=>sum+i*(weights[key]||0),0)
    if(Math.abs(position-previous)>.12501)throw Error('Skipped an overlap')
    previous=position
    if(bank.size>2||!bank.has(auto.dominant))throw Error('Unbounded model count')
    auto.each(m=>{
     if(m.recipe.id!==id||!m.bounds.equals(bounds))throw Error('Lost identity or pivot')
    })
    if(auto.pending)await auto.pending
    else if(!auto.moving)break
    if(errors.length)throw errors[0]
   }
  }
 }finally{auto.dispose()}
 if(bank.size)throw Error('Leaked models')
 return history
}

const side=208,canvas=document.createElement('canvas'),view=stage(canvas)
view.resize(side,side)
const gl=canvas.getContext('webgl2')
const directions=[[-1,.72,.05],[1,.72,.05],[0,.72,1],[0,.72,-1],[0,1,0]]
function pixels(direction){
 if(direction)setSunDirection(new Vector3(...direction))
 view.draw(0)
 const data=new Uint8Array(side*side*4)
 gl.readPixels(0,0,side,side,gl.RGBA,gl.UNSIGNED_BYTE,data)
 if(gl.getError()||gl.isContextLost())throw Error('WebGL readback failed')
 return data
}
window.blend=async({id,card})=>{
 const params={...shrinePlan().find(row=>row.id===id)?.params,wind:0}
 const spans=[243,119,57].slice(0,card?3:2),shots=[]
 for(let i=0;i<=spans.length;i++){
  setSunDirection()
  await view.show(id,params,false,tiers[i])
  shots[i]=spans.map((span,j)=>{
   if(i!==j&&i!==j+1)return
   view.setView({az:.17,tilt:.2,zoom:span/340})
   return directions.map(pixels)
  })
 }
 setSunDirection()
 let arrival,failed
 await view.show(id,params,false,'auto',undefined,{wake:()=>arrival?.(),failed:e=>{failed=e}})
 const result=[]
 for(const [i,span] of spans.entries()){
  view.setView({az:.17,tilt:.2,zoom:span/340})
  const midpoint=()=>[tiers[i],tiers[i+1]].every(key=>Math.abs(view.levels[key]-.5)<.0001)
  for(let j=0;j<18;j++){
   const ready=new Promise(done=>{arrival=done})
   view.draw(.05)
   if(midpoint())break
   if(!view.moving)await Promise.race([ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Level not ready')),30000))])
   if(failed)throw failed
  }
  if(!midpoint())throw Error('Missing midpoint')
  let error=0,count=0,change=0
  const frames=directions.map(pixels)
  // The existing recorder saves one explicit level. A different capture
  // resolution and sun angle must not leak back into the blended preview.
  if(id==='tree.pine'){
   const take=view.capture()
   if(!(view.levels[take.view.level]>=.5))throw Error('Recording lost its source level')
   take.render({angle:57,hour:15,seconds:.2},160,90)
   take.restore()
   if(!midpoint()||canvas.width!==side||canvas.height!==side)throw Error('Recording changed zoom')
   const restored=pixels(),expected=frames.at(-1)
   if(restored.some((value,j)=>Math.abs(value-expected[j])>1))throw Error('Recording changed the preview')
  }
  for(const [k,frame] of frames.entries()){
   const a=shots[i][i][k],b=shots[i+1][i][k]
   for(let j=0;j<frame.length;j+=4){
    if(!a[j+3]&&!b[j+3]&&!frame[j+3])continue
    for(let c=j;c<j+4;c++){
     error+=Math.abs((a[c]+b[c])/2-frame[c])
     change+=Math.abs(frame[c]-frames[0][c])
     count++
    }
   }
  }
  if(!count||change/count<.1||error/count>1)throw Error('Incorrect lighting or opacity at '+span+'px: '+error/count)
  result.push(+(error/count).toFixed(3))
 }
 view.release()
 return result
}
`
const bundle=await build({...options,plugins:[await levelPlugin({only}),await impostorPlugin({only})],stdin:{resolveDir:process.cwd(),contents:source}})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--disable-accelerated-2d-canvas','--enable-unsafe-swiftshader','--use-angle=swiftshader','--use-gl=angle']
})
try{
 const page=await browser.newPage({offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 await page.evaluate(id=>window.lifecycle(id),only[0])
 for(const asset of ids){
  const {id}=asset
  const expected=['near','near+middle','middle','middle+far','far']
  if(hasImpostor(asset))expected.push('far+impostor','impostor')
  const history=await page.evaluate(id=>window.check(id),id)
  assert.deepEqual(history,[...expected,...expected.slice(0,-1).reverse()],id)
  console.log(id,'round trip',expected.at(-1))
  if(['tree.pine','tree.honey-crown','plant.sword-rosette'].includes(id)){
   const means=await page.evaluate(spec=>window.blend(spec),{id,card:hasImpostor(asset)})
   console.log(id,'five light directions, mean absolute RGBA error',means)
  }
  assert.deepEqual(errors,[])
 }
 console.log(ids.length,'assets passed,',ids.filter(hasImpostor).length,'with impostors')
}finally{await browser.close()}
