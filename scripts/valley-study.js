import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {scene,air,resetSeed} from '../src/materials/batches.js'
import {valleySun,overhead} from '../src/scenes/stump-valley/sunbreaks.js'
import {buildTerrain} from '../src/scenes/stump-valley/terrain.js'
import {clock,wind} from '../src/environment/wind.js'
import {setSunDirection,light,setHour} from '../src/lighting/light.js'
import {treeShadows} from '../src/lighting/shadows.js'

const $=id=>document.getElementById(id)
const canvas=$('drawing'),load=$('load')

function message(tip){
 load.hidden=false
 load.setAttribute('role','alert')
 load.querySelector('p').textContent=tip
}

// Keep the study independent of the mountain and cloud passes. Soft light
// at eye level gives a value reference without introducing a second scene.
function airWash(){
 const material=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{beam:light.beam},vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
   }`,
  fragmentShader:`
   varying vec3 ray;
   uniform vec3 beam;
   void main(){
    vec3 d=normalize(ray);
    float h=smoothstep(-.02,.41,d.y);
    vec3 mist=mix(vec3(.92,.936,.903),vec3(.581,.728,.841),h);
    float sun=pow(max(0.,dot(beam,d)),4.);
    gl_FragColor=vec4(mist+vec3(.125,.084,.042)*sun,1.);
   }`
 })
 const sky=new T.Mesh(new T.SphereGeometry(490,36,20),material)
 sky.renderOrder=2
 sky.frustumCulled=false
 scene.add(sky)
}

// The grass has permanent silhouettes independent of the frustum. Their
// light-camera visibility must follow the selected layer as well.
function setLayer(key,group,visible){
 $(key).setAttribute('aria-pressed',String(visible))
 group.visible=visible
 group.traverse(obj=>{
  if(!obj.userData.solidOccluder&&!obj.userData.treePart)return
  if(visible)delete obj.userData.shadowSource
  else obj.userData.shadowSource=false
 })
}
function study(){
 const context=canvas.getContext('webgl2',{antialias:true,alpha:false})
 if(!context){message('请在支持 WebGL 2 的浏览器中打开这个地形样例。');return}
 const renderer=new T.WebGLRenderer({canvas,context,antialias:true})
 const camera=new T.PerspectiveCamera(44,1,.055,600)
 const shadows=treeShadows(renderer)
 resetSeed()
 setHour(9)
 setSunDirection(null)
 light.enabledForest.value=1
 air.value=0
 wind.value=.3
 const terrain=buildTerrain()
 const {ground,water,grass}=terrain
 const low=overhead(scene)
 const sunlight=valleySun(scene,ground,[low])
 const rawTurf={value:false}
 function inspectSurface(material){
  material.defines.INSPECT_TURF=1
  material.uniforms.rawTurf=rawTurf
 }
 inspectSurface(ground.mesh.material)
 grass.traverse(o=>{if(o.isMesh)inspectSurface(o.material)})
 airWash()
 setLayer('water',water,true)
 setLayer('grass',grass,false)
 shadows.attach(scene,160,{center:[0,6,-50],resolution:2048})

 const orbit=new OrbitControls(camera,canvas)
 orbit.enablePan=false
 orbit.zoomSpeed=.86
 orbit.rotateSpeed=.63
 orbit.minPolarAngle=.026
 orbit.maxPolarAngle=Math.PI*.455
 const {clamp,smoothstep:s}=T.MathUtils
 let view='main',running=!matchMedia('(prefers-reduced-motion: reduce)').matches
 let time=0,last=0,frame=0,dirty=true
 function position(){
  const a=1-s(camera.aspect,.6,1.5)
  const floor=ground.heightAt(3.23,-29.11)
  const [x,y,z,tx,ty,tz,angle,maximum]={
   main:[a*3.8,10+3*a,0,-1.1,1.69,-34.5,44+13*a,61],
   bank:[3.23,floor+1.23,-29.11,-1.18,1.238,-26.97,50+10*a,18],
   meadow:[7.71,3.33+.68*a,-20.2,12.68,2.47,-26.28,36+11*a,45],
   above:[0,41+20*a,-30,-.9,1.17,-36.3,48,74]
  }[view]
  camera.fov=angle
  camera.updateProjectionMatrix()
  camera.position.set(x,y,z)
  orbit.target.set(tx,ty,tz)
  orbit.maxDistance=maximum
  orbit.minDistance=(view==='bank'||view==='meadow')?1.95:6
  orbit.update()
  dirty=false
  request()
 }
 function resize(){
  const w=innerWidth,h=innerHeight
  const dpr=Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.5:2,Math.sqrt(3250000/(w*h)))
  renderer.setPixelRatio(dpr);renderer.setSize(w,h,false)
  light.canvasHeight.value=canvas.height
  camera.aspect=w/h;camera.updateProjectionMatrix()
  if(!dirty)position()
  request()
 }
 function render(){
  // Clear the wet stones on tight orbits and follow the rising bank.
  const p=camera.position
  p.y=Math.max(p.y,(ground.heightAt(p.x,p.z)??0)+.48,2.18)
  camera.lookAt(orbit.target)
  camera.updateMatrixWorld()
  clock.value=time
  terrain.update(time,camera)
  low.update(time)
  sunlight.update(renderer)
  shadows.update()
  renderer.render(scene,camera)
 }
 function tick(now){
  frame=0
  if(running&&last)time+=clamp((now-last)*.001,0,.15)
  last=now
  render()
  if(running&&!document.hidden)request()
 }
 function request(){
  if(!frame)frame=requestAnimationFrame(tick)
 }
 orbit.addEventListener('change',()=>{dirty=true;request()})
 addEventListener('resize',resize)
 document.addEventListener('visibilitychange',()=>{last=0;if(!document.hidden)request()})
 function pause(value){
  running=!value
  last=0
  const label=value?'播放动效':'暂停动效'
  $('pause').classList.toggle('stopped',value)
  $('pause').title=label
  $('pause').setAttribute('aria-label',label)
  request()
 }
 $('pause').onclick=()=>pause(running)
 $('reset').onclick=position
 canvas.ondblclick=position
 for(const button of document.querySelectorAll('[data-view]')){
  button.onclick=()=>{
   view=button.dataset.view
   if(view==='meadow'){
    if(ground.mesh.material.uniforms.study.value)$('shape').click()
    if(!grass.visible)$('grass').click()
   }
   for(const choice of document.querySelectorAll('[data-view]'))choice.setAttribute('aria-pressed',String(choice===button))
   position()
  }
 }
 for(const [key,group] of Object.entries({water,grass})){
  $(key).onclick=()=>{
   setLayer(key,group,!group.visible)
   last=0;request()
  }
 }
 let layers
 $('shape').onclick=()=>{
  const preview=ground.mesh.material.uniforms.study
  if(!preview.value)layers={water:water.visible,grass:grass.visible}
  preview.value=!preview.value
  $('shape').setAttribute('aria-pressed',String(preview.value))
  for(const [key,group] of Object.entries({water,grass})){
   $(key).disabled=preview.value
   setLayer(key,group,!preview.value&&layers[key])
  }
  last=0;request()
 }
 const lamps=$('lamps')
 let pass='cloud',angle='晨光'
 function menu(open){
  lamps.hidden=!open
  $('sun').setAttribute('aria-expanded',String(open))
 }
 $('sun').onclick=()=>menu(lamps.hidden)
 document.addEventListener('pointerdown',e=>{
  if(!lamps.contains(e.target)&&!$('sun').contains(e.target))menu(false)
 })
 const directions={left:[-1,.72,.05],right:[1,.72,.05],front:[0,.72,1],back:[0,.72,-1],top:[0,1,0]}
 function caption(){
  const label=pass==='cloud'?angle:lamps.querySelector('[data-pass="'+pass+'"]').textContent
  $('angle').textContent=label
  $('sun').setAttribute('aria-label','选择光向与光照，当前为'+angle+(pass==='cloud'?'，云隙光':'，'+label))
 }
 for(const button of lamps.querySelectorAll('[data-pass]')){
  button.onclick=()=>{
   pass=button.dataset.pass
   if(ground.mesh.material.uniforms.study.value)$('shape').click()
   sunlight.sunControl.value.set(pass==='sky'?0:1,pass==='clear'?0:1)
   rawTurf.value=pass==='turf'
   for(const item of lamps.querySelectorAll('[data-pass]'))item.setAttribute('aria-pressed',String(item===button))
   caption()
   menu(false);$('sun').focus({preventScroll:true})
   request()
  }
 }
 for(const button of lamps.querySelectorAll('[data-light]')){
  button.onclick=()=>{
   const axis=directions[button.dataset.light]
   setSunDirection(axis?new T.Vector3(...axis):null)
   for(const choice of lamps.querySelectorAll('[data-light]'))choice.setAttribute('aria-pressed',String(button===choice))
   angle=button.textContent
   caption()
   menu(false);$('sun').focus({preventScroll:true})
   request()
  }
 }
 function hide(value){
  menu(false)
  $('controls').hidden=value
  if(value)canvas.focus({preventScroll:true})
 }
 $('hide').onclick=()=>hide(true)
 let tap
 canvas.addEventListener('pointerdown',e=>{tap=e.isPrimary?e:null})
 canvas.addEventListener('pointerup',e=>{
  if(tap&&tap.pointerId===e.pointerId&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<6)hide(false)
  tap=null
 })
 document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||e.repeat)return
  if(e.code==='Escape')hide(false)
  if(e.code==='KeyH')hide(!$('controls').hidden)
  if(e.code==='Home')position()
  if(e.code==='Space'&&!e.target.closest('button')){pause(running);e.preventDefault()}
 })
 $('save').onclick=()=>{
  render()
  const label=document.querySelector('[data-view][aria-pressed=true]').textContent
  canvas.toBlob(blob=>{
   if(!blob)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(blob)
   a.download='青岚坡地-'+label+'-'+$('angle').textContent+'.png'
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
 }
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause(true);message('图形上下文已断开，请重新打开样例。')})
 resize()
 if(location.hash==='#meadow')document.querySelector('[data-view=meadow]').click()
 else position()
 pause(!running)
 // Fold the initial resize, camera and playback changes into one draw.
 cancelAnimationFrame(frame)
 tick(performance.now())
 load.hidden=true
}
requestAnimationFrame(()=>requestAnimationFrame(()=>{
 try{study()}catch(err){console.error(err);message('载入地形失败，请确认文件完整并使用支持 WebGL 2 的浏览器打开。')}
}))
