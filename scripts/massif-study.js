import {skyAccess} from '../src/scenes/stump-valley/massif-study/exposure.js'
import {backRanges,lowerPass} from '../src/scenes/stump-valley/massif-study/pass.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {light,setHour,shadowGLSL} from '../src/lighting/light.js'
import {treeShadows} from '../src/lighting/shadows.js'
import {sunHandle} from '../src/lighting/solar.js'
import {mainRidge} from '../src/scenes/stump-valley/massif-study/main-ridge.js'

const canvas=document.querySelector('canvas')
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),camera=new T.PerspectiveCamera(19,1,.5,3400)
const orbit=new OrbitControls(camera,canvas)
orbit.minDistance=139
orbit.maxDistance=560
orbit.maxPolarAngle=Math.PI*.514
orbit.minAzimuthAngle=-.9
orbit.maxAzimuthAngle=.98
orbit.enablePan=false
setHour(9)
const shadows=treeShadows(renderer)
const clay=new T.ShaderMaterial({
 uniforms:light,
 vertexShader:`
 attribute float skyAccess;
 varying vec3 at,axis;
 varying float ambient;
 void main(){
  ambient=skyAccess;axis=normal;at=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
 }`,
 fragmentShader:`
 uniform vec3 beam;
 ${shadowGLSL}
 varying vec3 at,axis;
 varying float ambient;
 void main(){
  vec3 n=normalize(axis);

  vec3 face=normalize(cross(dFdx(at),dFdy(at)));
  n=normalize(mix(n,face,.21));
  float cosSun=dot(n,beam);
  float block=shadowAt(at+face*.47,0.,receiverSlope(face));
  // Group neighbouring planes into values, while preserving the bevels.
  float bank=clamp(cosSun,0.,1.)*4.5;
  float group=(floor(bank)+smoothstep(.28,.78,fract(bank)))/4.5;
  cosSun=mix(cosSun,group,.49);
  float key=smoothstep(-.085,1.,cosSun)*(1.-block);
  float fill=.42+.58*n.y;
  vec3 rock=mix(vec3(.126,.17,.235),vec3(.296,.368,.446),fill*fill);
  rock*=ambient;
  rock+=vec3(.655,.596,.479)*key*(.56+.44*ambient);
  float range=length(cameraPosition-at);
  float air=smoothstep(146.,1190.,range)+.107*smoothstep(240.,410.,range)*(1.-smoothstep(-3.,36.,at.y));
  gl_FragColor=vec4(mix(rock,vec3(.74,.82,.88),min(.89,.95*air)),1.);
 }`
})
function relief(name,geometry){
 skyAccess(geometry)
 // Retain the full neighbourhood for normals and ambient occlusion.
 // Triangles buried below the receiving plane can skip both passes.
 if(geometry.userData.rowLength){
  const ids=geometry.index.array,point=geometry.attributes.position
  let count=0
  for(let i=0;i<ids.length;i+=3){
   const a=ids[i],b=ids[i+1],c=ids[i+2]
   if(Math.max(point.getY(a),point.getY(b),point.getY(c))< -5)continue
   ids[count++]=a
   ids[count++]=b
   ids[count++]=c
  }
  geometry.setDrawRange(0,count)
 }
 const m=new T.Mesh(geometry,clay)
 m.name=name
 m.userData.solidOccluder=true
 scene.add(m)
 return m
}
const main=relief('分水岭',mainRidge())
for(const g of backRanges())relief("远岭",g)
relief("谷口",lowerPass())
const floor=new T.PlaneGeometry(3000,2800).rotateX(-Math.PI/2).translate(0,-5,-485)
relief("谷底",floor).userData.solidOccluder=false
shadows.attach(scene,790,{center:[-151,32,-391],resolution:2048})
const sky=new T.Mesh(new T.SphereGeometry(2200,32,20),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,
 vertexShader:`varying float altitude;
 void main(){
  altitude=normalize(position).y;
  gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 }`,
 fragmentShader:`varying float altitude;
 void main(){
  gl_FragColor=vec4(mix(vec3(.994,.978,.93),vec3(.635,.767,.876),smoothstep(.08,.29,altitude)),1.);
 }`
}))
sky.frustumCulled=false
scene.add(sky)
const positions={
 home:[[0,27,0],[-164,44,-453],19.4],
 side:[[93,19,-232],[-168,42,-452],27],
 top:[[-198,447,-431],[-199,21,-469],44]
}
let frame=0
const handle=sunHandle(document.body,request,true)
function request(){
 if(frame)return
 frame=requestAnimationFrame(()=>{
  frame=0
  shadows.update()
  handle.sync(orbit.getAzimuthalAngle())
  renderer.render(scene,camera)
 })
}
let baseFov=19.4
function projection(){
 const spread=Math.max(1,1.61/camera.aspect)
 camera.fov=Math.min(90,2*T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(baseFov/2))*spread)))
 camera.updateProjectionMatrix()
}
function view(name){
 const [eye,target,fov]=positions[name]
 for(const b of document.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===name)
 camera.position.fromArray(eye)
 baseFov=fov
 orbit.target.fromArray(target)
 projection()
 orbit.update()
 request()
}
for(const button of document.querySelectorAll('[data-view]'))button.onclick=()=>view(button.dataset.view)
const solo=document.querySelector('#solo')
solo.onclick=()=>{
 const selected=solo.getAttribute('aria-pressed')!=='true'
 solo.setAttribute('aria-pressed',selected)
 for(const o of scene.children)if(o.userData.solidOccluder&&o!==main){
  o.visible=!selected
  if(selected)o.userData.shadowSource=false
  else delete o.userData.shadowSource
 }
 request()
}
function resize(){
 camera.aspect=canvas.clientWidth/canvas.clientHeight
 renderer.setPixelRatio(Math.min(devicePixelRatio,2))
 renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
 projection()
 request()
}
orbit.addEventListener('change',request)
window.addEventListener('resize',resize)
resize()
view('home')
