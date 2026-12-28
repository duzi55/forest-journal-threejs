import * as T from 'three'
import {air,scene} from '../../materials/batches.js'
import {routeCamera} from '../../camera/walk.js'
import {land,trail} from './land.js'
import {buildGround,buildBanks,buildTerrain} from './terrain.js'
import {rootBed} from './root-bed.js'
import {valleyShower} from './shower.js'
import {horizon} from './horizon.js'
import {gradedMeshes} from '../../environment/graded-meshes.js'
import {deadwood,crags,frameTrees} from './grove.js'
import {footing} from './footing.js'
import {valleySun} from './sunbreaks.js'
import {travellers} from './travellers.js'

export {trail}
const {smoothstep:s,lerp}=T.MathUtils
const {abs,hypot,atan2}=Math
const far=2500
let floors={floor:land}
export const floorY=(x,z)=>floors.floor(x,z)
function lens(cam,aspect,p){
 const tall=1-s(aspect,.53,1.77),home=1-s(hypot(p.x,p.z),.1,13)
 const wide=lerp(44,76,tall)
 cam.fov=lerp(61+15*tall,wide,home)
 cam.clearViewOffset()
 // Keep the lookout and the right-hand break inside portrait shots.
 if(tall>.01&&home>0)cam.setViewOffset(aspect,1,.084*tall*home*aspect,0,aspect,1)
}
export const view={
 immersive:true,startFree:true,touchDpr:1.5,startZ:0,far,north:0,
 flightBounds:[-54,58,-111,22],flightSpeed:3.12,
 flight:{frame:lens,minHeight:.23,maxHeight:53,blocked:(x,z,y)=>floors.blocked?.(x,z,y)},
 shadowSpan:160,shadowFrame:{center:[0,6,-50],resolution:2048}
}
const support=Array.from({length:31},(_,i)=>.5+.5*Math.cos((i-15)*Math.PI/16))
export function eyeY(z,height=floorY){
 const y=v=>height(trail(v),v)
 let eye=1.62
 for(let i=0;i<support.length;i++)eye+=support[i]*y(z+(i-15)*.058)/16
 return lerp(10,eye,s(abs(z),0,1.75))
}
export const endZ=-54.6
export function compose(cam,yaw=0,pitch=0){
 const {x,z}=cam.position,t=-z
 const water=s(t,15,26)*(1-s(t,27,34))
 const ford=s(t,29,32)*(1-s(t,33,40))
 const looking=s(t,36,58)
 const turn=atan2(x-18.9,z+82)
 const descent=s(t,.23,10)*(1-s(t,12,22))
 const bearing=lerp(.194*descent-.461*ford-.32*water-.209*s(t,32,37),turn,looking)
 const rise=s(t,43,56)
 const tilt=-Math.PI/30-.214*descent-.249*water-.391*ford+.165*s(t,33,48)+rise*.325
 cam.rotation.set(tilt+pitch,bearing+yaw,0,'YXZ')
 lens(cam,cam.aspect,cam.position)
 cam.updateProjectionMatrix()
 cam.updateMatrixWorld()
}
export const pathCamera=(request,overview)=>routeCamera(request,overview,trail,floorY,1,{
 startZ:0,endZ,eyeY,far,speed:2.25,shift:()=>0,
 frame(cam,progress,yaw,pitch){compose(cam,yaw,pitch)}
})
export function startCamera(eye){
 eye.position.set(0,10,0)
 compose(eye)
}
// The ledge is tilted. Place the two people against its actual planes,
// independently of the smoothed floor used to guide a walking camera.
export function lookout(stone,trunk){
 const pair=travellers()
 const ray=new T.Raycaster(new T.Vector3(0,10,0),new T.Vector3(0,-1,0))
 pair.position.set(-5.88,0,-27.42)
 for(const person of pair.children){
  const x=pair.position.x+person.position.x,z=pair.position.z+person.position.z
  ray.ray.origin.set(x,10,z)
  const top=ray.intersectObject(stone,false)[0]
  if(!top)throw Error('旅人脚下缺少岩台')
  person.position.y=top.point.y-.006
 }
 // Short-range, non-directional contact only. Track the actual boot,
 // staff and seat transforms. Long shadows remain in the shared sun pass.
 pair.updateMatrixWorld(true)
 const sole=[],rootLine=[]
 function contact(person,x,z,r){
  const p=pair.children[person].localToWorld(new T.Vector3(x,0,z))
  sole.push(new T.Vector4(...p,r))
 }
 contact(0,-.119,-.008,.19)
 contact(0,.119,-.074,.184)
 contact(0,.336,-.236,.086)
 contact(1,0,.015,.405)
 contact(1,.044,-.463,.234)
 // Follow the three exposed downhill roots on the east face.
 const paths=trunk.userData.rootPaths.filter(line=>!line[0].fork).sort((a,b)=>b.at(-1).seat.x-a.at(-1).seat.x)
 for(const line of paths.slice(0,3)){
  // End the contact at the last exposed ring. Projecting the buried
  // tip onto the stone paints a dark streak beyond the visible wood.
  for(const i of [-4,-3,-3,-2]){
   const {seat:p,r}=line.at(i)
   rootLine.push(new T.Vector4(p.x,p.y,p.z,r*.54))
  }
 }
 stone.material.defines.ROCK_CONTACTS=1
 Object.assign(stone.material.uniforms,{sole:{value:sole},rootLine:{value:rootLine}})
 scene.add(pair)
 return pair
}
export function build(season,request){
 const ground=buildGround()
 const wood=deadwood(ground.heightAt)
 const bed=rootBed(ground,wood.hero)
 const sky=horizon(ground)
 const stone=crags(ground.heightAt)
 const banks=buildBanks(ground)
 let sunlight
 const {trunks,plant,stand,crowns}=frameTrees(ground.heightAt,request,m=>sunlight?.bindMaterial(m),banks.chart)
 const guests=lookout(stone,trunks[0])
 floors=footing(ground,[stone,wood.hero,...wood.logs,...wood.snags,...trunks],guests)
 const soil=bed.plant(floors.occupied)
 const ferns=plant(soil)
 const floor=buildTerrain(ground,soil,banks)
 const detail=gradedMeshes()
 for(const tree of [wood.hero,...wood.logs,...wood.snags])detail.add(tree.children[0])
 for(const person of guests.children)detail.add(person)
 const weather=valleyShower(scene,floors.rainSurface,crowns)
 sunlight=valleySun(scene,ground,sky.banks,weather)
 sky.prepareLight=sunlight.update
 async function prepare(camera,current){
  await Promise.all([stand.prepare(camera,current),detail.prepare(camera,current)])
 }
 return {sky,sunlight,stand,prepare,weather,animate(seconds,camera){
  const airTime=weather.update(seconds,sunlight,sky)
  air.value=0
  floor.update(seconds,camera)
  ferns(camera)
  const streaming=stand.update(camera)
  if(detail.update(camera)||streaming)request?.()
  sky.update(airTime,camera)
 }}
}
