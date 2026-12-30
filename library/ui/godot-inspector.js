import {icon} from './icons.js'
import {renderGuide} from './asset-guide.js'
import {assets,byId,fields,categories,hasImpostor,recipe} from '../catalog.js'
import {growthControls} from './growth-controls.js'

const DEFAULT_ID='house.farm'
const STORAGE_KEY='grove.v1.godot.hearts'
const READY_TIMEOUT=180000
const TREE_PARAMS=new Set(['height','radius','stature','spread','wind','density','fruit'])
const HOUSE_PARAMS=new Set(['width','tall','depth'])
const GROWTH_CATEGORIES=new Set(['tree'])
const SEASONS=new Set(['auto','spring','summer','autumn','winter'])
const LEVELS=new Set(['auto','near','middle','far'])
const REPLACEABLE=new Set(['select','params','growth','level','rotate','light','pause','music'])

const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]))
const clamp01=value=>Math.max(0,Math.min(1,Number.isFinite(+value)?+value:0))
const fallbackAsset=()=>byId[DEFAULT_ID]?DEFAULT_ID:(assets[0]?.id||DEFAULT_ID)
const stageUrl=id=>'stage.html?asset='+encodeURIComponent(id)+'&embed=1'
const supportedParam=(asset,key)=>{
 if(key==='seed')return asset.category==='tree'||asset.kind==='house'
 if(asset.category==='tree')return TREE_PARAMS.has(key)
 if(asset.kind==='house')return HOUSE_PARAMS.has(key)
 return false
}
const paramLabel=(asset,key,title)=>asset.kind==='grassland'&&key==='density'?'草叶密度':asset.kind==='coast'&&key==='speed'?'浪速':title
const paramRange=(asset,key,meta)=>{
 const [,min,max,step,unit,choices]=meta||[]
 if(key==='fruit')return {min:0,max:Math.min(38,Math.max(0,Number(asset.defaults?.fruit)||0)),step:step||1,unit:unit||'颗',choices}
 return {min,max,step,unit,choices}
}
const isMusicAsset=asset=>asset?.category==='music'||asset?.kind==='audio'
const isAnimatedAsset=asset=>{
 if(!asset||isMusicAsset(asset))return false
 const p=asset.defaults||{}
 if(asset.kind==='cloudBank')return Number(p.wind)>0&&Number(p.cloudCover)>0
 if('wind' in p)return Number(p.wind)>0
 if(asset.kind==='coast')return Number(p.speed)>0
 if(asset.kind==='water')return true
 if(asset.kind==='wolf'||asset.kind==='fire')return true
 if(asset.kind==='terrain')return Number(p.wind)>0&&Number(p.shortGrass)>0
 if(asset.kind==='trail')return Number(p.wind)>0&&(Number(p.leftGrass)>0||Number(p.rightGrass)>0)
 return false
}
const formatParam=(key,value,meta)=>{
 const range=meta?paramRange({defaults:{}},key,meta):null
 const unit=range?.unit
 if(['wind','density','cloudCover','cloudShade'].includes(key))return Math.round(+value*100)+'%'
 return String(value)+(unit||'')
}
const rangePercent=(value,min,max)=>max===min?0:Math.max(0,Math.min(100,(+value-min)*100/(max-min)))

function loadHearts(){
 try{
  const value=JSON.parse(localStorage.getItem(STORAGE_KEY))
  return new Set(Array.isArray(value)?value.filter(id=>typeof id==='string'):[])
 }catch{return new Set()}
}
function recordingSupported(){
 return typeof window!=='undefined'&&typeof window.MediaRecorder==='function'&&typeof HTMLCanvasElement!=='undefined'&&typeof HTMLCanvasElement.prototype.captureStream==='function'
}

export function initGodotInspector(root=document.getElementById('godot-gallery')){
 if(!root)return null
 if(root.__godotInspector)return root.__godotInspector
 const state={
  root,hearts:loadHearts(),listFilter:'all',listQuery:'',
  currentId:null,asset:null,params:{},supportedKeys:[],
  level:'near',rotate:false,light:false,paused:false,musicOn:false,
  stageReady:false,readyPoll:0,readyTimer:0,pending:[],awaitingLoad:false,syncingAsset:false,
  growth:null,growthRaf:0,
  recordingSupported:recordingSupported(),
  recording:{recorder:null,stream:null,chunks:[],id:null,stopping:false,download:false}
 }
 let library,searchInput,cardsEl,catNav,resultsTitle,resultsCount,inspect,preview,loading,frame,controlsEl,levelsEl,infoEl,toastEl
 let toastTimer
 const shell={}

 function notify(text){
  if(!toastEl)return
  toastEl.textContent=text
  toastEl.classList.add('show')
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>toastEl.classList.remove('show'),2100)
 }

 function frameSrc(id){
  if(!frame||id==null)return
  frame.setAttribute('src',stageUrl(id))
 }

 function setStageState(next,message){
  const stateEl=preview
  if(!stateEl)return
  stateEl.dataset.state=next
  if(next==='loading'){
   loading.hidden=false
   loading.textContent='载入模型中…'
  }else if(next==='ready'){
   loading.hidden=true
  }else if(next==='error'){
   loading.hidden=false
   loading.replaceChildren(document.createTextNode(message||'无法载入 Godot 预览。'))
   const retry=document.createElement('button')
   retry.type='button'
   retry.textContent='重试'
   retry.onclick=retryStage
   loading.append(retry)
  }
  updateStageControls()
 }

 function updateStageControls(){
  if(!inspect)return
  const capture=inspect.querySelector('#capture')
  const branch=inspect.querySelector('#branch')
  const rec=state.recording
  if(capture){
   const active=!!rec.recorder
   capture.disabled=!active&&(!state.stageReady||!state.recordingSupported)
   capture.textContent=active?'停止':'录制'
   capture.title=active?'停止录制并下载 WebM':!state.recordingSupported?'当前浏览器不支持 WebM 画面录制':!state.stageReady?'预览载入完成后可录制':'录制当前画面为 WebM'
   capture.setAttribute('aria-label',capture.title)
  }
  if(branch)branch.disabled=!state.stageReady
  updateActionToggles()
 }

 function updateActionToggles(){
  if(!inspect)return
  const pauseButton=inspect.querySelector('#pause')
  if(pauseButton){
   const label=state.paused?'继续动画':'暂停动画'
   pauseButton.disabled=!state.stageReady
   pauseButton.setAttribute('aria-pressed',String(state.paused))
   pauseButton.title=label
   pauseButton.setAttribute('aria-label',label)
   pauseButton.innerHTML=icon(state.paused?'play':'pause',16)+`<span>${state.paused?'继续':'暂停'}</span>`
  }
  const musicButton=inspect.querySelector('#music')
  if(musicButton){
   const label=state.musicOn?'关闭音乐':'播放音乐'
   musicButton.disabled=!state.stageReady
   musicButton.setAttribute('aria-pressed',String(state.musicOn))
   musicButton.title=label
   musicButton.setAttribute('aria-label',label)
   musicButton.innerHTML=icon('music',16)+'<span>音乐</span>'
  }
 }

 function isStageReady(){
  if(!state.stageReady||!frame)return false
  try{return typeof frame.contentWindow?.godotCommand==='function'}catch{return false}
 }

 function invoke(cmd){
  if(!state.stageReady||!frame)return false
  let win
  try{win=frame.contentWindow}catch{return false}
  if(!win||typeof win.godotCommand!=='function')return false
  try{
   win.godotCommand(JSON.stringify(cmd))
   return true
  }catch(error){
   console.warn('Godot 预览命令执行失败',error)
   notify('预览命令执行失败')
   return false
  }
 }

 function queueOrSend(cmd,{clear=false}={}){
  if(clear)state.pending.length=0
  if(isStageReady())return invoke(cmd)
  if(cmd.action==='select'){
   state.pending.length=0
   state.pending.push(cmd)
   return false
  }
  if(REPLACEABLE.has(cmd.action)){
   const index=state.pending.findIndex(item=>item.action===cmd.action)
   if(index>=0){state.pending[index]=cmd;return false}
  }
  state.pending.push(cmd)
  return false
 }
 const sendAction=(action,opts)=>queueOrSend({action},opts)
 const sendValue=(action,value,opts)=>queueOrSend({action,value},opts)

 function flushPending(){
  const queued=state.pending.splice(0)
  for(const cmd of queued)invoke(cmd)
 }

 function becomeReady(){
  if(state.stageReady)return
  clearInterval(state.readyPoll)
  clearTimeout(state.readyTimer)
  state.readyPoll=0
  state.readyTimer=0
  state.stageReady=true
  setStageState('ready')
  flushPending()
  setGrowthReady()
 }

 function failStage(message){
  clearInterval(state.readyPoll)
  clearTimeout(state.readyTimer)
  state.readyPoll=0
  state.readyTimer=0
  const wasReady=state.stageReady
  state.stageReady=false
  state.pending.length=0
  setStageState('error',message||'无法载入 Godot 预览。')
  if(wasReady)setGrowthReady()
 }

 function checkReady(){
  if(state.stageReady||state.awaitingLoad)return false
  let win
  try{
   if(!frame.contentWindow||!frame.contentDocument)return false
   win=frame.contentWindow
  }catch{
   failStage('无法访问 Godot 预览。')
   return false
  }
  if(win&&typeof win.godotCommand==='function'){
   becomeReady()
   return true
  }
  return false
 }

 function startReadyWatch({waitForLoad=false}={}){
  clearInterval(state.readyPoll)
  clearTimeout(state.readyTimer)
  state.awaitingLoad=waitForLoad
  state.readyPoll=setInterval(checkReady,50)
  state.readyTimer=setTimeout(()=>{
   if(!state.stageReady)failStage('Godot 预览载入超时。')
  },READY_TIMEOUT)
  checkReady()
 }

 function onFrameLoad(){
  if(!frame)return
  state.awaitingLoad=false
  try{
   if(!frame.contentWindow||!frame.contentDocument){
    failStage('Godot 预览无法载入。')
    return
   }
  }catch{
   failStage('无法访问 Godot 预览。')
   return
  }
  if(checkReady())return
  if(!state.readyPoll)startReadyWatch()
 }

 function retryStage(){
  if(!frame||!state.asset)return
  clearInterval(state.readyPoll)
  clearTimeout(state.readyTimer)
  state.readyPoll=0
  state.readyTimer=0
  state.stageReady=false
  state.pending.length=0
  setStageState('loading')
  setGrowthReady()
  resyncCurrentAsset()
  try{frame.contentWindow.location.reload()}
  catch{try{frame.setAttribute('src',stageUrl(state.currentId))}catch{}}
  startReadyWatch({waitForLoad:true})
 }

 function resyncCurrentAsset(){
  if(!state.asset)return
  sendValue('select',state.asset.id,{clear:true})
  if(state.rotate)sendValue('rotate',true)
  if(state.light)sendValue('light',true)
  sendValue('level',state.level)
  sendValue('params',collectParams())
  setGrowthReady()
 }

 function collectParams(){
  const out={}
  for(const key of state.supportedKeys)out[key]=state.params[key]
  return out
 }

 function readRecipe(){
  const asset=state.asset||byId[fallbackAsset()]
  const overrides={}
  for(const key of state.supportedKeys)overrides[key]=state.params[key]
  return recipe(asset.id,overrides)
 }

 function downloadBlob(filename,blob){
  const link=document.createElement('a')
  const url=URL.createObjectURL(blob)
  link.href=url
  link.download=filename
  link.style.display='none'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
 }
 function downloadRecipe(){
  const asset=state.asset
  if(!asset)return
  downloadBlob(asset.id+'.json',new Blob([JSON.stringify(readRecipe(),null,2)],{type:'application/json'}))
  notify('已下载配方')
 }

 function fallbackCopy(text,message){
  const area=document.createElement('textarea')
  area.value=text
  area.setAttribute('readonly','')
  area.style.cssText='position:fixed;left:-9999px;top:0;opacity:0'
  const parent=inspect?.hasAttribute('open')?inspect:document.body
  parent.append(area)
  area.select()
  let ok=false
  try{ok=document.execCommand('copy')}catch{}
  area.remove()
  notify(ok?message:'复制失败，请手动选择文本')
 }
 async function copyText(text,message){
  if(navigator.clipboard?.writeText){
   try{await navigator.clipboard.writeText(text);notify(message);return}catch{}
  }
  fallbackCopy(text,message)
 }

 function setRotate(next,send=true){
  state.rotate=!!next
  if(!inspect)return
  const button=inspect.querySelector('[data-cmd="turn"]')
  if(button){
   button.classList.toggle('on',state.rotate)
   button.setAttribute('aria-pressed',String(state.rotate))
   const label=state.rotate?'停止自动旋转':'自动旋转'
   button.title=label
   button.setAttribute('aria-label',label)
  }
  if(send)sendValue('rotate',state.rotate)
 }

 function setLight(next,send=true){
  state.light=!!next
  if(!inspect)return
  const button=inspect.querySelector('.light-toggle')
  if(button){
   button.textContent=state.light?'完成':'打光'
   button.setAttribute('aria-pressed',String(state.light))
   const label=state.light?'完成':'打光'
   button.title=state.light?'完成光照调整':'调整预览光照'
   button.setAttribute('aria-label',label)
  }
  const reset=inspect.querySelector('#resetSun')
  if(reset)reset.hidden=!state.light
  if(send)sendValue('light',state.light)
 }

 function updateLevelButtons(){
  if(!levelsEl)return
  for(const button of levelsEl.querySelectorAll('[data-level]')){
   button.setAttribute('aria-pressed',String(button.dataset.level===state.level))
  }
 }

 function setLevel(next,{send=true}={}){
  if(!LEVELS.has(next))return
  if(state.asset&&state.asset.category!=='tree')return
  if(next===state.level){updateLevelButtons();return}
  if(next!=='near'&&state.growth)state.growth.reset()
  state.level=next
  updateLevelButtons()
  if(send)sendValue('level',state.level)
  setGrowthReady()
 }

 function wakeGrowth(){
  if(!state.growth||state.growthRaf||!state.growth.playing)return
  state.growthRaf=requestAnimationFrame(tickGrowth)
 }
 function tickGrowth(now){
  state.growthRaf=0
  const growth=state.growth
  if(!growth)return
  growth.tick(now)
  if(state.growth===growth&&growth.playing)wakeGrowth()
 }
 function cancelGrowthFrame(){
  if(state.growthRaf){cancelAnimationFrame(state.growthRaf);state.growthRaf=0}
 }
 function setGrowthReady(){
  const growth=state.growth
  if(!growth||state.syncingAsset)return
  const enabled=state.stageReady&&state.level==='near'
  growth.ready(enabled)
  if(enabled){
   growth.redraw()
   if(growth.playing)wakeGrowth()
  }
 }

 function applyGrowth(age,create,seasonState){
  const season=typeof seasonState==='string'?seasonState:seasonState?.season
  const decline=seasonState&&typeof seasonState==='object'?seasonState.decline:0
  sendValue('growth',{
   age:clamp01(age),
   season:SEASONS.has(season)?season:'auto',
   decline:clamp01(decline)
  })
 }

 function growthValue(asset){
  // In the Godot preview, growth playback is limited to trees.
  return GROWTH_CATEGORIES.has(asset.category)
 }

 function heartsFor(id){
  const liked=state.hearts.has(id)
  const asset=byId[id]
  return {liked,label:(liked?'取消收藏':'收藏')+(asset?.name||id)}
 }
 function heartHtml(asset,size=18){
  const {liked,label}=heartsFor(asset.id)
  return `<button type="button" class="heart${liked?' on':''}" data-heart="${esc(asset.id)}" title="${esc(label)}" aria-label="${esc(label)}" aria-pressed="${liked}">${icon('heart',size)}</button>`
 }
 function syncHeartButtons(id){
  const {liked,label}=heartsFor(id)
  for(const button of root.querySelectorAll('[data-heart]')){
   if(button.dataset.heart!==id)continue
   button.classList.toggle('on',liked)
   button.setAttribute('aria-pressed',String(liked))
   button.title=label
   button.setAttribute('aria-label',label)
  }
 }
 function toggleHeart(id){
  if(!byId[id])return
  if(state.hearts.has(id))state.hearts.delete(id)
  else state.hearts.add(id)
  let saved=true
  try{localStorage.setItem(STORAGE_KEY,JSON.stringify([...state.hearts]))}catch{saved=false}
  if(!saved)notify('当前浏览器仅支持本次收藏')
  syncHeartButtons(id)
  renderCategoryNav()
  if(state.listFilter==='favorites')renderLibraryList()
 }

 function renderCategoryNav(){
  if(!catNav)return
  const favCount=assets.filter(asset=>state.hearts.has(asset.id)).length
  const entries=[
   {id:'all',name:'全部素材',count:assets.length,ico:'all'},
   {id:'favorites',name:'我的收藏',count:favCount,ico:'heart'},
   ...Object.entries(categories).map(([id,name])=>({id,name,count:assets.filter(asset=>asset.category===id).length,ico:id}))
  ]
  catNav.innerHTML=entries.map(entry=>
   `<button type="button" data-filter="${esc(entry.id)}" class="${state.listFilter===entry.id?'sel':''}" aria-pressed="${state.listFilter===entry.id}">${icon(entry.ico,17)}<span>${esc(entry.name)}</span><small>${entry.count}</small></button>`
  ).join('')
 }

 function libraryMatches(asset){
  if(state.listFilter==='favorites'){
   if(!state.hearts.has(asset.id))return false
  }else if(state.listFilter!=='all'&&asset.category!==state.listFilter){
   return false
  }
  const term=state.listQuery.trim().toLowerCase()
  if(!term)return true
  return [
   asset.id,asset.name,asset.en,asset.group,categories[asset.category],
   asset.collection,asset.license,asset.author,asset.description
  ].filter(Boolean).join(' ').toLowerCase().includes(term)
 }

 function renderLibraryList(){
  if(!cardsEl)return
  const list=assets.filter(libraryMatches)
  const filtered=!!state.listQuery.trim()
  const title=state.listFilter==='favorites'?'我的收藏':state.listFilter==='all'?(filtered?'搜索结果':'全部素材'):categories[state.listFilter]+(filtered?' · 搜索结果':'')
  if(resultsTitle)resultsTitle.textContent=title
  if(resultsCount)resultsCount.textContent=list.length+' 件'
  if(!list.length){
   cardsEl.innerHTML=`<div class="gg-empty">${icon(filtered?'search':'heart',30)}<h3>${state.listFilter==='favorites'&&!filtered?'还没有收藏':'没有匹配的素材'}</h3><p>${state.listFilter==='favorites'&&!filtered?'点击素材卡片上的心形图标，收藏喜欢的素材。':'换个关键词，或切换到其他分类。'}</p></div>`
   return
  }
  cardsEl.innerHTML=list.map(asset=>{
   const {liked}=heartsFor(asset.id)
   return `<article class="gg-card" role="listitem" data-asset-id="${esc(asset.id)}">
    <button type="button" class="gg-open" data-open="${esc(asset.id)}" aria-label="查看${esc(asset.name)}">
     <span class="gg-pic">${icon(asset.category,38)}</span>
     <span class="gg-caption">
      <strong>${esc(asset.name)}</strong>
      <small>${esc(asset.en)}</small>
      <em>${esc(categories[asset.category])} · ${esc(asset.group)}</em>
      <code>${esc(asset.id)}</code>
     </span>
    </button>
    <button type="button" class="heart${liked?' on':''}" data-heart="${esc(asset.id)}" title="${esc((liked?'取消收藏':'收藏')+asset.name)}" aria-label="${esc((liked?'取消收藏':'收藏')+asset.name)}" aria-pressed="${liked}">${icon('heart',18)}</button>
   </article>`
  }).join('')
 }

 function paramRow(asset,key){
  const meta=fields[key]||[key,0,0,1]
  const [title]=meta
  const label=paramLabel(asset,key,title)
  const value=state.params[key]
  const supported=state.supportedKeys.includes(key)
  if(!supported){
   const [,min,max,,,choices]=meta
   const display=choices?choices[value]?.name??value:formatParam(key,value,meta)
   return `<div class="row unsupported" title="Godot 版暂不支持此参数，仅显示当前值"><span>${esc(label)}</span><output>${esc(display)}</output><small>只读</small></div>`
  }
  if(key==='seed'){
   return `<div class="row seed-row"><label for="seed">${esc(label)}</label><input type="number" id="seed" data-key="seed" value="${esc(value)}" readonly aria-readonly="true" tabindex="-1"><span class="readonly-tag">只读</span></div>`
  }
  const range=paramRange(asset,key,meta)
  if(range.choices){
   return `<div class="row unsupported" title="Godot 版暂不支持此参数，仅显示当前值"><span>${esc(label)}</span><output>${esc(range.choices[value]?.name??value)}</output><small>只读</small></div>`
  }
  const low=Number(range.min??0),high=Number(range.max??low),step=Number(range.step)||1
  const pct=rangePercent(value,low,high)
  return `<label class="row"><span>${esc(label)}</span><input aria-label="${esc(label)}" type="range" min="${low}" max="${high}" step="${step}" data-key="${key}" value="${esc(value)}" style="--value:${pct}%"><output>${esc(formatParam(key,value,meta))}</output></label>`
 }

 function renderControls(asset){
  if(!controlsEl)return
  const branch=asset.foliage?`<button type="button" id="branch" data-cmd="branch" title="移近树冠，查看这棵树的枝梢与叶形" aria-label="枝叶特写"${state.stageReady?'':' disabled'}>枝叶特写</button>`:''
  controlsEl.innerHTML=`<button type="button" data-cmd="turn" class="${state.rotate?'on':''}" aria-pressed="${state.rotate}" title="${state.rotate?'停止自动旋转':'自动旋转'}" aria-label="${state.rotate?'停止自动旋转':'自动旋转'}">${icon('rotate',22)}</button>
   <button type="button" data-cmd="recenter" title="视角复位" aria-label="视角复位">${icon('reset',20)}</button>
   <button type="button" id="capture" title="录制当前画面为 WebM" aria-label="录制当前画面为 WebM" disabled>录制</button>
   ${branch}
   <button type="button" class="light-toggle" aria-pressed="${state.light}" title="${state.light?'完成光照调整':'调整预览光照'}" aria-label="${state.light?'完成':'打光'}">${state.light?'完成':'打光'}</button>
   <button type="button" id="resetSun" class="reset-sun" data-cmd="resetSun" title="重置打光" aria-label="重置打光"${state.light?'':' hidden'}>${icon('reset',14)}<span>重置</span></button>
   <span>拖动旋转 · 滚轮缩放</span>`
  updateStageControls()
 }

 function renderLevels(asset){
  if(!levelsEl)return
  const treeLevels=asset.category==='tree'
  levelsEl.hidden=!treeLevels
  const buttons=[
   ['auto','自动','自动 · 按画面大小调整树冠细节密度（非真正 LOD）'],
   ['near','近景','近景 · 最高树冠细节密度（非真正 LOD）'],
   ['middle','中景','中景 · 中等树冠细节密度（非真正 LOD）'],
   ['far','远景','远景 · 最低树冠细节密度（非真正 LOD）']
  ]
  levelsEl.innerHTML=buttons.map(([level,name,title])=>
   `<button type="button" data-level="${level}" aria-pressed="${state.level===level}" title="${title}"${treeLevels?'':' disabled aria-disabled="true"'}>${name}</button>`
  ).join('')+(hasImpostor(asset)?`<span class="level-unavailable" title="贴图预览在当前 Godot 版本中不可用"><button type="button" data-level="impostor" aria-pressed="false" disabled aria-disabled="true" title="贴图预览在当前 Godot 版本中不可用">贴图</button></span>`:'')
  updateLevelButtons()
 }

 function renderInfo(asset){
  if(!infoEl)return
  const paramsHtml=Object.keys(asset.defaults||{}).map(key=>paramRow(asset,key)).join('')
  const credit=asset.license?`<p class="credit">营地手绘风格 · 原模型来自 ${esc(asset.author)} 的 <a href="https://github.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0" target="_blank" rel="noopener">KayKit</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noopener">CC0 1.0</a></p>`:''
  const collection=asset.collection?`<p class="credit">${esc(asset.collection)}${asset.photo?' · 图 '+esc(asset.photo):''}<br>${esc(asset.description||'')}</p>`:''
  const music=isMusicAsset(asset)
  const animated=!music&&isAnimatedAsset(asset)
  const toggles=(animated?`<button type="button" id="pause" class="action-toggle" aria-pressed="${state.paused}" title="${state.paused?'继续动画':'暂停动画'}" aria-label="${state.paused?'继续动画':'暂停动画'}" disabled>${icon(state.paused?'play':'pause',16)}<span>${state.paused?'继续':'暂停'}</span></button>`:'')
   +(music?`<button type="button" id="music" class="action-toggle" aria-pressed="${state.musicOn}" title="${state.musicOn?'关闭音乐':'播放音乐'}" aria-label="${state.musicOn?'关闭音乐':'播放音乐'}" disabled>${icon('music',16)}<span>音乐</span></button>`:'')
  infoEl.innerHTML=`<div class="line"><span class="crumb">${esc(categories[asset.category])}　/　${esc(asset.group)}</span><button type="button" data-cmd="close" class="close" title="关闭" aria-label="关闭">${icon('x',22)}</button></div>
   <div class="line name"><h2>${esc(asset.name)}</h2>${heartHtml(asset,18)}</div>
   <div class="ids"><code>${esc(asset.id)}</code><button type="button" class="copy-id" data-copy-id="${esc(asset.id)}" title="复制素材编号" aria-label="复制素材编号">${icon('copy',15)}</button><span>${esc(asset.license||(asset.category==='music'?'Sound · '+asset.seconds+' 秒':'程序化生成'))}</span></div>
   <section class="asset-guide" aria-label="素材简介"></section>
   <div class="line paramTitle"><h3>${asset.license?'模型参数':'生成参数'}</h3><button type="button" id="restore">${icon('reset',15)}恢复默认</button></div>
   <div id="params">${paramsHtml||'<p class="params-empty">此素材没有可调参数。</p>'}</div>
   ${credit}${collection}
   <div class="actions"><button type="button" id="config" class="primary">${icon('copy',16)}复制参数引用</button><button type="button" id="download" title="下载 JSON 配方">${icon('download',17)}下载配方</button>${toggles}</div>
   <a class="original-link" href="https://duzi55.github.io/forest-journal-threejs/#asset/${encodeURIComponent(asset.id)}" target="_blank" rel="noopener" title="打开 Three.js 原版参数页">${icon('external',15)}Three.js 原版</a>`
 }

 function mountGuide(asset){
  const guideRoot=infoEl?.querySelector('.asset-guide')
  if(!guideRoot)return
  let stages=null
  try{stages=renderGuide(guideRoot,asset)}
  catch(error){
   console.warn('素材简介载入失败',error)
   guideRoot.innerHTML=asset.description?`<p>${esc(asset.description)}</p>`:''
  }
  if(!stages?.length||!guideRoot.querySelector('details')||!growthValue(asset))return
  try{
   const growth=growthControls(guideRoot,stages,{
    near(){if(state.level!=='near')setLevel('near')},
    seasons:asset.category!=='animal',
    apply(age,create,season){applyGrowth(age,create,season)},
    wake(){wakeGrowth()}
   })
   state.growth=growth
   setGrowthReady()
  }catch(error){
   console.warn('生长控件初始化失败',error)
   state.growth=null
  }
 }

 function teardownGrowth(){
  cancelGrowthFrame()
  if(state.growth){
   try{state.growth.pause()}catch{}
  }
  state.growth=null
 }

 function renderAsset(asset){
  stopRecording(false)
  teardownGrowth()
  state.syncingAsset=true
  state.asset=asset
  state.currentId=asset.id
  state.params={}
  state.supportedKeys=[]
  for(const [key,value] of Object.entries(asset.defaults||{})){
   state.params[key]=value
   if(supportedParam(asset,key))state.supportedKeys.push(key)
  }
  state.level='near'
  state.rotate=false
  state.light=false
  state.paused=false
  state.musicOn=false
  renderControls(asset)
  renderLevels(asset)
  renderInfo(asset)
  mountGuide(asset)
  updateStageControls()
 }

 function syncAssetToStage(previousRotate=false,previousLight=false,previousPaused=false,previousMusic=false){
  if(!state.asset)return
  sendValue('select',state.asset.id,{clear:true})
  if(previousRotate)sendValue('rotate',false)
  if(previousLight)sendValue('light',false)
  if(previousPaused)sendAction('pause')
  if(previousMusic)sendAction('music')
  sendValue('level',state.level)
  sendValue('params',collectParams())
  state.syncingAsset=false
  setGrowthReady()
 }

 function updateParamInputs(){
  if(!inspect)return
  for(const input of inspect.querySelectorAll('#params input[data-key]')){
   const key=input.dataset.key
   if(key==='seed'||!(key in state.params))continue
   const value=state.params[key]
   const meta=fields[key]||[key,0,0,1]
   input.value=value
   const low=+input.min,high=+input.max
   if(input.type==='range')input.style.setProperty('--value',rangePercent(value,low,high)+'%')
   const output=input.nextElementSibling
   if(output?.tagName==='OUTPUT')output.textContent=formatParam(key,value,meta)
  }
 }

 function restoreDefaults(){
  const asset=state.asset
  if(!asset)return
  for(const key of state.supportedKeys)state.params[key]=asset.defaults[key]
  updateParamInputs()
  sendValue('params',collectParams())
  if(state.rotate)setRotate(false)
  if(state.light)setLight(false)
  sendAction('resetSun')
  sendAction('reset')
  if(state.growth)state.growth.reset()
  setGrowthReady()
 }

 function handleParamInput(input){
  if(!input||!state.asset)return
  const key=input.dataset.key
  if(!key||key==='seed'||!state.supportedKeys.includes(key))return
  const value=Number(input.value)
  if(!Number.isFinite(value))return
  const low=Number(input.min),high=Number(input.max)
  const clamped=Math.min(high,Math.max(low,value))
  state.params[key]=clamped
  const meta=fields[key]||[key,0,0,1]
  if(input.type==='range')input.style.setProperty('--value',rangePercent(clamped,low,high)+'%')
  const output=input.nextElementSibling
  if(output?.tagName==='OUTPUT')output.textContent=formatParam(key,clamped,meta)
  sendValue('params',collectParams())
 }

 function pickWebmMime(MediaRecorderClass){
  const types=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm']
  if(typeof MediaRecorderClass.isTypeSupported!=='function')return ''
  for(const type of types){
   try{if(MediaRecorderClass.isTypeSupported(type))return type}catch{}
  }
  return ''
 }
 function cleanupRecorder(){
  const rec=state.recording
  if(rec.stream){
   try{rec.stream.getTracks().forEach(track=>track.stop())}catch{}
  }
  rec.recorder=null
  rec.stream=null
  rec.chunks=[]
  rec.id=null
  rec.stopping=false
  rec.download=false
 }
 function startRecording(){
  const rec=state.recording
  if(rec.recorder||!state.stageReady||!state.recordingSupported||!frame)return
  let canvas,MediaRecorderClass
  try{
   canvas=frame.contentDocument?.querySelector('canvas')
   MediaRecorderClass=frame.contentWindow?.MediaRecorder||window.MediaRecorder
  }catch{}
  if(!canvas||typeof canvas.captureStream!=='function'||typeof MediaRecorderClass!=='function'){
   state.recordingSupported=false
   updateStageControls()
   notify('当前画面不支持 WebM 录制')
   return
  }
  let stream,recorder
  try{
   stream=canvas.captureStream(30)
   const mime=pickWebmMime(MediaRecorderClass)
   recorder=mime?new MediaRecorderClass(stream,{mimeType:mime}):new MediaRecorderClass(stream)
  }catch(error){
   console.warn('开始录制失败',error)
   try{stream?.getTracks().forEach(track=>track.stop())}catch{}
   notify('无法开始录制')
   return
  }
  rec.stream=stream
  rec.recorder=recorder
  rec.chunks=[]
  rec.id=state.currentId
  rec.stopping=false
  rec.download=false
  recorder.ondataavailable=event=>{if(event.data&&event.data.size)rec.chunks.push(event.data)}
  recorder.onerror=()=>{notify('录制发生错误');stopRecording(false)}
  recorder.onstop=()=>{
   const chunks=rec.chunks.slice()
   const mime=recorder.mimeType||'video/webm'
   const id=rec.id||state.currentId||'godot'
   const shouldDownload=rec.download
   cleanupRecorder()
   if(shouldDownload&&chunks.length){
    downloadBlob(id+'-godot.webm',new Blob(chunks,{type:mime}))
    notify('已下载 WebM 录制')
   }
   updateStageControls()
  }
  try{recorder.start()}
  catch(error){
   console.warn('开始录制失败',error)
   cleanupRecorder()
   notify('无法开始录制')
   return
  }
  updateStageControls()
 }
 function stopRecording(download=true){
  const rec=state.recording
  if(!rec.recorder||rec.stopping)return
  rec.stopping=true
  rec.download=!!download
  if(rec.recorder.state==='inactive'){
   cleanupRecorder()
   updateStageControls()
   return
  }
  try{rec.recorder.stop()}
  catch{
   cleanupRecorder()
   updateStageControls()
  }
 }

 function showInspector(){
  if(!inspect)return
  const wasOpen=inspect.hasAttribute('open')
  if(!wasOpen)inspect.setAttribute('open','')
  root.classList.add('is-inspecting')
  library.setAttribute('inert','')
  library.setAttribute('aria-hidden','true')
  if(!wasOpen)setGrowthReady()
 }
 function hideInspector(){
  if(!inspect)return
  inspect.removeAttribute('open')
  root.classList.remove('is-inspecting')
  library.removeAttribute('inert')
  library.removeAttribute('aria-hidden')
  stopRecording(false)
  if(state.growth)state.growth.pause()
  cancelGrowthFrame()
 }

 function currentAssetFromLocation(){
  const match=/^#asset\/(.+)$/.exec(location.hash)
  if(match){
   try{
    const id=decodeURIComponent(match[1])
    if(byId[id])return id
   }catch{}
  }
  const query=new URLSearchParams(location.search).get('asset')
  if(query&&byId[query])return query
  return null
 }
 function assetUrl(id){
  try{
   const url=new URL(location.href)
   url.searchParams.set('asset',id)
   url.hash=''
   return url.pathname+url.search+url.hash
  }catch{return '?asset='+encodeURIComponent(id)}
 }
 function libraryUrl(){
  try{
   const url=new URL(location.href)
   url.searchParams.delete('asset')
   url.hash=''
   return url.pathname+url.search+url.hash
  }catch{return location.pathname||'/'}
 }
 function safePush(url,data){
  try{history.pushState(data,'',url)}
  catch{try{history.replaceState(data,'',location.href)}catch{}}
 }
 function safeReplace(url,data){
  try{history.replaceState(data,'',url)}catch{}
 }

 function activateAsset(id,{historyMode='none'}={}){
  const asset=byId[id]||byId[fallbackAsset()]
  if(!asset)return
  let changed=false
  if(state.currentId!==asset.id||!state.asset){
   const previousRotate=state.rotate
   const previousLight=state.light
   const previousPaused=state.paused
   const previousMusic=state.musicOn
   renderAsset(asset)
   syncAssetToStage(previousRotate,previousLight,previousPaused,previousMusic)
   changed=true
  }
  showInspector()
  if(historyMode==='push')safePush(assetUrl(asset.id),{view:'inspect',asset:asset.id})
  else if(historyMode==='replace')safeReplace(assetUrl(asset.id),{view:'inspect',asset:asset.id})
  else if(historyMode==='initial')safeReplace(location.href,{view:'inspect',asset:asset.id})
  return changed
 }

 function closeInspector({push=true}={}){
  if(!inspect?.hasAttribute('open'))return
  hideInspector()
  if(push)safePush(libraryUrl(),{view:'list',asset:state.currentId||fallbackAsset()})
 }

 function handleLocation(){
  const located=currentAssetFromLocation()
  if(located){
   if(state.currentId===located&&inspect.hasAttribute('open'))return
   activateAsset(located,{historyMode:'none'})
   return
  }
  if(history.state?.view==='list'){
   if(inspect.hasAttribute('open'))hideInspector()
   return
  }
  const stateId=history.state?.view==='inspect'&&byId[history.state.asset]?history.state.asset:null
  const id=stateId||fallbackAsset()
  if(state.currentId===id&&inspect.hasAttribute('open'))return
  activateAsset(id,{historyMode:'none'})
 }

 function mountShell(initialId){
  root.innerHTML=`<section class="gg-library" aria-label="素材库">
    <div class="gg-head">
     <div class="gg-heading">
      <p class="gg-kicker">ASSET LIBRARY</p>
      <h1>林间集 · Godot 素材集</h1>
      <p class="gg-count" id="gg-count"></p>
     </div>
     <label class="gg-search">${icon('search',18)}<input id="gg-search" type="search" placeholder="搜索素材名称、编号或分类" aria-label="搜索素材" autocomplete="off"></label>
    </div>
    <div class="gg-cats" id="gg-cats" role="group" aria-label="素材分类"></div>
    <div class="gg-results-head"><h2 id="gg-results-title">全部素材</h2><span id="gg-results-count"></span></div>
    <div class="gg-cards" id="gg-cards" role="list"></div>
   </section>
   <dialog id="inspect" class="details" aria-label="素材详情">
    <div class="preview" data-state="loading">
     <iframe id="godot-stage" title="Godot 实时预览" allow="fullscreen"></iframe>
     <div class="controls"></div>
     <div class="levels" role="group" aria-label="素材缩略预览"></div>
     <div class="loading" role="status" aria-live="polite">载入模型中…</div>
    </div>
    <div class="info"></div>
   </dialog>
   <div id="toast" role="status" aria-live="polite"></div>`
  library=root.querySelector('.gg-library')
  searchInput=root.querySelector('#gg-search')
  cardsEl=root.querySelector('#gg-cards')
  catNav=root.querySelector('#gg-cats')
  resultsTitle=root.querySelector('#gg-results-title')
  resultsCount=root.querySelector('#gg-results-count')
  const total=root.querySelector('#gg-count')
  if(total)total.textContent=assets.length+' 件素材 · '+Object.keys(categories).length+' 个分类'
  inspect=root.querySelector('#inspect')
  preview=root.querySelector('#inspect .preview')
  loading=root.querySelector('#inspect .loading')
  frame=root.querySelector('#godot-stage')
  controlsEl=root.querySelector('#inspect .controls')
  levelsEl=root.querySelector('#inspect .levels')
  infoEl=root.querySelector('#inspect .info')
  toastEl=root.querySelector('#toast')

  frame.addEventListener('load',onFrameLoad)
  frame.addEventListener('error',()=>failStage('Godot 预览无法载入。'))

  searchInput.addEventListener('input',()=>{
   state.listQuery=searchInput.value
   renderLibraryList()
  })
  root.addEventListener('click',event=>{
   const heart=event.target.closest?.('[data-heart]')
   if(heart&&root.contains(heart)){toggleHeart(heart.dataset.heart);return}
   const filter=event.target.closest?.('[data-filter]')
   if(filter&&library.contains(filter)){
    state.listFilter=filter.dataset.filter
    renderCategoryNav()
    renderLibraryList()
    return
   }
   const opener=event.target.closest?.('[data-open]')
   if(opener&&library.contains(opener)){
    event.preventDefault()
    activateAsset(opener.dataset.open,{historyMode:'push'})
   }
  })
  inspect.addEventListener('click',event=>{
   const button=event.target.closest?.('button')
   if(!button||!inspect.contains(button))return
   if(button.dataset.heart!==undefined)return
   const command=button.dataset.cmd
   if(command==='close'){closeInspector();return}
   if(command==='turn'){setRotate(!state.rotate);return}
   if(command==='recenter'){
    if(state.rotate)setRotate(false)
    sendAction('reset')
    return
   }
   if(command==='branch'){
    if(button.disabled)return
    if(state.rotate)setRotate(false)
    if(state.level!=='near')setLevel('near')
    sendAction('branch')
    return
   }
   if(command==='resetSun'){sendAction('resetSun');return}
   if(button.classList.contains('light-toggle')){setLight(!state.light);return}
   if(button.id==='pause'){
    if(button.disabled)return
    state.paused=!state.paused
    updateActionToggles()
    sendAction('pause')
    return
   }
   if(button.id==='music'){
    if(button.disabled)return
    state.musicOn=!state.musicOn
    updateActionToggles()
    sendAction('music')
    return
   }
   if(button.id==='capture'){
    if(state.recording.recorder)stopRecording(true)
    else startRecording()
    return
   }
   if(button.id==='restore'){restoreDefaults();return}
   if(button.id==='config'){copyText(JSON.stringify(readRecipe()),'已复制参数引用');return}
   if(button.id==='download'){downloadRecipe();return}
   if(button.dataset.copyId!==undefined){copyText(button.dataset.copyId,'已复制素材编号');return}
   if(button.dataset.level){setLevel(button.dataset.level);return}
  })
  inspect.addEventListener('input',event=>{
   if(event.target?.matches?.('#params input[data-key]'))handleParamInput(event.target)
  })
  document.addEventListener('keydown',event=>{
   if(event.key==='Escape'&&inspect.hasAttribute('open')){
    event.preventDefault()
    closeInspector()
    return
   }
   if(event.key==='/'&&!inspect.hasAttribute('open')){
    const tag=event.target?.tagName
    if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT'||event.metaKey||event.ctrlKey||event.altKey)return
    event.preventDefault()
    searchInput.focus()
   }
  })
  window.addEventListener('popstate',handleLocation)
  window.addEventListener('hashchange',handleLocation)

  renderCategoryNav()
  renderLibraryList()
  activateAsset(initialId,{historyMode:'initial'})
  frameSrc(initialId)
  startReadyWatch()
 }

 const initialId=currentAssetFromLocation()||fallbackAsset()
 mountShell(initialId)

 shell.destroy=()=>{
  window.removeEventListener('popstate',handleLocation)
  window.removeEventListener('hashchange',handleLocation)
  clearInterval(state.readyPoll)
  clearTimeout(state.readyTimer)
  clearTimeout(toastTimer)
  stopRecording(false)
  teardownGrowth()
  delete root.__godotInspector
 }
 root.__godotInspector=shell
 return shell
}

function autoInit(){
 const root=document.getElementById('godot-gallery')
 if(root)initGodotInspector(root)
}
if(typeof document!=='undefined'){
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',autoInit,{once:true})
 else autoInit()
}
