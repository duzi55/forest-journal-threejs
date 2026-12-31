// Keep the annual clock independent of wind, camera, and the tree's age.
// Rendering a recording must not advance the interactive clock.
const seasons=['spring','summer','autumn','winter']
const spans=[6300,7800,10800,7600]
const index=s=>seasons.indexOf(s)
const next=s=>seasons[(index(s)+1)%4]
export function forestYear(initial,paint){
 let from=initial,to=initial,t=1,last=null,pending=null,loop=false,running=false
 let dirty=true
 function sample(a,b,q){
  paint(a,b,q)
  dirty=true
 }
 function show(){
  sample(from,to,t)
 }
 function begin(s){
  from=to;to=s;t=from===to?1:0
  running=t<1
 }
 function apply(s,animate=false){
  if(!seasons.includes(s))return
  last=pending=null;loop=false
  if(!animate){
   from=to=s;t=1;running=false;show()
  }else if(t<1){
   // A second click finishes the current release, even mid-flight.
   pending=to===s?null:s
   running=true
  }else begin(s)
 }
 function seek(value){
  const pos=Math.min(4,Math.max(0,value)),i=Math.min(3,Math.floor(pos))
  loop=running=false;pending=last=null
  from=seasons[i];to=next(from);t=pos-i
  if(t===0){to=from;t=1}
  show()
 }
 function toggle(){
  last=pending=null
  if(running){loop=running=false;return}
  loop=running=true
  if(t===1)begin(next(to))
 }
 function tick(now,paused=false){
  if(!running||paused){last=null;return false}
  const delta=last===null?0:Math.max(0,Math.min(240,now-last))
  last=now
  const span=to==='winter'?spans[2]:loop?spans[index(from)]:to==='spring'?5500:4100
  t=Math.min(1,t+delta/(pending?Math.min(1700,span):span))
  show()
  if(t===1){
   running=false
   if(pending){begin(pending);pending=null}
   else if(loop)begin(next(to))
  }
  return running
 }
 function capture(){
  const initial=t<.5?from:to
  return {initial,sample(cue){
   if(cue)sample(cue.from,cue.to,cue.mix)
   else show()
  },restore(){last=null;show()}}
 }
 show()
 return {apply,tick,capture,seek,toggle,
  shadowChanged(){const result=dirty;dirty=false;return result},
  get playing(){return running},
  get selected(){return pending||(t<1&&(loop||!running)?from:to)},
  get phase(){
   if(t===1||from===to)return to
   if(to==='winter'&&t>.1&&t<.94)return 'shedding'
   if(from==='winter'&&t>.09&&t<.91)return 'budding'
   return t<.55?from:to
  },
  get position(){
   if(next(from)===to)return index(from)+t
   return index(from)*(1-t)+index(to)*t
  }
 }
}
