import {winterWeather} from './snowfall.js'
import {verge} from './verge.js'
import {winterSky} from './sky.js'
import {homestead,blocked} from './homestead.js'
import * as T from 'three'
import {scene} from '../../materials/batches.js'
import {routeCamera} from '../../camera/walk.js'
import {snowGround,trackX} from '../../environment/snow-track.js'

const {smoothstep,lerp}=T.MathUtils
let ground
export const floorY=(x,z)=>ground?.heightAt(x,z)??0
// Short winter arc, in the local meridian. The common solar controls
// rotate it into scene coordinates and still accept a manual override.
function solarCourse(altitude,ray,pigment){
 const up=Math.max(0,altitude)
 ray.y=(.016+.166*up)*Math.hypot(ray.x,ray.z)
 ray.normalize()
 pigment.y=Math.max(pigment.y,.195*(1-smoothstep(up,.69,1)))
}
export const view={immersive:true,far:295,north:-1.522,solarCourse,shadowSpan:69,
 shadowFrame:{center:[0,2,-25],resolution:3072},flightSpeed:2.6,
 flightBounds:[-19,19,-62,9],flight:{blocked,minHeight:.2,maxHeight:13}}
const trail=z=>trackX(z)-trackX(0)*(1-smoothstep(-z,0,6))
function frame(cam,t){
 const wide=smoothstep(cam.aspect,.56,1.79),close=smoothstep(t,.02,.76)
 cam.fov=lerp(51.6-14.8*wide+8*(1-smoothstep(cam.aspect,.37,.53)),65,close)
 cam.setViewOffset(innerWidth,innerHeight,0,-(.01+.114*close)*innerHeight,innerWidth,innerHeight)
}
export const pathCamera=(request,overview)=>routeCamera(request,overview,trail,floorY,1,{
 startZ:0,endZ:-41,speed:1.84,frame,far:295,
 pitch:()=>0,heading:(t,h)=>h*.46+.52*smoothstep(t,.54,.99),
 eyeY:z=>1.47+.25*(floorY(trail(z),z-.41)+2*floorY(trail(z),z)+floorY(trail(z),z+.41))
})
export function build(){
 ground=snowGround()
 scene.add(ground.mesh)
 const houses=homestead(floorY)
 verge(floorY)
 const weather=winterWeather(scene,ground)
 const sky=winterSky(ground.mesh.material.uniforms.brush,weather.squall)
 return {sky,weather,animate(seconds,eye){
  weather.update(seconds)
  sky.update(seconds,eye)
  houses(seconds,eye)
 }}
}
