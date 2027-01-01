import {MathUtils,Vector3,Object3D} from 'three'

const {clamp}=MathUtils
const level=()=>0

// Positions and collision tests use the scene's own units. Only the jump,
// gravity and head motion are authored in metres.
export function locomotion(eye,view,floorY=level,metresPerUnit=1){
 const p=eye.position,dir=new Vector3(),unit=1/metresPerUnit
 const {blocked,minHeight=.085,maxHeight=16}=view.flight??{}
 const bounds=view.flightBounds??[-10,10,-26,17]
 const speed=view.flightSpeed??(view.immersive?1.02:clamp(p.length()*.24,1.9,8))
 const ground=()=>floorY(p.x,p.z)
 const entryHeight=p.y-ground()
 // Keep an overhead composition at takeover. Descending from it restores
 // human eye height, even in a miniature with no terrain sampler.
 const overhead=entryHeight>2.6*unit||entryHeight<.4*unit
 const standing=overhead?1.59*unit:entryHeight
 let flying=overhead,airborne=false,velocity=0,phase=0,weight=0,bob=0,roll=0

 function fly(on){
  if(on===flying)return
  unbob()
  flying=on
  airborne=!on
  // A quick second tap can arrive before the first jump frame.
  velocity=on?Math.max(0,standing+.38*unit-(p.y-ground()))*9:0
 }
 function jump(){
  if(flying||airborne)return
  airborne=true
  velocity=6.65*unit
 }
 function moveY(y){
  if(!blocked?.(p.x,p.z,y)){p.y=y;return true}
  // Find the last clear position below a lintel or above a roof.
  let edge=y
  for(let i=0;i<7;i++){
   const mid=(p.y+edge)*.5
   if(blocked(p.x,p.z,mid))edge=mid
   else p.y=mid
  }
  return false
 }
 function horizontal(dx,dz){
  const [left,right,back,front]=bounds
  const x=view.immersive?clamp(p.x+dx,left,right):p.x+dx
  const z=view.immersive?clamp(p.z+dz,back,front):p.z+dz
  const oldX=p.x,oldZ=p.z
  if(!blocked?.(x,p.z,p.y))p.x=x
  if(!blocked?.(p.x,z,p.y))p.z=z
  return Math.hypot(p.x-oldX,p.z-oldZ)
 }
 function advance(x,lift,z,seconds,run,scroll=0){
  dir.set(x,0,z).clampLength(0,1)
  if(flying&&!view.immersive)dir.applyQuaternion(eye.quaternion)
  else dir.applyAxisAngle(Object3D.DEFAULT_UP,eye.rotation.y)
  const rate=speed*(run?(flying?3:1.8):1)
  const distance=scroll||seconds*rate
  const steps=Math.max(1,Math.ceil(Math.max(seconds*60,distance/.12)))
  const dt=seconds/steps,d=distance/steps
  let walked=0
  for(let i=0;i<steps;i++){
   if(!x&&!z&&!lift&&!airborne&&!velocity)break
   const before=ground()
   const travelled=horizontal(dir.x*d,dir.z*d)
   const floor=ground(),base=floor+standing
   if(flying){
    if(lift)velocity=0
    const y=p.y+(lift+dir.y)*d+velocity*dt
    const next=view.immersive?floor+clamp(y-before,minHeight,maxHeight):Math.max(y,floor+minHeight)
    if(!moveY(next))velocity=0
    velocity*=Math.exp(-10*dt)
    if(velocity<.01*unit)velocity=0
    continue
   }
   if(!airborne){
    if(p.y-base>.32*unit)airborne=true
    else moveY(base)
   }
   if(airborne){
    const y=p.y+velocity*dt-10*unit*dt*dt
    velocity-=20*unit*dt
    if(y<=base){
     moveY(base)
     airborne=false;velocity=0
    }else if(!moveY(Math.min(y,floor+maxHeight))||y>=floor+maxHeight){
     airborne=velocity>0
     velocity=0
    }
   }else walked+=travelled
  }
  return walked
 }

 // Remove the previous render offset before any terrain or collision query.
 // It must never become part of the next step, even on a sloping trail.
 function unbob(){
  if(bob)p.y-=bob
  if(roll)eye.rotation.z-=roll
  bob=roll=0
 }
 function step(dt,x,lift,z,run,sway){
  unbob()
  const moving=x||lift||z||airborne||velocity||weight
  if(!moving)return false
  const distance=advance(x,lift,z,dt,run)
  const stride=speed*(run?1.35:1.08)
  phase=(phase+distance/stride*Math.PI*2)%(Math.PI*2)
  const intensity=sway&&distance?Math.min(run?1.45:1,distance/(speed*dt)):0
  weight=MathUtils.damp(weight,intensity,15,dt)
  if(weight<.005)weight=0
  bob=unit*.024*weight*Math.sin(phase*2)
  roll=.004*weight*Math.sin(phase)
  p.y+=bob
  eye.rotation.z+=roll
  return true
 }
 function wheel(delta){
  unbob()
  advance(0,0,Math.sign(delta),0,false,speed*Math.min(Math.abs(delta),180)*.0018)
 }
 return {step,wheel,jump,fly,get flying(){return flying}}
}
