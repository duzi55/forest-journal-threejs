// One passing shower. Seconds are scene time, including when the sundial
// is locked for painting. Every envelope is seekable without frame history.
export const duration=90
const clamp=x=>Math.max(0,Math.min(1,x))
function ease(x,a,b){
 const u=clamp((x-a)/(b-a))
 return u*u*(3-2*u)
}
// Integral of ease. Advance the cloud banks by the extra distance travelled
// during the gust, even when the recorder skips over the front in one step.
function area(t,a,b){
 const u=clamp((t-a)/(b-a))
 return (b-a)*u*u*u*(1-.5*u)+Math.max(0,t-b)
}

export function showerAt(t){
 const time=duration*clamp(t/duration)
 const gust=ease(time,8,34)-ease(time,49,74)
 return {
  time,gust,
  travel:.72*(area(time,8,34)-area(time,49,74)),
  cloud:ease(time,4,35)-ease(time,54,82),
  mist:ease(time,16,41)-ease(time,56,88),
  phase:time===0?'晴间多云':time<25?'雨云渐近':time<37?'初雨':time<55?'阵雨':
   time<67?'雨势渐弱':time<81?'云开见日':'雨后放晴'
 }
}

// The front crosses the upstream reach first. Height of the listener
// matters under a crown. Direct throughfall and delayed drip are distinct.
export function rainAt(time,x,z,cover=0){
 const t=time-Math.max(-8,Math.min(8,.135*x+.098*z))
 const rain=ease(t,25,39)-ease(t,52,65)
 const drip=cover*(ease(t,33,49)-ease(t,60,79))
 return {rain,drip,through:rain*(1-.83*cover)+.23*drip}
}

export function showerClock(){
 let start=0,held=0,playing=false
 // Leave residual water on the rock when the sky clears. After the
 // visible sequence, allow up to 25 more seconds of passive drying.
 const age=seconds=>playing?Math.min(duration+25,Math.max(0,seconds-start)):held
 const read=seconds=>Math.min(duration,age(seconds))
 function seek(seconds,time,play=false){
  held=Math.min(duration+25,Math.max(0,time))
  start=seconds-held
  playing=play
 }
 return {read,age,seek,
  running:seconds=>playing&&read(seconds)<duration,
  save:seconds=>({time:age(seconds),playing:playing&&age(seconds)<duration+25})}
}
