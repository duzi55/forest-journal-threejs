import {winterControls} from './winter-controls.js'
import {duration,showerAt} from '../environment/weather.js'

// The valley synthesizes its own rain only when the listener opts in.
function rainSound(){
 const ctx=new AudioContext()
 const buffer=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate)
 const samples=buffer.getChannelData(0)
 for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
 function layer(type,hz){
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),level=ctx.createGain()
  filter.type=type;filter.frequency.value=hz
  level.gain.value=0
  source.buffer=buffer;source.loop=true
  source.connect(filter).connect(level).connect(ctx.destination)
  source.start(0,hz%3)
  return value=>level.gain.setTargetAtTime(value,ctx.currentTime,.13)
 }
 const wind=layer('lowpass',370),far=layer('bandpass',1210),near=layer('highpass',4560)
 return {update(state,point,volume){
  wind(.21*state.gust*volume)
  far(.108*state.mist*volume)
  near(.059*(point.through+.42*point.drip)*volume)
 },close:()=>ctx.close()}
}

export function showerControls(request,now,resume){
 const $=id=>document.getElementById(id)
 const panel=$('showerPanel'),slider=$('showerTime'),start=$('showerPlay'),sound=$('showerSound')
 const snow=winterControls(request,now,resume)
 let weather,audio
 function mute(){
  audio?.close()
  audio=null
  sound.setAttribute('aria-pressed','false')
 }
 sound.hidden=!window.AudioContext
 sound.onclick=()=>{
  if(audio)mute()
  else{audio=rainSound();sound.setAttribute('aria-pressed','true')}
  request()
 }
 start.onclick=()=>{
  const t=now(),time=weather.read(t),play=!weather.running(t)
  weather.seek(t,time===duration?0:time,play)
  if(play)resume()
  request()
 }
 slider.oninput=()=>{weather.seek(now(),Number(slider.value));request()}
 $('showerReset').onclick=()=>{weather.seek(now(),0);request()}
 return {
  attach(control){
   mute()
   const winter=control?.kind==='snow'
   snow.attach(winter?control:null)
   weather=winter?null:control
   panel.hidden=!weather
   $('rainIcon').toggleAttribute('hidden',!weather)
   $('weatherToggle').title=winter?'时间、风力、降雪、风声和打光':weather?'时间、风力、阵雨和打光':'时间、风力和打光'
  },
  update(eye,paused,recording){
   if(!weather)return snow.update(paused,recording)
   const t=now(),time=weather.read(t),state=showerAt(time)
   const label=state.phase+' · '+Math.floor(time)+' 秒'
   if($('showerPhase').textContent!==label){
    $('showerPhase').textContent=label
    slider.setAttribute('aria-valuetext',label)
   }
   const action=weather.running(t)?'暂停阵雨':time===duration?'重播阵雨':time?'继续阵雨':'播放阵雨'
   if(start.textContent!==action)start.textContent=action
   slider.value=time
   if(audio&&eye){
    const player=window.frameElement?.grovePlayer?.audio||$('score')
    audio.update(state,weather.sample(time,eye.position),paused||recording||player.muted?0:player.volume)
   }
  },
  quiet(){snow.quiet();if(audio)audio.update({gust:0,mist:0},{through:0,drip:0},0)}
 }
}
