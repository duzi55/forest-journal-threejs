import {litter} from './white-litter.js'
import {MathUtils,Mesh} from 'three'
import {scene,air} from '../materials/batches.js'
import {assemble} from '../core/assemble.js'
import {lanePlan,laneWalls,laneTree,entryTree} from '../../library/scenes.js'
import {treeForms} from '../../library/models/trees.js'
import {withFoliage} from '../../library/models/tree-foliage.js'
import {lanePiece} from '../../library/models/lane.js'
import {courtYear} from './court-year.js'

const {smoothstep}=MathUtils
export function whiteBlocked(x,z,y,joined=false){
 if(joined&&z>5.25&&Math.abs(x)>.47)return true
 if(y<2.96&&[laneTree,entryTree].some(p=>Math.hypot(x-p.x,z-p.z)<.345))return true
 return laneWalls.some(([a,b,u,v,h],i)=>{
  if(joined&&i===6)return false
  if(y>h+.04)return false
  const dx=u-a,dz=v-b
  const t=MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
  return Math.hypot(x-a-dx*t,z-b-dz*t)<.26
 })
}
// A level lens, shifted to keep verticals upright. Widen the composition
// from the same eye point on desktop and let the plaster run off the page.
export function whiteFraming(cam,t){
 const aspect=cam.aspect,wide=smoothstep(aspect,.56,1.75)
 const shift=(.0992+.017*wide)*(1-smoothstep(t,.035,.48))
 const narrow=1-smoothstep(aspect,.41,.56)
 const left=(.064*wide-.025*narrow)*(1-smoothstep(t,.035,.43))
 cam.fov=60.9-5*wide+7.5*narrow+5*smoothstep(t,.05,.54)
 cam.setViewOffset(innerWidth,innerHeight,-left*innerWidth,-shift*innerHeight,innerWidth,innerHeight)
}
export const whiteTrail=z=>-.336*smoothstep(-z,-4,.1)+.974*smoothstep(-z,.23,3.51)
const builders={lane:lanePiece,foliage:withFoliage(treeForms)}
export function whiteCourt(initial='autumn',joined=false){
 for(const {id,x,y=0,z,yaw=0,span,params} of lanePlan()){
  // The back of the alley meets the gatehouse at its threshold.
  if(joined&&id==='house.lime-wall'&&z===laneWalls[6][1])continue
  const {content,root}=assemble(id,params,builders)
  // The catalogue is centred for orbit inspection. Here use the original
  // foot, mounting plate or face as the model's attachment point.
  content.position.set(0,0,0)
  root.rotation.y=yaw
  root.position.set(x,y,z)
  // Close the last seam after the gallery sliders round to 5% steps.
  if(span)root.scale.x=span/6
  if(id==='house.lane-paving'){
   const original=content.getObjectByProperty('isMesh',true)
   const geo=joined?original.geometry.clone():original.geometry
   if(joined){
    const a=geo.attributes.position
    for(let i=0;i<a.count;i++)a.setZ(i,Math.min(-4.16,a.getZ(i)))
    geo.computeBoundingSphere()
   }
   const extension=new Mesh(geo,original.material)
   extension.userData={...original.userData}
   if(joined){
    delete extension.userData.draft
    delete extension.userData.solidOccluder
   }
   extension.position.z=10
   root.add(extension)
  }
  scene.add(root)
 }
 const seasonPaint=courtYear(initial,{ground:litter()})
 return {seasonPaint,animate(){air.value=0}}
}
