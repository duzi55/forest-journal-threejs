import * as T from 'three'
import {treeShadows} from '../../src/lighting/shadows.js'
import {byId,hasImpostor,recipe} from '../catalog.js'
import {createThumbnail} from '../create.js'

// Apparent span in preview pixels, from the coarse end to the fine end
// of each overlap. The orthographic inspector changes scale, not distance.
const bands=[[182,304],[90,148],[42,72]]
const tiers=['near','middle','far','impostor']
function detail(pixels,last){
 let value=0
 for(let i=0;i<last;i++)value+=1-T.MathUtils.smoothstep(pixels,...bands[i])
 return value
}

// Only two neighbours can contribute to a frame. Warm the next one just
// outside its band and keep it on reversals until a different one is needed.
// A delayed import holds the last complete model, never a blank or a snap.
export async function automatic(id,options,{start='near',paths,prepare,wake=()=>{},failed=console.warn}){
 const last=hasImpostor(byId[id])?3:2
 const {params}=recipe(id,options)
 let disposed=false
 async function load(level){
  const m=await createThumbnail(id,level,params,paths)
  if(disposed)return m
  try{
   if(paths)m.content.trail?.setPaths(paths)
   prepare?.(m,params)
   return m
  }catch(error){m.dispose();throw error}
 }
 const first=await load(start)
 let position=tiers.indexOf(first.level),pending,blocked,moving=false
 const models=new Map([[position,first]])
 const shadows=new Map()
 let transition
 function cast(model,renderer,span){
  let pass=shadows.get(model)
  if(!pass){
   pass=treeShadows(renderer)
   pass.attach(model.root,span)
   shadows.set(model,pass)
  }else pass.bind()
  pass.update()
 }
 function release(m){
  shadows.get(m)?.dispose()
  shadows.delete(m)
  m.dispose()
 }
 function want(index){
  if(index===blocked||models.has(index)||pending)return
  for(const [i,m] of models)if(i!==position){release(m);models.delete(i)}
  pending=load(tiers[index]).then(next=>{
   if(disposed)next.dispose()
   else models.set(index,next)
  },error=>{
   if(disposed)return
   blocked=index
   failed(error)
  }).finally(()=>{pending=null;if(!disposed)wake()})
 }
 function step(pixels,dt=1/60){
  if(disposed)return
  const target=detail(pixels,last)
  const direction=Math.sign(target-position)
  // Retry only after the user leaves the failed level's preload range.
  if(blocked!==undefined&&(blocked>position?pixels>=bands[blocked-1][1]*1.10:pixels<=bands[blocked][0]*.92))blocked=undefined
  if(direction){
   const next=direction>0?Math.floor(position)+1:Math.ceil(position)-1
   want(next)
   moving=models.has(next)
   if(!moving)return
   // Even a large wheel step visits each intervening band, including when
   // the network finishes after the user has stopped moving the camera.
   const speed=T.MathUtils.clamp(dt*5,0,.125)
   position=direction>0?Math.min(target,next,position+speed):Math.max(target,next,position-speed)
   moving=position!==target
  }else{
   moving=false
   if(Number.isInteger(position)){
    if(position<last&&pixels<bands[position][1]*1.10)want(position+1)
    else if(position>0&&pixels>bands[position-1][0]*.92)want(position-1)
   }
  }
 }
 function render(renderer,draw){
  const mix=position%1
  const event=draw(models.get(Math.floor(position)))
  if(!mix)return event
  transition??=dissolve(renderer)
  transition.save()
  const other=draw(models.get(Math.ceil(position)))
  transition.blend(mix)
  return mix<.5?event:other
 }
 return {
  step,cast,render,params,
  get moving(){return moving},
  get pending(){return pending},
  get weights(){
   const mix=position%1
   const weights={[tiers[Math.floor(position)]]:1-mix}
   if(mix)weights[tiers[Math.ceil(position)]]=mix
   return weights
  },
  get dominant(){return models.get(Math.round(position))},
  each(fn){models.forEach(fn)},
  dispose(){
   if(disposed)return
   disposed=true
   transition?.dispose()
   models.forEach(release)
   models.clear()
  }
 }
}

// Both passes use the real material, camera, clock and light. Interpolate
// the resolved, premultiplied RGBA of the whole specimen (including shadow)
// once. Rendering two translucent sets of leaves would darken overlaps,
// fight for depth and show the paper through an otherwise opaque trunk.
function dissolve(renderer){
 let image
 const material=new T.ShaderMaterial({
  depthTest:false,depthWrite:false,transparent:true,blending:T.CustomBlending,
  blendSrc:T.ConstantAlphaFactor,blendDst:T.OneMinusConstantAlphaFactor,
  blendSrcAlpha:T.ConstantAlphaFactor,blendDstAlpha:T.OneMinusConstantAlphaFactor,
  uniforms:{previous:{value:null}},
  vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:'uniform sampler2D previous;varying vec2 p;void main(){gl_FragColor=texture2D(previous,p);}'
 })
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 quad.frustumCulled=false
 const camera=new T.Camera()
 function save(){
  const {width,height}=renderer.domElement
  if(!image||image.image.width!==width||image.image.height!==height){
   image?.dispose()
   image=new T.FramebufferTexture(width,height)
   material.uniforms.previous.value=image
  }
  renderer.copyFramebufferToTexture(image)
 }
 function blend(mix){
  const clear=renderer.autoClear
  material.blendAlpha=1-mix
  renderer.autoClear=false
  try{renderer.render(quad,camera)}
  finally{renderer.autoClear=clear}
 }
 return {save,blend,dispose(){image?.dispose();quad.geometry.dispose();material.dispose()}}
}
