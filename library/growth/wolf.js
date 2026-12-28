import {MathUtils} from 'three'

// Bind the near model's joints, leaving the fur meshes and the gallery's
// placement of the outer root alone. See the pivot layout in models/wolf.js.
export function wolfGrowth(model,asset){
 const {content,update}=model
 const rig=content.getObjectByName(asset.name)
 const joints=parent=>parent.children.filter(child=>child.isGroup)
 const [body,...legs]=joints(rig)
 const [neck,tail]=joints(body)
 const [head]=joints(joints(neck)[0])
 const [leftEar,leftEye,rightEar,rightEye]=joints(head)
 const ears=[leftEar,rightEar],eyes=[leftEye,rightEye]
 // Remember the most recent unmodified pose. A paused age slider must
 // work in both directions without advancing the animation or compounding.
 const pose=[content,body,neck,head,tail,...ears,...eyes,...legs].map(node=>({
  node,p:node.position.clone(),r:node.rotation.clone(),s:node.scale.clone()
 }))
 function restore(){
  for(const {node,p,r,s} of pose){
   node.position.copy(p)
   node.rotation.copy(r)
   node.scale.copy(s)
  }
 }
 let age=1
 function grow(){
  if(age===1)return
  const pup=1-MathUtils.smoothstep(age,0,.88)
  const den=1-MathUtils.smoothstep(age,.04,.34)
  const size=1-.63*(1-age)**1.35
  content.position.multiplyScalar(size)
  content.scale.multiplyScalar(size)
  const length=1-.26*pup,depth=1-.12*pup,breadth=1+.06*pup
  const leg=1-.38*pup-.09*den
  // Compress the legs about the paw joints. Preserve the sole elevation
  // and transform both ends of each bone, including the breathing motion.
  const shoulder=legs[0].position.y
  const sole=legs[2].position.y-legs[2].scale.y*Math.cos(legs[2].rotation.z)
  body.position.y=sole+(shoulder-sole)*leg-(shoulder-body.position.y)*depth
  body.scale.set(length,depth,breadth)
  for(let i=0;i<legs.length;i+=4){
   const paw=legs[i+3]
   paw.position.x*=length
   paw.position.z*=breadth
   for(let j=i;j<i+3;j++){
    const joint=legs[j],angle=joint.rotation.z
    const dx=Math.sin(angle)*length,dy=Math.cos(angle)*leg
    joint.position.x*=length
    joint.position.y=sole+(joint.position.y-sole)*leg
    joint.position.z*=breadth
    joint.scale.y*=Math.hypot(dx,dy)
    joint.rotation.z=Math.atan2(dx,dy)
   }
  }
  // The short neck brings the pup's rounder skull down to its shoulders.
  // Compensate for the parent's scale so the muzzle grows later than the head.
  neck.scale.y=1-.19*pup
  head.scale.set((1-.09*pup)/length,(1+.12*pup)/(depth*neck.scale.y),(1+.17*pup)/breadth)
  head.rotation.z-=.12*pup+.16*den
  for(const ear of ears){
   ear.scale.y*=1-.28*pup-.18*den
   ear.rotation.x+=Math.sign(ear.position.z)*.83*den
  }
  for(const eye of eyes)eye.scale.y*=.06+.94*MathUtils.smoothstep(age,.045,.19)
  tail.scale.x*=1-.31*pup
  tail.scale.y*=1-.42*pup
  tail.rotation.z-=.12*pup
 }
 model.update=(...args)=>{
  if(age!==1)restore()
  const result=update(...args)
  for(const {node,p,r,s} of pose){
   p.copy(node.position)
   r.copy(node.rotation)
   s.copy(node.scale)
  }
  grow()
  return result
 }
 return {
  set(value){
   if(age!==1)restore()
   age=MathUtils.clamp(value,0,1)
   grow()
  },
  dispose(){
   if(age!==1)restore()
   model.update=update
  }
 }
}
