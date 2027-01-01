import * as T from 'three'
import {locomotion} from './locomotion.js'

// Keep the rail, orbit and follow cameras untouched. In particular, the
// projection shift on the trail is part of the composition at take-over.
export function freeCamera(request,onMode){
 const eye=new T.PerspectiveCamera(),home=new T.PerspectiveCamera()
 const keys=new Set(),stick=new T.Vector2()
 const pad=document.getElementById('flightPad'),lifts=document.querySelectorAll('[data-lift]')
 const clamp=T.MathUtils.clamp
 let view,terrain,scale,body,active=false,held=null,drag=null,changed=false
 let lastJump=-Infinity,sway=true
 const controls=['KeyW','KeyS','KeyA','KeyD','KeyE','KeyQ','ShiftLeft','ShiftRight','Space']
 function reset(){
  stop()
  eye.copy(home)
  eye.rotation.reorder('YXZ')
  body=locomotion(eye,view,terrain,scale)
  onMode(body.flying)
  changed=true;request()
 }
 function enter(from,scene,floorY,metresPerUnit){
  active=true
  view=scene;terrain=floorY;scale=metresPerUnit
  if(from.isPerspectiveCamera)home.copy(from)
  else{
   // Match the span of the miniature at the orbit pivot.
   home.clearViewOffset()
   home.zoom=1;home.fov=50
   home.position.copy(from.position);home.quaternion.copy(from.quaternion)
   const dist=from.top/from.zoom/Math.tan(home.fov*Math.PI/360)
   home.translateZ(dist-22)
  }
  home.far=view.far??Math.max(100,home.position.length()+60)
  home.near=.028
  reset()
 }
 function fly(on){
  lastJump=-Infinity
  body.fly(on)
  onMode(body.flying)
  changed=true;request()
 }
 function jump(time){
  if(time-lastJump<=300)fly(!body.flying)
  else{
   lastJump=time
   body.jump()
   request()
  }
 }
 function movePad(e){
  if(e.pointerId!==held)return
  const b=pad.getBoundingClientRect()
  stick.set(e.clientX-b.x-b.width/2,e.clientY-b.y-b.height/2).divideScalar(b.width*.32).clampLength(0,1)
  pad.firstElementChild.style.transform='translate('+stick.x*92+'%,'+stick.y*92+'%)'
  request()
 }
 function center(){
  held=null;stick.set(0,0);pad.firstElementChild.style.transform=''
 }
 pad.onpointerdown=e=>{
  if(held!==null)return
  held=e.pointerId;pad.setPointerCapture(held);movePad(e)
 }
 pad.onpointermove=movePad
 pad.onlostpointercapture=pad.onpointercancel=pad.onpointerup=e=>{if(held===e.pointerId)center()}
 const lifting=new Map()
 for(const button of lifts){
  button.onpointerdown=e=>{
   if(!active)return
   button.setPointerCapture(e.pointerId)
   const lift=Number(button.dataset.lift)
   lifting.set(e.pointerId,lift)
   if(lift>0)jump(e.timeStamp)
   request()
  }
  button.onlostpointercapture=button.onpointerup=button.onpointercancel=e=>lifting.delete(e.pointerId)
 }
 function stop(){
  keys.clear();lifting.clear();center();drag=null;lastJump=-Infinity
 }
 window.addEventListener('blur',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 window.addEventListener('keyup',e=>keys.delete(e.code))
 function key(e){
  if(e.ctrlKey||e.altKey||e.metaKey)return
  if(e.code==='Home'){e.preventDefault();reset()}
  if(!controls.includes(e.code))return
  e.preventDefault()
  if(e.repeat||keys.has(e.code))return
  keys.add(e.code)
  if(e.code==='Space')jump(e.timeStamp)
  if((e.code==='KeyE'||e.code==='KeyQ')&&!body.flying)fly(true)
  request()
 }
 function look(dx,dy){
  const k=2.25/Math.min(innerWidth,innerHeight)
  eye.rotation.y-=dx*k
  eye.rotation.x=clamp(eye.rotation.x-dy*k,-1.54,1.54)
  changed=true;request()
 }
 function update(dt){
  const down=k=>Number(keys.has(k))
  const x=down('KeyD')-down('KeyA')+stick.x,z=down('KeyS')-down('KeyW')+stick.y
  let y=down('KeyE')+down('Space')-down('KeyQ')
  for(const lift of lifting.values())y+=lift
  const run=keys.has('ShiftLeft')||keys.has('ShiftRight')||stick.length()>.94
  if(body.step(Math.min(.1,dt),x,body.flying?clamp(y,-1,1):0,z,run,sway))changed=true
  const moving=changed
  if(moving)request()
  changed=false
  const v=home.view,profile=view.flight
  if(profile?.frame)profile.frame(eye,innerWidth/innerHeight,eye.position)
  else if(v?.enabled)eye.setViewOffset(innerWidth,innerHeight,innerWidth*v.offsetX/v.fullWidth,innerHeight*v.offsetY/v.fullHeight,innerWidth,innerHeight)
  eye.aspect=innerWidth/innerHeight
  eye.updateProjectionMatrix();eye.updateMatrixWorld()
  return {eye,moving}
 }
 return {eye,get active(){return active},enter,exit(){active=false;stop()},stop,key,reset,update,
  toggleFly(){fly(!body.flying)},
  setSway(on){sway=on;if(active)request()},
  wheel(d){body.wheel(d);changed=true;request()},
  start(e){if(!drag)drag=e},
  drag(e){
   if(drag?.pointerId!==e.pointerId)return
   look(e.clientX-drag.clientX,e.clientY-drag.clientY);drag=e
  },
  end(e){if(drag?.pointerId===e.pointerId)drag=null}
 }
}
