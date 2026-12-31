import {litter} from './litter.js'
import {watercolour} from './paper.js'
import {MathUtils,Mesh} from 'three'
import {scene,air} from '../../materials/batches.js'
import {routeCamera} from '../../camera/walk.js'
import {assemble} from '../../core/assemble.js'
import {lanePlan,laneWalls,laneTree,entryTree} from '../../../library/scenes.js'
import {treeForms} from '../../../library/models/trees.js'
import {withFoliage} from '../../../library/models/tree-foliage.js'
import {lanePiece} from '../../../library/models/lane.js'
import {wind} from '../../environment/wind.js'

export const floorY=()=>0
const {smoothstep}=MathUtils
function blocked(x,z,y){
 if(y<2.96&&[laneTree,entryTree].some(p=>Math.hypot(x-p.x,z-p.z)<.345))return true
 return laneWalls.some(([a,b,u,v,h])=>{
  if(y>h+.04)return false
  const dx=u-a,dz=v-b
  const t=MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
  return Math.hypot(x-a-dx*t,z-b-dz*t)<.26
 })
}
export const view={immersive:true,localLights:true,north:1.82,shadowSpan:12.4,
 shadowFrame:{center:[0,1.95,-.65],resolution:1536},flightSpeed:1.26,
 flightBounds:[-4.4,4.4,-5.3,6.8],flight:{blocked,minHeight:.14,maxHeight:6.3}}

// A level lens, shifted to keep verticals upright. Widen the composition
// from the same eye point on desktop and let the plaster run off the page.
function framing(cam,t){
 const aspect=cam.aspect,wide=smoothstep(aspect,.56,1.75)
 const shift=(.0992+.017*wide)*(1-smoothstep(t,.035,.48))
 const narrow=1-smoothstep(aspect,.41,.56)
 const left=(.064*wide-.025*narrow)*(1-smoothstep(t,.035,.43))
 cam.fov=60.9-5*wide+7.5*narrow+5*smoothstep(t,.05,.54)
 cam.setViewOffset(innerWidth,innerHeight,-left*innerWidth,-shift*innerHeight,innerWidth,innerHeight)
}
const trail=z=>-.336*smoothstep(-z,-4,.1)+.974*smoothstep(-z,.23,3.51)
export const pathCamera=(request,overview)=>routeCamera(request,overview,trail,floorY,1,{
 startZ:5,endZ:-3.265,speed:.89,eyeY:()=>1.68,frame:framing,
 heading:t=>.285*smoothstep(t,.321,.754)-.346*smoothstep(t,.81,1),
 pitch:t=>-.091*smoothstep(t,.1,.87)
})
const builders={lane:lanePiece,foliage:withFoliage(treeForms)}
export function build(){
 for(const {id,x,y=0,z,yaw=0,span,params} of lanePlan()){
  const {content,root}=assemble(id,params,builders)
  // The catalogue is centred for orbit inspection. Here use the original
  // foot, mounting plate or face as the model's attachment point.
  content.position.set(0,0,0)
  root.rotation.y=yaw
  root.position.set(x,y,z)
  // Close the last seam after the gallery sliders round to 5% steps.
  if(span)root.scale.x=span/6
  if(id===laneTree.id)root.traverse(obj=>{
   const u=obj.material?.uniforms
   if(u?.windPower)u.windPower=wind
  })
  if(id==='house.lane-paving'){
   const original=content.getObjectByProperty('isMesh',true)
   const extension=new Mesh(original.geometry,original.material)
   extension.userData={...original.userData}
   extension.position.z=10
   root.add(extension)
  }
  scene.add(root)
 }
 litter()
 return {finish:watercolour(),animate(){air.value=0}}
}
