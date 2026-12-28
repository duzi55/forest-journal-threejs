import {stage} from '../library/stage.js'
import {createGrowth} from '../library/growth/index.js'
import {setHour} from '../src/lighting/light.js'
const $=s=>document.querySelector(s)
const menus=[
 {length:12500,notes:['秋叶挂枝','叶簇渐疏','随风飘落','枝梢显露','落叶归地'],ticks:['秋色','离枝','飘落','入冬']},
 {length:24500,notes:['春芽初展','新针舒展','夏日成荫','针叶转金','秋叶飘落','冬季休眠','来春萌芽'],ticks:['春','夏','秋','冬','来春']},
 {length:24500,notes:['出苗','抽枝','展冠','成树','衰老','枯立'],ticks:['幼苗','抽枝','成树','枯立']}
]
const canvas=$('canvas'),slider=$('#time'),play=$('#play')
let mode=0,t=0,running=true,view,last=0,drag,dirty=true,cameraChanged=true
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
  el.onclick=()=>change([[0,.3,.53,1],[0,.25,.5,.75,1],[0,.17,1/1.55,1]][mode][j])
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
async function open(){
 view=stage(canvas)
 size()
 await view.show('tree.larch-ink',{wind:.36},false,'near',undefined,{paper:0xf9f9f0})
 new ResizeObserver(size).observe(canvas)
 wind();sun();$('#loading').hidden=true
 requestAnimationFrame(frame)
}
open().catch(e=>{$('#loading').textContent='请使用支持 WebGL 2 的浏览器打开';console.error(e)})
