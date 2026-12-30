// Standalone GitHub Pages smoke test for the Godot gallery (Playwright).
// Usage: OUT_DIR=<output-dir> node scripts/check-godot-web.mjs [url]
// Optional: IDS=house.farm,tree.silver-birch limits the views to one or both.
// Optional: EXTRA_ID=<asset-id> adds another ?asset= view when IDS is unset.
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'

const baseUrl=process.argv[2]||'http://127.0.0.1:4197/forest-journal-threejs/godot/'
const outDir=resolve(process.env.OUT_DIR||process.cwd())
const envIds=(process.env.IDS||'').split(',').map(value=>value.trim()).filter(Boolean)
const ids=envIds.length?[...new Set(envIds)]:['house.farm','tree.silver-birch']
const extraId=envIds.length?'':(process.env.EXTRA_ID||'').trim()
if(extraId&&!ids.includes(extraId))ids.push(extraId)
const MODEL_TIMEOUT=100000
const LOAD_TIMEOUT=165000
const ERROR_WAIT=2000
const RENDER_WAIT=5000
const MAX_ENTRIES=20
const MAX_TEXT=400

const consoleErrors=[]
const godotErrors=[]
const pageErrors=[]
const failedRequests=[]
const failures=[]
const views=[]
let wasmResponse=null
let browser=null
let closing=false
let activeId=ids[0]||'check'
let loadWaiter=null

function clipText(value){
 const text=String(value??'').replace(/\s+/g,' ').trim()
 if(!text)return ''
 return text.length>MAX_TEXT?text.slice(0,MAX_TEXT)+'…':text
}
function pushUnique(list,value){
 const clipped=clipText(value)
 if(!clipped)return
 if(list.length<MAX_ENTRIES&&!list.includes(clipped))list.push(clipped)
}
function logProgress(id,message){
 console.error(`[${id}] ${message}`)
}
function createLoadWaiter(id){
 const marker=`gallery: web loaded ${id}`
 const startedAt=Date.now()
 let settled=false
 let resolveMarker=null
 let triggerError=null
 let timeoutTimer=null
 let errorTimer=null
 const markerPromise=new Promise(resolve=>{resolveMarker=resolve})
 const errorPromise=new Promise(resolve=>{
  triggerError=detail=>{
   if(settled||errorTimer)return
   errorTimer=setTimeout(()=>resolve({status:'error',detail:clipText(detail)}),ERROR_WAIT)
  }
 })
 const timeoutPromise=new Promise(resolve=>{
  timeoutTimer=setTimeout(()=>resolve({status:'timeout'}),LOAD_TIMEOUT)
 })
 const promise=Promise.race([markerPromise,errorPromise,timeoutPromise]).then(result=>{
  settled=true
  clearTimeout(timeoutTimer)
  if(errorTimer)clearTimeout(errorTimer)
  return {...result,waitMs:Date.now()-startedAt}
 })
 return {
  promise,
  onConsole(text){
   if(settled)return
   if(text.includes(marker))resolveMarker({status:'loaded'})
  },
  onError(detail){
   if(settled)return
   triggerError(detail)
  }
 }
}
function shortUrl(value){
 try{const url=new URL(value);return url.host+url.pathname+url.search}catch{return String(value)}
}
function errorLine(error){
 return String(error?.stack||error?.message||error).split('\n').slice(0,2).join(' | ').slice(0,MAX_TEXT)
}
function isGodotFailure(text){
 return /\bSCRIPT ERROR\b/.test(text)
  ||/\bSHADER ERROR\b/i.test(text)
  ||/\bshader\b[^\n]*\b(?:error|failed|failure)\b/i.test(text)
  ||/\b(?:error|failed|failure)\b[^\n]*\bshader\b/i.test(text)
}
function viewUrl(id){
 const url=new URL(baseUrl)
 url.searchParams.set('asset',id)
 return url.href
}

try{
 mkdirSync(outDir,{recursive:true})
 browser=await chromium.launch({
  executablePath:process.env.CHROME_BIN||'/usr/bin/chromium',
  headless:true,
  args:['--enable-unsafe-swiftshader','--use-angle=swiftshader']
 })
 const context=await browser.newContext({viewport:{width:1280,height:900}})
 const page=await context.newPage()

 page.on('console',message=>{
  const text=message.text()
  const type=message.type()
  const consoleError=type==='error'||type==='assert'
  const godotFailure=isGodotFailure(text)
  if(consoleError){
   pushUnique(consoleErrors,`${type}: ${text}`)
   logProgress(activeId,`console ${type}: ${clipText(text)}`)
  }
  if(godotFailure){
   pushUnique(godotErrors,text)
   if(!consoleError)logProgress(activeId,`Godot error: ${clipText(text)}`)
  }
  if(loadWaiter){
   loadWaiter.onConsole(text)
   if(consoleError||godotFailure)loadWaiter.onError(`${type}: ${text}`)
  }
 })
 page.on('pageerror',error=>{
  if(closing)return
  const line=errorLine(error)
  pushUnique(pageErrors,line)
  logProgress(activeId,`page error: ${line}`)
  if(loadWaiter)loadWaiter.onError(`page error: ${line}`)
 })
 page.on('requestfailed',request=>{
  if(closing)return
  const failure=request.failure()
  const entry=`${request.method()} ${shortUrl(request.url())}: ${failure?.errorText||'failed'}`
  pushUnique(failedRequests,entry)
  logProgress(activeId,`request failed: ${entry}`)
 })
 page.on('response',response=>{
  if(!response.ok())return
  try{
   if(new URL(response.url()).pathname.endsWith('.wasm')&&!wasmResponse){
    wasmResponse={
     url:shortUrl(response.url()),
     status:response.status(),
     contentType:response.headers()['content-type']||null
    }
   }
  }catch{}
 })

 for(const id of ids){
  activeId=id
  const url=viewUrl(id)
  const model=`models/${id}.scn`
  let modelResponse=null
  let modelWaitError=null
  let navigationError=null
  let screenshot=null

  loadWaiter=createLoadWaiter(id)
  const pendingLoad=loadWaiter.promise.then(result=>{
   if(result.status==='loaded')
    logProgress(id,`Godot load marker seen after ${result.waitMs}ms`)
   else if(result.status==='error')
    logProgress(id,`load wait stopped ${ERROR_WAIT}ms after error (${result.waitMs}ms): ${result.detail||'unknown error'}; taking screenshot`)
   else
    logProgress(id,`load marker timeout after ${result.waitMs}ms; taking screenshot`)
   return result
  })

  logProgress(id,`navigating to ${url}`)
  const pendingModel=page.waitForResponse(response=>{
   try{return new URL(response.url()).pathname.endsWith(`/models/${id}.scn`)}catch{return false}
  },{timeout:MODEL_TIMEOUT}).then(response=>{
   logProgress(id,`model response HTTP ${response.status()} for ${model}`)
   return response
  }).catch(error=>{
   modelWaitError=errorLine(error)
   logProgress(id,`model response wait failed: ${modelWaitError}`)
   return null
  })

  try{
   await page.goto(url,{waitUntil:'domcontentloaded',timeout:MODEL_TIMEOUT})
  }catch(error){
   navigationError=errorLine(error)
   failures.push(`${id}: navigation failed: ${navigationError}`)
   logProgress(id,`navigation failed: ${navigationError}`)
  }

  const [loadResult,response]=await Promise.all([pendingLoad,pendingModel])
  loadWaiter=null
  if(loadResult.status!=='loaded')failures.push(`${id}: load failed: ${loadResult.status}`)
  const modelOk=!!response&&response.ok()
  if(modelOk){
   modelResponse={url:shortUrl(response.url()),status:response.status()}
   logProgress(id,`model loaded: ${model}`)
  }else{
   const detail=response?`HTTP ${response.status()}`:(modelWaitError||'no response')
   failures.push(`${id}: missing successful ${model} (${detail})`)
   logProgress(id,`missing successful ${model} (${detail})`)
  }

  const renderWaitMs=loadResult.status==='loaded'?RENDER_WAIT:0
  if(renderWaitMs){
   logProgress(id,`waiting ${renderWaitMs}ms for shader compilation and rendering`)
   await page.waitForTimeout(renderWaitMs)
  }
  const target=join(outDir,`web-${id}.png`)
  try{
   await page.screenshot({path:target,type:'png',fullPage:false,timeout:150000})
   screenshot=target
   logProgress(id,`screenshot saved to ${target}`)
  }catch(error){
   failures.push(`${id}: screenshot failed: ${errorLine(error)}`)
   logProgress(id,`screenshot failed: ${errorLine(error)}`)
  }
  views.push({
   id,
   url,
   model,
   modelLoaded:modelOk,
   modelResponse,
   loadStatus:loadResult.status,
   loadWaitMs:loadResult.waitMs,
   loadDetail:loadResult.detail||null,
   waitedMs:renderWaitMs,
   screenshot
  })
 }
}catch(error){
 failures.push(`fatal: ${errorLine(error)}`)
}finally{
 closing=true
 if(browser)await browser.close().catch(()=>{})
}

if(!wasmResponse)failures.push('missing successful WebAssembly (.wasm) response')
if(pageErrors.length)failures.push(`page errors: ${pageErrors.length}`)
if(godotErrors.length)failures.push(`Godot SCRIPT/shader errors: ${godotErrors.length}`)

const ok=failures.length===0
console.log(JSON.stringify({
 ok,
 url:baseUrl,
 outputDir:outDir,
 wasmLoaded:!!wasmResponse,
 wasm:wasmResponse,
 views,
 consoleErrors,
 pageErrors,
 failedRequests,
 godotErrors,
 failures
}))
process.exitCode=ok?0:1
