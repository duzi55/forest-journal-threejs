import {viewCursor} from '../src/ui/view-cursor.js'
export {sunHandle} from '../src/lighting/solar.js'
import {localLights,setLightPower} from '../src/lighting/local-lights.js'
import * as T from 'three'
import {createThumbnail,createAutoThumbnail} from './create.js'
import {byId} from './catalog.js'
import {captureLight,light,setHour,setSunDirection} from '../src/lighting/light.js'
import {treeShadows,paperShadow} from '../src/lighting/shadows.js'
import {clock} from '../src/environment/wind.js'
const TAU=2*Math.PI
// Painterly ground contact, generated in the same coordinates as the specimen.
function foot(size,isTree){
 const c=document.createElement('canvas');c.width=600;c.height=400
 const g=c.getContext('2d')
 let seed=565
 const r=()=>((seed=1664525*seed+1013904223>>>0)/4294967296)
 const mark=(x,y,w,h,a,color)=>{
  g.fillStyle=color;g.beginPath();g.ellipse(x,y,w,h,a,0,TAU);g.fill()
 }
 if(isTree){
  for(let i=0;i<1250;i++){
   const a=r()*TAU,d=Math.pow(r(),.68)*(.833+.06*Math.cos(a*5)+.09*Math.cos(a*3))*(r()*.44+.65)
   const x=283+d*243*Math.cos(a),y=195+d*202*Math.sin(a)
   g.globalAlpha=.89-.58*d
   const col=['#57764a','#99a23e','#c4b764','#415a35','#b4b454','#789048','#e6ba58','#8f9b44','#9ba155'][Math.floor(r()*9)]
   mark(x,y,3+r()*27,2+r()*18,2*r()-1,col)
  }
  for(let i=0;i<75;i++){
   const x=r()*430+73,y=r()*180+100
   if(Math.abs(x-300)+Math.abs(y-200)>224)continue
   mark(x,y,4+r()*9,3+r()*4,r()-.5,r()<.5?'#d46f2f':'#eeb84c')
  }
 }
 g.globalAlpha=isTree?.64:1
 const shadow=g.createRadialGradient(0,0,0,0,0,1)
 shadow.addColorStop(0,isTree?'#1f382bbd':'#362c2261');shadow.addColorStop(1,'#39382000')
 g.translate(327,198);g.scale(254,144);g.fillStyle=shadow;g.fillRect(-1,-1,2,2)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace
 const mesh=new T.Mesh(new T.PlaneGeometry(size,size*(isTree?1.16:.78)),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 mesh.rotation.x=-Math.PI/2
 return mesh
}
export function stage(canvas){
 viewCursor(canvas)
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true})
 const look=new T.Vector3()
 const camera=new T.OrthographicCamera(-1,1,1,-1,.01,150)
 const scene=new T.Scene()
 const lamps=localLights(),shadows=treeShadows(renderer)
 let shadow,model,pad,scale=1,base,focus,az,tilt,zoom,spin=false,time=0
 let auto,goal,pinned,growth,changed=false
 let width=1,height=1,margin=1,shadowSpan=1,distance=22
 function resize(w,h){
  if(w<=0||h<=0||width===w&&height===h)return
  width=w;height=h
  margin=canvas.clientHeight>0?1+Math.min(.26,65/canvas.clientHeight):1
  renderer.setSize(w,h,false)
  light.canvasHeight.value=canvas.height
 }
 function reset(){
  if(!base)return
  az=base.yaw;tilt=base.pitch;goal=1
  if(!auto)zoom=goal
 }
 function clear(){
  growth?.dispose()
  growth=null;changed=false
  lamps.attach(null)
  shadows.attach(null)
  if(shadow){scene.remove(shadow);shadow.geometry.dispose();shadow.material.dispose();shadow=null}
  if(pad){scene.remove(pad);pad.geometry.dispose();pad.material.map.dispose();pad.material.dispose();pad=null}
  if(auto)auto.dispose()
  else model?.dispose()
  model=auto=pinned=null
 }
 let version=0
 function prepare(m,live){
  // The partially covered bark edge should blend over the painted foot.
  if(m.level==='impostor'){
   m.content.material.transparent=true
   m.content.renderOrder=2
  }
  if(!live)return
  if('lightPower' in live)setLightPower(m.root,live.lightPower)
  if('wind' in live)wind(m,live.wind)
  if(m.recipe.id==='nature.coast')Object.assign(m.recipe.params,{swell:live.swell,speed:live.speed})
 }
 async function show(id,params={},keep=false,level='near',paths,{wake=()=>{},failed=console.warn,paper}={}){
  const v=++version
  const start=keep&&(auto?.dominant||model)?.level||'near'
  const controller=level==='auto'?await createAutoThumbnail(id,params,{start,paths,prepare,wake,failed}):null
  const next=controller?.dominant??await createThumbnail(id,level,params,paths)
  if(v!==version){(controller||next).dispose();return}
  clear();model=next;auto=controller
  if(!auto){
   if(paths)model.content.trail?.setPaths(paths)
   prepare(model)
  }
  const {root,bounds}=model,a=byId[id],tree=a.category==='tree'
  // Opaque paper in the leaf inspector keeps multisampled edges from
  // revealing the page through nearer strokes. Thumbnails retain alpha.
  renderer.setClearColor(paper??0,paper===undefined?0:1)
  scene.add(root)
  const dim=bounds.getSize(new T.Vector3())
  const views={
   'nature.riven-stump':[-.18,.132],'nature.windfall':[.67,.32],'nature.snag':[-.25,.165],
   'house.hilltown':[-.115,.286],'house.farm':[-.485,.241],'house.barn':[-.536,.242],
   'house.belfry':[-.497,.143],'house.chapel':[-.527,.203],'house.gate':[-.383,.176],
   'plant.wind-swath':[-.23,.302],'plant.golden-ears':[-.19,.235],'plant.golden-awns':[-.33,.31],trail:[.18,.88],terrain:[-.55,.62],grassland:[-.22,.57],wolf:[.74,.17],plant:[.19,.38],gltf:[.7,.43],wheelbarrow:[1.02,.46],bucket_water:[.55,.59],resource_lumber:[.92,.51],coast:[-.41,.73],water:[-.68,.92],rock:[.4,.34],cloud:[0,.04],cloudBank:[0,-.055],tent:[.02,.26],fire:[0,.24]}
  const [yaw,pitch]=views[id]||views[a.file]||views[a.kind]||({'shrine.fox':[.53,.14],'shrine.stairs':[.37,.54],'shrine.paving':[.21,.95],'shrine.lantern':[.44,.26],'shrine.gate':[-.24,.23]})[id]||[0,.156]
  const bank=a.kind==='cloudBank'
  // Retain a sense of scale when the user changes the span, while keeping
  // the normal fit-to-view action available on reset.
  if(keep&&bank&&base?.span)zoom=T.MathUtils.clamp(zoom*model.recipe.params.cloudSpan/base.span,level==='auto'?.05:.3,3.8)
  const cycle=keep&&base?.weather?.cycle
  base={yaw,pitch,minPitch:['trail','terrain'].includes(a.kind)?.15:-.24,span:model.recipe.params.cloudSpan}
  // Store the wind-adjusted clock in the view. A recording can then seek
  // backwards, or replay the same frozen pose after the wind has stopped.
  base.rate=bank?model.recipe.params.wind/.3:1
  if(bank)base.weather={cycle,wind:.3}
  if(!keep||!Number.isFinite(az)){reset();zoom=1}
  goal=zoom
  base.span3D=Math.max(...dim)
  const h=dim.y*Math.cos(pitch)+dim.z*Math.abs(Math.sin(pitch))
  scale=tree?Math.max(dim.y*1.13,dim.x*.94):Math.max(h,dim.x*.89,dim.z*.66)*1.19
  if(a.kind==='wolf')scale=2.24
  if(a.kind==='gltf')scale=Math.max(scale,Math.hypot(dim.x,dim.z)*1.04)
  if(a.kind==='fire')scale=1.53
  if(a.kind==='water')scale=11.4
  if(a.kind==='plant')scale*=1.06
  focus=bounds.getCenter(new T.Vector3())
  if(a.foliage){
   // Frame a branch rather than the bare centre of the trunk. The offset
   // stays attached to the tree as it turns, changes size or changes LOD.
   const [x,y,z,near]={
    'windswept-pine':[.26,0,.05,3.9],
    longleaf:[-.16,.33,.12,5.7],
    redwood:[-.12,.15,.09,7.4],
    'mist-fir':[-.18,.076,.09,6.7],
    'sun-pine':[-.18,.127,.11,5.5],
    juniper:[-.17,.095,.23,5.6],
    spruce:[-.23,.023,.07,5.1],
    fir:[-.24,.031,.095,5.1],
    'blue-spruce':[-.21,.037,.088,5.1],
    pine:[-.22,.048,.098,4.8],
    larch:[-.16,.058,.068,5.3]
   }[a.foliage]||[-.216,.19,.156,4.6]
   base.branch=new T.Vector3(x,y,z).multiply(dim)
   base.near=near
  }
  // A wide village needs space to orbit, including the far corner at 1.45× scale.
  const house=a.category==='house'
  if(a.id==='house.hilltown')scale=1.03*Math.max(dim.x*.888,dim.z*.73,h)
  // Keep the near plane clear of the longest roots when orbiting.
  distance=bank?scale*2:(house||a.kind==='riven')?Math.max(22,dim.length()*.67):22
  camera.far=bank?distance*2:Math.max(150,distance*2.1)
  let casts=false
  root.traverse(o=>{if(o.userData.treePart||o.userData.solidOccluder)casts=true})
  lamps.attach(root)
  light.enabledForest.value=1
  if(!keep)setHour(9)
  if(casts&&!bank&&a.kind!=='coast'){
   base.casts=true
   if(tree)focus.y*=.97
   shadowSpan=Math.max(dim.y*(house?1.94:1.55),dim.x*1.7,dim.z*1.7)
   if(!auto)shadows.attach(root,shadowSpan)
   if(!['trail','terrain'].includes(a.kind)){
    shadow=paperShadow(tree?dim.y*.68:Math.max(dim.x,dim.y,dim.z)*.85)
    scene.add(shadow)
   }
  }
  if(a.kind==='fire')focus.set(0,.47,0)
  if(!['house.hilltown','house.farm'].includes(a.id)&&!['water','cloud','cloudBank','grassland','hedgerow','coast','trail','terrain'].includes(a.kind)){
   pad=foot(tree?Math.min(dim.y*.77,dim.x*1.18):Math.max(dim.x,dim.z)*1.45,tree)
   if(tree)pad.position.y=.018
   if(a.kind==='windswept')pad.position.x=-dim.x*.269
   scene.add(pad)
  }
  if(!keep)time=0
  draw(0)
 }
 // The adult frame, camera and root stay fixed throughout a growth study.
 // Deform only the full mesh. Reduced levels and scene instances stay pristine.
 function setGrowth(age,create,season='auto'){
  if(!model||auto||model.level!=='near'||(!growth&&age===1&&season==='auto'))return
  growth??=create(model,byId[model.recipe.id])
  growth.set(age,season)
  changed=true
  if(pad)pad.scale.setScalar(.22+.78*age)
 }
 function draw(dt){
  if(!model)return
  time+=dt*base.rate;clock.value=time
  if(spin)az+=dt*.47
  const aspect=width/height
  const fit=Math.max(shadow?margin:1,1.12/aspect)
  if(auto&&!pinned){
   const change=Math.log(goal/zoom)
   zoom=Math.abs(change)<.001?goal:zoom*Math.exp(T.MathUtils.clamp(change*(1-Math.exp(-dt*18)),-.12,.12))
   // Bound the fitted reference span so both a phone and a large monitor
   // can inspect the complete range without changing their viewport.
   auto.step(zoom*T.MathUtils.clamp(height*base.span3D/(fit*scale),340,680),dt)
  }
  camera.top=scale*.5/zoom*fit
  camera.bottom=-camera.top;camera.right=aspect*camera.top;camera.left=-camera.right
  look.copy(focus)
  if(base.branch)look.addScaledVector(base.branch,T.MathUtils.smoothstep(zoom,1,base.near))
  camera.position.set(Math.sin(az)*Math.cos(tilt),Math.sin(tilt),Math.cos(az)*Math.cos(tilt)).multiplyScalar(distance).add(look)
  camera.lookAt(look);camera.updateProjectionMatrix()
  if(!auto||pinned)return render(pinned||model)
  return auto.render(renderer,render)
 }
 function render(next){
  if(model!==next){
   scene.remove(model.root)
   model=next;scene.add(model.root)
   lamps.attach(model.root)
  }
  const event=model.update?.(time,camera,base.weather)
  lamps.update()
  if(auto&&base.casts)auto.cast(model,renderer,shadowSpan)
  else shadows.update(changed)
  changed=false
  renderer.render(scene,camera)
  return event
 }
 function each(fn){
  if(auto)auto.each(fn)
  else if(model)fn(model)
 }
 // A single renderer serves the entire gallery. Invalidate unfinished imports
 // before removing the current asset, including when a dialog closes mid-load.
 function release(){
  version++;spin=false;base=undefined
  setSunDirection();setHour(9)
  clear()
  renderer.renderLists.dispose()
 }
 function power(value){
  if(auto)auto.params.lightPower=value
  each(m=>setLightPower(m.root,value))
 }
 function terrainPoint(x,y){
  const mesh=model?.content.trail?.mesh
  if(!mesh)return
  const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera({x:2*(x-rect.left)/rect.width-1,y:1-2*(y-rect.top)/rect.height},camera)
  const hit=ray.intersectObject(mesh,false)[0]
  if(!hit)return
  const p=mesh.worldToLocal(hit.point)
  return [+p.x.toFixed(3),+p.z.toFixed(3)]
 }
 function paintTrail(paths,preview=false,params){
  const trail=model?.content.trail
  if(!trail)return
  if(trail.setPaths(paths??trail.example,preview,params))shadows.attach(model.root,shadowSpan)
 }
 function tuneTrail(params){
  model.content.trail.setParams(params)
  shadows.attach(model.root,shadowSpan)
 }
 function setCloud(key,value){
  const field={cloudCover:'coverage',cloudShade:'shade',opticalDepth:'opticalDepth',cycle:'cycle'}[key]
  if(field&&base?.weather)base.weather[field]=value
 }
 function setTide({swell,speed}){
  if(model?.recipe.id!=='nature.coast')return
  if(auto)Object.assign(auto.params,{swell,speed})
  each(m=>Object.assign(m.recipe.params,{swell,speed}))
 }
 function wind(m,value){
  m.content.trail?.setParams({wind:value})
  m.root.traverse(o=>{
   const power=o.material?.uniforms?.windPower
   if(power)power.value=value
  })
 }
 function setWind(value){
  if(base?.weather)base.rate=value/.3
  if(auto)auto.params.wind=value
  each(m=>wind(m,value))
 }
 function clampZoom(value,min=.05){return T.MathUtils.clamp(value,min,base?.branch?9:3.8)}
 function detail(){
  if(!base?.branch)return
  az=base.yaw;tilt=.039
  goal=zoom=base.near
 }
 function capture(){
  const captureVersion=version,lighting=captureLight(),initial={az,tilt,zoom,spin,width,height,time,margin}
  const anchor=focus.clone()
  spin=false
  // Recordings store one reproducible level independent of output size.
  pinned=auto?.dominant
  return {
   rig:{canFly:false,span:scale,home:{free:false,x:0,y:0,z:0,yaw:az*180/Math.PI,tilt:tilt*180/Math.PI,zoom}},
   canvas,angle:az*180/Math.PI,lightEnabled:!!light.enabledForest.value,
   background:base?.weather?[[0,'#1c577e'],[.52,'#3174a0'],[1,'#8eb4c8']]:undefined,
   view:{az,tilt,zoom,time,level:(pinned||model).level,cycle:base?.weather?.cycle,lighting:lighting.state},
   render({angle,hour,seconds,shot},w,h){
    resize(w,h);margin=1.13
    focus.copy(anchor)
    if(shot){
     az=shot.yaw*Math.PI/180;tilt=shot.tilt*Math.PI/180;zoom=shot.zoom
     focus.x+=shot.x;focus.y+=shot.y;focus.z+=shot.z
    }else{
     az=angle===null?initial.az:angle*Math.PI/180
     tilt=initial.tilt;zoom=initial.zoom
    }
    lighting.apply(hour);time=initial.time+seconds*base.rate;draw(0)
   },
   restore(){
    if(version!==captureVersion)return
    pinned=null
    focus.copy(anchor);lighting.restore();resize(initial.width,initial.height)
    ;({az,tilt,zoom,time,margin,spin}=initial)
    draw(0)
   }
  }
 }
 function setView(v){
  if(v&&[v.az,v.tilt,v.zoom].every(Number.isFinite)){
   if(Number.isFinite(v.time))time=v.time
   if(base?.weather)base.weather.cycle=v.cycle===true
   az=v.az;tilt=T.MathUtils.clamp(v.tilt,base?.minPitch??-.24,1.49);goal=zoom=clampZoom(v.zoom)
  }
 }
 return {capture,setView,show,setGrowth,detail,power,setWind,setTide,setCloud,terrainPoint,paintTrail,tuneTrail,
  get examplePaths(){return model?.content.trail?.example},get yaw(){return az},
  get levels(){return auto?.weights},
  get moving(){return auto&&(goal!==zoom||auto.moving)},
  resize,draw,reset,release,
  rotate(x,y){az+=x;tilt=T.MathUtils.clamp(tilt+y,base?.minPitch??-.24,1.49)},
  zoom(f){
   if(auto)goal=clampZoom(goal*f)
   else zoom=clampZoom(zoom*f,Math.min(zoom,base?.span ? .3 : .55))
  },
  spin(v){spin=v},dispose(){release();shadows.dispose();renderer.dispose()}}
}
