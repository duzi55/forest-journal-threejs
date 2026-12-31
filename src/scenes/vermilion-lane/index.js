import {MathUtils} from 'three'
import {routeCamera} from '../../camera/walk.js'
import {whiteCourt as buildWhite,whiteTrail as trail,whiteBlocked as blocked,whiteFraming as framing} from '../../environment/white-court.js'

export const build=initial=>buildWhite(initial)
export const floorY=()=>0
const {smoothstep}=MathUtils
export const view={immersive:true,localLights:true,north:1.82,shadowSpan:12.4,
 shadowFrame:{center:[0,1.95,-.65],resolution:1536},flightSpeed:1.26,
 flightBounds:[-4.4,4.4,-5.3,6.8],flight:{blocked,minHeight:.14,maxHeight:6.3}}

const startZ=5
export function startCamera(cam){
 cam.position.set(trail(startZ),1.68,startZ)
 cam.aspect=innerWidth/innerHeight
 framing(cam,0)
}
export const pathCamera=(request,overview)=>routeCamera(request,overview,trail,floorY,1,{
 startZ,endZ:-3.265,speed:.89,eyeY:()=>1.68,frame:framing,
 heading:t=>.285*smoothstep(t,.321,.754)-.346*smoothstep(t,.81,1),
 pitch:t=>-.091*smoothstep(t,.1,.87)
})
