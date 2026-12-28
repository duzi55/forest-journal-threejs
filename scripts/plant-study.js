import {stage} from '../library/stage.js'
import {createGrowth} from '../library/growth/index.js'
import {assets,byId} from '../library/catalog.js'
import {guideFor} from '../library/guides/index.js'
import {setHour} from '../src/lighting/light.js'
const $=s=>document.querySelector(s)
const menus=[
 {length:12500,notes:['秋叶挂枝','叶簇渐疏','随风飘落','枝梢显露','落叶归地'],ticks:['秋色','离枝','飘落','入冬']},
 {length:24500,notes:['春芽初展','新针舒展','夏日成荫','针叶转金','秋叶飘落','冬季休眠','来春萌芽'],ticks:['春','夏','秋','冬','来春']},
 {length:24500,notes:['出苗','抽枝','展冠','成树','衰老','枯立'],ticks:['幼苗','抽枝','成树','枯立']}
]
const canvas=$('canvas'),slider=$('#time'),play=$('#play')
let mode=0,t=0,running=true,view,last=0,drag,dirty=true,cameraChanged=true
let guide,loading=false
const clamp=x=>Math.min(1,Math.max(0,x))
function state(){
 if(mode===0)return [1,{season:'winter',transition:{from:'autumn',progress:clamp(t*1.1)}}]
 if(mode===1){
  const stages=['spring','summer','autumn','winter','spring']
  const k=Math.min(3,Math.floor(t*4))
  return [1,{season:stages[k+1],transition:{from:stages[k],progress:clamp((t*4-k-.11)*1.2)}}]
 }
 return [clamp(t*1.55),{season:'auto',decline:clamp((t-1/1.55)/(1-1/1.55))}]
}
function mark(){
 const marks=[[0,.2,.32,.545,.865],[0,.12,.23,.36,.57,.73,.86],[0,.1,.24,.56,.68,.96]][mode]
 const step=marks.filter(v=>t>=v).length-1
 const label=menus[mode].notes[step]
 if($('#phase').textContent!==label)$('#phase').textContent=label
 if(guide){
  const note=mode===2?guide.stages[step][1]:mode===1?'从初春到来春，保持同一株的年龄和枝形。':'固定在成株，观察从秋季到冬季的叶色与形态变化。'
  if($('.foot').textContent!==note)$('.foot').textContent=note
 }
 $('#pct').textContent=Math.round(t*100)+'%'
 slider.value=Math.round(t*1000)
 slider.style.setProperty('--progress',100*t+'%')
 slider.setAttribute('aria-valuetext',label+' '+Math.round(t*100)+'%')
}
function showPlay(){
 const label=running?'暂停':t===1?'重播':'播放'
 play.querySelector('span').textContent=label
 play.classList.toggle('playing',running)
 play.setAttribute('aria-label',label)
}
function change(value,go=false){
 t=clamp(value);running=go;last=0;dirty=true;mark();showPlay()
}
for(const [i,b] of [...document.querySelectorAll('nav button')].entries())b.onclick=()=>{
 mode=i
 for(const el of document.querySelectorAll('nav button'))el.setAttribute('aria-pressed',el===b)
 $('#ticks').replaceChildren(...menus[mode].ticks.map((text,j)=>{
  const el=document.createElement('button')
  el.textContent=text
  el.onclick=()=>change([[0,.3,.53,1],[0,.25,.5,.75,1],[0,1/4.65,1/1.55,1]][mode][j])
  return el
 }))
 change(0,true)
}
$('nav button').click()
play.onclick=()=>change(t===1?0:t,!running)
$('#replay').onclick=()=>change(0,true)
slider.oninput=()=>change(slider.value/1000)
function wind(){
 const power=+$('#wind').value
 $('#windNum').textContent=power+'%'
 view?.setWind(power/100)
 dirty=true
}
function sun(){
 const hour=+$('#sun').value
 $('#sunNum').textContent=String(Math.floor(hour)).padStart(2,'0')+'∶'+(hour%1?'30':'00')
 setHour(hour);dirty=true
}
$('#wind').oninput=wind
$('#sun').oninput=sun
$('#home').onclick=()=>{view?.reset();cameraChanged=true}
canvas.onpointerdown=e=>{drag=e;canvas.setPointerCapture(e.pointerId)}
canvas.onpointermove=e=>{
 if(!drag||drag.pointerId!==e.pointerId)return
 view?.rotate((e.clientX-drag.clientX)*.008,(e.clientY-drag.clientY)*.006)
 cameraChanged=true
 drag=e
}
canvas.onlostpointercapture=()=>drag=null
canvas.onwheel=e=>{e.preventDefault();view?.zoom(Math.exp(-e.deltaY*.0012));cameraChanged=true}
canvas.onkeydown=e=>{
 if(e.code==='Space'){e.preventDefault();play.click()}
 if(['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault()
  view?.rotate(e.key==='ArrowRight'?.18:-.18,0)
  cameraChanged=true
 }
}
function size(){
 const d=Math.min(devicePixelRatio,1.6,1040/Math.max(canvas.clientWidth,canvas.clientHeight))
 view.resize(Math.round(canvas.clientWidth*d),Math.round(canvas.clientHeight*d))
 cameraChanged=true
}
function frame(now){
 if(loading)return requestAnimationFrame(frame)
 const dt=last?Math.min(180,now-last):0
 last=now
 if(running){
  t=clamp(t+dt/menus[mode].length)
  dirty=true
  if(t===1){running=false;showPlay()}
 }
 if(dirty){
  const [age,s]=state()
  view.setGrowth(age,createGrowth,s)
  mark();dirty=false;cameraChanged=true
 }
 if(cameraChanged){
  view.draw(running?dt/1000:0)
  cameraChanged=false
 }
 requestAnimationFrame(frame)
}
async function selectPlant(id){
 loading=true
 $('#loading').hidden=false
 await view.show(id,{wind:+$('#wind').value/100},false,'near',undefined,{paper:0xf9f9f0})
 if(PLANT_COLLECTION){
  const a=byId[id]
  guide=guideFor(a)
  const [title,variant]=a.name.split(' · ')
  $('small').textContent=[a.group,variant].filter(Boolean).join('　/　')
  $('h1').textContent=title
  $('em').textContent=guide.reference
  $('p').textContent=guide.intro
  canvas.setAttribute('aria-label',a.name+'三维模型')
  menus[2].notes=guide.stages.map(([label])=>label)
  menus[2].ticks=[0,1,3,5].map(i=>menus[2].notes[i])
  document.querySelectorAll('nav button')[mode].click()
 }
 wind();sun();$('#loading').hidden=true
 loading=false
}
async function open(){
 view=stage(canvas)
 size()
 let id='tree.larch-ink'
 if(PLANT_COLLECTION){
  document.title='林间集 · 植物的一生与四季'
  document.body.className='collection'
  $('nav button').textContent='入冬'
  menus[0].notes=['初秋','仲秋','深秋','初冬','越冬']
  menus[0].ticks=['秋季','仲秋','初冬','越冬']
  menus[1].notes=['春初','暮春','夏季','夏末','秋季','冬季','来春']
  const picker=document.createElement('select')
  picker.setAttribute('aria-label','选择植物')
  for(const [label,test] of [
   ['树木',a=>a.category==='tree'&&!a.baseId],
   ['树木 · 叶形版',a=>a.category==='tree'&&a.baseId],
   ['灌木和花草',a=>a.category==='plant'&&a.kind!=='grassland'],
   ['草甸和麦田',a=>a.kind==='grassland']
  ]){
   const group=document.createElement('optgroup')
   group.label=label
   for(const a of assets.filter(test))group.append(new Option(a.name,a.id))
   picker.append(group)
  }
  $('figure').append(picker)
  picker.value=id
  picker.onchange=async()=>{
   picker.disabled=true
   try{await selectPlant(picker.value)}
   catch(e){failed(e)}
   finally{picker.disabled=false}
  }
  mode=2
 }
 await selectPlant(id)
 new ResizeObserver(size).observe(canvas)
 requestAnimationFrame(frame)
}
function failed(e){
 $('#loading').textContent='载入失败，请使用支持 WebGL 2 的浏览器'
 console.error(e)
}
open().catch(failed)
