// A diagnostic view, separate from the game. Use the exact scene and
// sun control, with an extra sky camera looking up the selected light ray.
import * as T from 'three'
import {valleyProbes} from './valley-probes.js'
import * as valley from '../src/scenes/stump-valley/index.js'
import {scene,resetSeed} from '../src/materials/batches.js'
import {miniature} from '../src/core/lens.js'
import {wind,clock} from '../src/environment/wind.js'
import {light,setNorth,setHour,setSunDirection} from '../src/lighting/light.js'
import {treeShadows} from '../src/lighting/shadows.js'
import {sunHandle} from '../src/lighting/solar.js'

const $=key=>document.getElementById(key)
const all=selector=>document.querySelectorAll(selector)
const press=(e,active)=>e.setAttribute('aria-pressed',String(active))
const status=$('status')
function fail(error){
 status.hidden=false
 status.setAttribute('role','alert')
 status.textContent='无法显示云影。'+error.message
 console.error(error)
}
function start(){
 const canvas=$('valley'),inset=$('sky'),stage=$('stage')
 const gl=canvas.getContext('webgl2',{antialias:true,alpha:false})
 if(!gl)throw Error('请用支持 WebGL 2 的浏览器打开。')
 const renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true})
 const shadows=treeShadows(renderer),optics=miniature(renderer)
 const cam=new T.PerspectiveCamera(44,16/9,.04,valley.view.far)
 const observer=new T.PerspectiveCamera(36,inset.width/inset.height,4,72000)
 const copy=inset.getContext('2d',{alpha:false})
 const probes=valleyProbes.map(p=>new T.Vector3(...p))
 const pin=$('pin'),time=$('time'),play=$('play'),lowToggle=$('low')
 resetSeed()
 setNorth(valley.view.north)
 setHour(9)
 light.enabledForest.value=1
 renderer.setClearColor(0xc6d5df,1)
 clock.value=0
 wind.value=.3
 const model=valley.build(),{sky,sunlight}=model
 const {sunU,sunV,target}=sunlight
 const low=sky.banks.find(({cloud})=>cloud.root.name==='溪谷低云')
 shadows.attach(scene,valley.view.shadowSpan,valley.view.shadowFrame)
 valley.startCamera(cam)
 const solar=sunHandle(stage,request)
 const pos=new T.Vector4(),pixel=new Uint8Array(4)
 const duration=+time.max
 let index=0,playing=false,frame=0,last=0,seconds=0,away=false,layer='all'
 function render(){
  const w=canvas.width,h=canvas.height
  const p=probes[index],screen=p.clone().project(cam)
  pin.hidden=!$('mark').checked
  pin.style.left=50*(1+screen.x)+'%'
  pin.style.top=50*(1-screen.y)+'%'
  const name=all('[data-probe]')[index].textContent
  pin.dataset.name=name
  $('aim').textContent=name+'望向太阳'
  $('direction').textContent='太阳高度 '+Math.round(T.MathUtils.radToDeg(Math.asin(light.beam.value.y)))+'°'
  // Isolate moving weather from the ground animation. Use the same
  // high and low weather times for the inset, culling and transmission.
  const highTime=layer==='low'?0:seconds
  const lowTime=layer==='high'?0:seconds
  low.cloud.root.visible=!away
  model.animate(0,cam)
  shadows.update()
  observer.position.copy(p)
  observer.lookAt(p.clone().add(light.beam.value))
  observer.updateMatrixWorld()
  sky.update(highTime,observer,lowTime)
  renderer.setViewport(0,0,inset.width,inset.height)
  renderer.render(sky.scene,sky.camera)
  copy.drawImage(canvas,0,h-inset.height,inset.width,inset.height,0,0,inset.width,inset.height)
  renderer.setViewport(0,0,w,h)
  sky.update(highTime,cam,lowTime)
  optics.render(scene,cam,0,sky)
  // Read a single texel for this study only. The game never stalls for
  // a CPU readback. The brush materials also filter nearby rays at edges.
  pos.set(p.x,p.y,p.z,1)
  const x=Math.floor(target.width*pos.dot(sunU.value))
  const y=Math.floor(target.height*pos.dot(sunV.value))
  renderer.setRenderTarget(target)
  gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  renderer.setRenderTarget(null)
  const value=Math.round(100*pixel[0]/255)+'%'
  $('reading').textContent=value
  $('bar').style.width=value
  $('seconds').textContent=Math.round(seconds)+' 秒'
  time.value=seconds
  status.hidden=true
 }
 function tick(now){
  frame=0
  if(playing){
   seconds=Math.min(duration,seconds+Math.min(.33,(now-last)/1000)*6)
   last=now
   if(seconds>=duration)run(false)
  }
  try{render()}catch(error){run(false);fail(error);return}
  if(playing)request()
 }
 function request(){
  if(!frame)frame=requestAnimationFrame(tick)
 }
 function run(on){
  playing=on
  press(play,on)
  play.querySelector('span').textContent=playing?'暂停':'云动'
  play.querySelector('path').setAttribute('d',on?'M3 2h4v12H3zM9 2h4v12H9z':'M4 1.5 14 8 4 14.5Z')
  if(playing){
   if(seconds>=duration)seconds=0
   last=performance.now()
   request()
  }
 }
 function changeLight(id){
  run(false)
  for(const button of ['dawn','ridge','manual'])press($(button),button===id)
  solar.field.hidden=id!=='manual'
  if(id==='dawn')solar.reset()
  if(id==='ridge'){
   solar.reset()
   setSunDirection(new T.Vector3(0,.19,-1))
  }
  solar.sync()
  request()
 }
 function seek(t){
  run(false)
  seconds=t
  request()
 }
 function place(i){
  index=i
  for(const button of all('[data-probe]'))press(button,+button.dataset.probe===i)
  request()
 }
 function layers(mode){
  layer=mode
  for(const b of all('[data-layer]'))press(b,b.dataset.layer===layer)
  if(away&&mode!=='high')hideLow(false)
  request()
 }
 function hideLow(on){
  away=on
  press(lowToggle,away)
  lowToggle.textContent=away?'恢复低云':'移开低云'
  request()
 }
 function fit(){
  const width=16*Math.round(T.MathUtils.clamp(stage.clientWidth*devicePixelRatio,640,1600)/16)
  renderer.setSize(width,width*9/16,false)
  light.canvasHeight.value=canvas.height
  request()
 }
 for(const id of ['dawn','ridge','manual'])$(id).onclick=()=>changeLight(id)
 $('mark').onchange=()=>{pin.hidden=!$('mark').checked}
 time.oninput=()=>seek(+time.value)
 for(const b of all('[data-layer]'))b.onclick=()=>layers(b.dataset.layer)
 for(const b of all('[data-t]'))b.onclick=()=>seek(+b.dataset.t)
 for(const b of all('[data-probe]'))b.onclick=()=>place(+b.dataset.probe)
 play.onclick=()=>run(!playing)
 lowToggle.onclick=()=>hideLow(!away)
 $('reset').onclick=()=>{
  $('mark').checked=true
  changeLight('dawn')
  place(0)
  layers('all')
  hideLow(false)
  seek(0)
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)run(false)})
 window.addEventListener('resize',fit)
 fit()
}
try{start()}catch(error){fail(error)}
