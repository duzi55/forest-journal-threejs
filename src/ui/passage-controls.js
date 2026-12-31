import {passageTime} from '../camera/passage-time.js'

export function passageControls({canvas,music,photo,prepare}){
 const get=id=>document.getElementById(id)
 const button=get('passage')
 let run
 function finish(){
  if(!run)return
  const {audio}=run
  run=null
  audio.pause()
  audio.loop=true
  photo(false)
 }
 function tick(){
  if(!run)return
  const {audio,walk,seasonPaint}=run
  // Buffering and dropped frames must never put the walk ahead of the music.
  const seconds=audio.ended?24:audio.currentTime
  const cue=passageTime(seconds)
  walk.seek(cue.progress,cue)
  if(run.year!==cue.year)seasonPaint.seek(cue.year)
  run.year=cue.year
  if(seconds>=24||audio.error||audio.dataset.blocked)finish()
 }
 function start(){
  run={...prepare(),audio:music.startPassage()}
  photo(true)
  tick()
 }
 function back(){
  const mode=get('mode')
  mode.value='jade-alley'
  mode.dispatchEvent(new Event('change'))
 }
 function enter(mode){
  finish()
  const returnTrip=mode==='vermilion-lane'
  button.hidden=!returnTrip&&mode!=='jade-alley'
  button.classList.toggle('back',returnTrip)
  button.querySelector('span').textContent=returnTrip?'回到雨巷':'夏尽枫来'
  button.title=returnTrip?'回到青瓦雨巷的起点':'随音乐从夏天走到秋天 · 24 秒 · 轻点画面退出'
  button.onclick=returnTrip?back:start
 }
 // Take back the camera at its current position, without passing a tap
 // through to the regular start/pause action.
 canvas.addEventListener('pointerdown',e=>{
  if(!run)return
  e.stopImmediatePropagation()
  finish()
 },true)
 canvas.addEventListener('wheel',finish,true)
 window.addEventListener('keydown',e=>{
  if(!run||!['Escape','Space','KeyH','KeyW','KeyS','KeyF','Home',
   'ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.code))return
  finish()
  if(['Escape','KeyH','Space'].includes(e.code)){
   e.preventDefault()
   e.stopImmediatePropagation()
  }
 },true)
 return {enter,tick}
}
