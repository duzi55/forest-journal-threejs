import {icon} from './icons.js'
import {createGrowth} from '../growth/index.js'

// Reuse the gallery clock. A season runs with the lifetime held still.
// A lifetime can play in any fixed season, including winter dormancy.
export function growthControls(root,stages,{near,apply,wake,seasons}){
 const names={auto:'默认',spring:'春',summer:'夏',autumn:'秋',winter:'冬'}
 const year=['spring','summer','autumn','winter']
 const times=seasons?[0,333,667,1000,1250,1500]:[0,333,667,1000]
 const end=times.at(-1),box=document.createElement('div')
 box.className='growth'
 box.innerHTML=`<div class="line"><button class="play-growth" type="button"></button><output for="age"></output></div>
  <input id="age" type="range" min="0" max="${end}" value="1000" aria-label="${seasons?'一生进度':'生长进度'}">
  <div class="phases">${stages.map(([label])=>`<button type="button">${label}</button>`).join('')}</div>`
 if(seasons)box.insertAdjacentHTML('beforeend',`<div class="seasons" role="group" aria-label="季节">
  <span>季节</span>${Object.entries(names).map(([id,name])=>`<button type="button" data-season="${id}" title="${id==='auto'?'跟随生长演示，长成时恢复素材原色':'保持生长进度，查看'+name+'季'}">${name}</button>`).join('')}
  <button type="button" class="year-play"></button></div>`)
 root.querySelector('details').before(box)
 const play=box.querySelector('.play-growth'),range=box.querySelector('input')
 const output=box.querySelector('output'),labels=[...box.querySelectorAll('.phases button')]
 const notes=root.querySelectorAll('li')
 const choices=box.querySelectorAll('[data-season]'),loop=box.querySelector('.year-play')
 let time=1000,last,index=-1,active=false,season='auto'
 let playing=false,transition=null,cycling=false,turning=false,until=end,pending=null
 let settled=0,resume=null
 function buttons(){
  play.innerHTML=icon(playing?'pause':'play',15)+(playing?'暂停':seasons?'播放一生':'播放生长')
  if(!loop)return
  loop.textContent=turning?'暂停':transition?'继续':'轮播'
  loop.title=turning?'暂停换季':transition?'继续换季':'循环播放四季'
  for(const b of choices)b.setAttribute('aria-pressed',String(season===b.dataset.season))
  box.toggleAttribute('data-turning',turning)
 }
 function pause(){
  playing=turning=false
  resume=null
  last=null
  buttons()
 }
 function render(){
  if(!active)return
  const state=transition||time>1000?{season,transition,decline:Math.max(0,(time-1000)/500),settled}:season
  apply(Math.min(time/1000,1),createGrowth,state)
 }
 function sample(value){
  if(value<time)settled=0
  time=value
  const tick=Math.round(time)
  range.value=tick
  range.style.setProperty('--done',tick/end*100+'%')
  const current=times.reduce((best,t,i)=>Math.abs(t-time)<Math.abs(times[best]-time)?i:best,0)
  const label=stages[current][0]+' · '+Math.round(tick/end*100)+'%'
  if(output.textContent!==label){
   output.textContent=label
   range.setAttribute('aria-valuetext',label)
  }
  if(current!==index){
   index=current
   labels.forEach((b,i)=>{
    b.setAttribute('aria-pressed',String(i===index))
    notes[i].classList.toggle('selected',i===index)
   })
  }
  render()
 }
 function seek(t){
  pause()
  near()
  sample(t)
  wake()
 }
 function start(to,repeat){
  playing=false
  resume=null
  near()
  cycling=repeat
  // Finish the current flight before a new season can open buds.
  // Keep only the most recent choice during a rapid series of taps.
  if(transition)pending=to===season?null:to
  else if(season!==to){
   transition={from:season,progress:0}
   season=to
  }
  turning=!!transition
  last=null
  buttons();render();wake()
 }
 const next=()=>year[(year.indexOf(season)+1)%4]
 for(const button of choices)button.onclick=()=>start(button.dataset.season,false)
 if(loop)loop.onclick=()=>{
  if(turning)return pause()
  start(transition?season:next(),transition?cycling:true)
 }
 function advance(from,to){
  if(transition){
   // Complete the ongoing flight before starting the lifetime clock.
   start(season,false)
   resume={from,to}
   return
  }
  seek(from)
  playing=true;until=to;buttons();wake()
 }
 labels.forEach((b,i)=>b.onclick=()=>{
  if(time>=1000&&times[i]>time)advance(time,times[i])
  else seek(times[i])
 })
 range.oninput=()=>seek(+range.value)
 play.onclick=()=>playing?pause():advance(time===end||time===1000?0:time,end)
 buttons();sample(1000)
 return {
  get playing(){return (playing||turning)&&active},
  pause,
  ready(enabled){
   active=enabled
   last=null
   if(active&&(time!==1000||season!=='auto'||transition))render()
  },
  redraw:render,
  reset(){
   season='auto';transition=null;pending=null;cycling=false
   pause();sample(1000)
  },
  tick(now){
   if(!active||(!playing&&!turning))return
   const dt=last===null?0:Math.min(now-last,280)
   last=now
   if(playing){
    sample(Math.min(until,time+dt/15))
    if(time>=until)pause()
   }else{
    const span=cycling?4800:season==='winter'?4100:2300
    transition.progress=Math.min(1,transition.progress+dt/span)
    if(transition.progress===1){
     settled=Math.max(0,(time-1000)/500)
     transition=null;turning=false
     if(resume)return advance(resume.from,resume.to)
     if(pending){const to=pending;pending=null;return start(to,false)}
     if(cycling)return start(next(),true)
     buttons()
    }
    render()
   }
  }
 }
}
