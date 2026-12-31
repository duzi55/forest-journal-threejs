import {passage} from './passage.js'
import {whiteCourt,whiteBlocked,whiteTrail,whiteFraming} from '../../environment/white-court.js'
import {lichen} from './lichen.js'
import {Group,MathUtils,SphereGeometry,Mesh,MeshBasicMaterial,BackSide,Color} from 'three'
import {light,paletteRow} from '../../lighting/light.js'
import {capture,scene,air,palette} from '../../materials/batches.js'
import {assemble} from '../../core/assemble.js'
import {routeCamera} from '../../camera/walk.js'
import {jadePlan,jadeTree} from '../../../library/scenes.js'
import {courtyardPiece} from '../../../library/models/alley.js'
import {limeWall} from '../../../library/models/lime-wall.js'
import {treeForms} from '../../../library/models/trees.js'
import {withFoliage} from '../../../library/models/tree-foliage.js'
import {courtYear} from '../../environment/court-year.js'

const {smoothstep}=MathUtils
const oldWood=palette('101215 201d1d 2e2c24 493f32 72614d a59b86')
const daylight=new Color(0xeaeae7),white=new Color(0xffffff),night=new Color(0x14233c)
// Align the raised paving with the sill. Each court keeps its local
// coordinates for the stone joints, roots, lamps and fallen leaf paths.
const offset=17.08,rise=.49
export const floorY=(x,z)=>z< -10.94?rise:z< -10.39?.38:z< -10?.19:0
function blocked(x,z,y){
 if(z< -11.63)return whiteBlocked(x,z+offset,y-rise)
 if(z< -10.65)return Math.abs(x)>.47||y>2.82
 return Math.abs(x)>1.16||z>8.49||
  (y<4.5&&Math.hypot(x-jadeTree.x,z-jadeTree.z)<.47)
}
export const view={immersive:true,localLights:true,north:1.828,shadowSpan:35.8,
 shadowFrame:{center:[0,3.15,-7.75],resolution:3072},flightSpeed:1.46,
 flightBounds:[-4.4,4.4,-offset-5.3,8.53],flight:{blocked,minHeight:.22,maxHeight:3.73}}

function summerFrame(cam,t){
 const wide=smoothstep(cam.aspect,.57,1.56),narrow=1-smoothstep(cam.aspect,.4,.57)
 const lift=(.164-.022*wide)*(1-smoothstep(t,.045,.61))
 const shift=.032*(1-smoothstep(t,.06,.59))
 cam.fov=62.2+3.8*wide+8.1*narrow+4*smoothstep(t,.07,.67)
 cam.setViewOffset(innerWidth,innerHeight,-shift*innerWidth,-lift*innerHeight,innerWidth,innerHeight)
}
const trail=z=>z< -11?whiteTrail(z+offset):-.29*smoothstep(-z,-6,-.6)+.29*smoothstep(-z,-.45,7.23)
const startZ=7
export function startCamera(cam){
 cam.position.set(trail(startZ),1.68,startZ)
 cam.aspect=innerWidth/innerHeight
 summerFrame(cam,0)
}
const arrival=offset-5
const step=(z,a,b)=>smoothstep(-z,a,b)
const autumnPart=z=>Math.max(0,(-z-arrival)/8.265)
function framing(cam){
 const z=cam.position.z
 if(z>=-9.14)return summerFrame(cam,(startZ-z)/15.12)
 const f=step(z,9.14,arrival+.18)
 whiteFraming(cam,autumnPart(z))
 const {offsetX,offsetY}=cam.view
 cam.fov=MathUtils.lerp(66.2,cam.fov,f)
 cam.setViewOffset(innerWidth,innerHeight,f*offsetX,f*offsetY,innerWidth,innerHeight)
}
const eyeY=z=>1.68+.19*step(z,9.67,10.15)+.19*step(z,10.15,10.57)+.11*step(z,10.57,11.02)
export const pathCamera=(request,overview)=>routeCamera(request,overview,trail,floorY,1,{
 startZ,endZ:-offset-3.265,speed:1.18,eyeY,frame:framing,
 heading:(t,h,z)=>.093*Math.sin(Math.PI*step(z,-5.8,3.3))+
  .285*smoothstep(autumnPart(z),.321,.754)-.346*smoothstep(autumnPart(z),.81,1),
 pitch:(t,a,z)=>-.095*step(z,-6,2.83)+.095*step(z,3.28,9.22)-.091*smoothstep(autumnPart(z),.1,.87)
})

const builders={alley:courtyardPiece,lane:(a,p,c)=>{c.add(limeWall(p))},foliage:withFoliage(treeForms)}
// A continuous plaster reveal, built in the wall's local metres. No second
// rectangle over the jambs, on either face of the gatehouse.
const gateSpan=12.27
const arch={...builders,lane:(a,p,c)=>{
 c.add(limeWall(p,{half:.765*6/gateSpan,top:3.052*4.8/4.12}))
}}
export function build(initial='spring'){
 let open
 const pieces=jadePlan().flatMap(p=>{
  if(p.id!=='house.lime-wall')return p
  // Cut a real opening beneath the tiled lintel. The tall skyline sits
  // above the second courtyard rather than closing its walking route.
  if(p.z===-11)return {...p,span:gateSpan}
  // Bury the end caps in the returns instead of leaving them flush.
  if(p.yaw&&p.z===-1)return {...p,span:p.span+.12}
  if(p.z< -12){
   const base=p.slope?5.35:4.04
   return {...p,height:p.height-base,y:base}
  }
  return p
 })
 for(const {id,x,z,y=0,yaw=0,span,height,slope,params} of pieces){
  const copies=id==='house.tiled-eaves'?Math.max(1,Math.round(span/(z< -13?8:6))):1
  for(let i=0;i<copies;i++){
   const {root,content}=assemble(id,params,id==='house.lime-wall'&&z===-11?arch:builders)
   content.position.set(0,0,0)
   root.rotation.y=yaw
   root.position.set(x,y,z< -12?(z< -13?-11.13:-11.08):z)
   if(span){
    const u=span/copies,along=u*(i-(copies-1)/2)
    root.translateX(along)
    root.scale.x=u/6
   }
   if(height)root.scale.y=height/4.8
   if(id==='house.tiled-eaves'&&yaw)root.scale.z=.74
   if(id==='house.tiled-eaves'&&z< -13)root.scale.y=1.85
   if(slope){
    root.updateMatrix()
    root.matrix.elements[1]=slope*root.scale.x
    root.matrixAutoUpdate=false
   }
   if(id===jadeTree.id){
    if(!params.courtyard)root.scale.z=.88
    for(const mesh of content.children){
     const g=mesh.geometry
     if(mesh.userData.treePart==='wood'){
      mesh.material.fragmentShader=mesh.material.fragmentShader.replace('float cut=floor(g*4.)/4.-.717;',`
       float dry=grain(bark*vec2(31.,16.)+.22*g)-.5;
       float fleck=grain(bark*vec2(77.,35.)+g)-.5;
       float cut=floor((g+.78*dry+.49*fleck)*4.)/4.-.78;
       gl_FragColor.rgb*=vec3(.77,.8,.76)+dry*.36+fleck*.41;
       float moss=1.-smoothstep(.04,.87,world.y-1.4*dry-.4*fleck);
       gl_FragColor.rgb*=mix(vec3(1.),vec3(.85,.94,.67),moss);
      `)
      const paint=g.getAttribute('color'),row=paletteRow(oldWood)
      for(let j=0;j<paint.count;j++)paint.setX(j,row)
     }
    }
   }
   if(z< -12)root.traverse(o=>{
    if(o.userData.solidOccluder)o.userData.shadowSource=false
    if(id==='house.lime-wall'&&o.isMesh){
     // The upper storey continues above a lintel, without a second moss line.
     o.material.vertexShader=o.material.vertexShader.replace('local=position;', 'local=position;local.y+=4.;')
    }
   })
   if(id==='house.courtyard-gate')open=passage(root)
   scene.add(root)
  }
 }
 lichen()
 const lane=new Group()
 const leaves=capture(lane,()=>whiteCourt(initial).seasonPaint.capture())
 lane.position.set(0,rise,-offset)
 const seasonPaint=courtYear(initial,{wet:true,companion:leaves})
 scene.add(lane)
 const space=new Mesh(new SphereGeometry(34,16,8),new MeshBasicMaterial({side:BackSide,color:daylight}))
 scene.add(space)
 return {seasonPaint,animate(seconds,eye){
  open((-eye.position.z-7.7)/2.89)
  air.value=0
  space.material.color.copy(daylight).lerp(white,step(eye.position.z,4,9)).lerp(night,light.sky.value.z)
 }}
}
