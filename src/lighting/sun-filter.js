import * as T from 'three'
import {cloudDensityGLSL} from './cloud-density.js'

// An orthographic plane perpendicular to the live sun. All points on
// a ray (grass, its roots, a rock, the stream) read the same transmission.
export const sunFilterGLSL=`
 #ifdef SUN_FILTER
  uniform sampler2D sunFilterMap;
  uniform vec4 sunU,sunV;
  uniform vec3 sunKey,sunAmbient;
  uniform vec2 sunControl;
  float sunThrough(vec3 p){
   vec4 world=vec4(p,1.);
   vec2 uv=vec2(dot(world,sunU),dot(world,sunV));
   // At the low bank the 0.53 degree solar disc spans about two
   // texels. Average rays within that footprint, retaining the dark core.
   float core=textureLod(sunFilterMap,uv,.82).r;
   // Forward scattering at a cloud rim also admits light from a
   // wider cone. Use the same moving column, including its occultation.
   float halo=textureLod(sunFilterMap,uv,3.04).r;
   float through=mix(core,halo,.34);
   float edge=max(abs(uv.x-.5),abs(uv.y-.5));
   float weight=1.-smoothstep(.433,.5,edge);
   return sunControl.x*mix(1.,through,sunControl.y*weight);
  }
 #else
  float sunThrough(vec3 p){return 1.;}
 #endif
`

// Trace the real 3D cloud texture in its own local frame. Project the
// bounding box first, so a bank behind the sun costs no raster work.
// Multiplication composes transmittance through overlapping cloud banks.
function passFor({brush,bounds,cloud},quad){
 const source=brush.material.uniforms
 const toLocal=new T.Matrix4(),projected=new T.Box3()
 const last=new T.Matrix4(),previous=new Float32Array(11)
 let volume,version
 const uniforms={toLocal:{value:toLocal},lo:{value:bounds.min},hi:{value:bounds.max}}
 for(const key of ['volume','origin','invSize','thickness','zones','cover','shear'])uniforms[key]=source[key]
 const mat=new T.ShaderMaterial({
  uniforms,transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,
  blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,blendEquation:T.AddEquation,
  vertexShader:`
   uniform mat4 toLocal;
   varying vec3 start,ray;
   void main(){
    start=(toLocal*vec4(position.xy,0.,1.)).xyz;
    ray=toLocal[2].xyz;
    gl_Position=vec4(position.xy,0.,1.);
   }`,
  fragmentShader:`
   ${cloudDensityGLSL}
   uniform vec3 lo,hi;
   varying vec3 start,ray;
   void main(){
    vec3 dir=normalize(ray);
    vec3 divisor=mix(vec3(1.e-7),dir,greaterThan(abs(dir),vec3(1.e-7)));
    vec3 a=(lo-start)/divisor,b=(hi-start)/divisor;
    vec3 nearFace=min(a,b),farFace=max(a,b);
    float t0=max(0.,max(nearFace.x,max(nearFace.y,nearFace.z)));
    float t1=min(farFace.x,min(farFace.y,farFace.z));
    if(t1<=t0)discard;
    float lengthInBank=t1-t0;
    int n=int(clamp(ceil(lengthInBank*10.),6.,48.));
    float stepSize=lengthInBank/float(n);
    vec3 p=start+dir*(t0+.5*stepSize);
    float fog=0.;
    // Once the result rounds to zero in R8, no further step can change it.
    float opaque=log(510.)/(1.43*extinction(stepSize));
    for(int i=0;i<n;i++){
     fog+=moisture(p);
     if(fog>opaque)break;
     p+=dir*stepSize;
    }
    float depth=extinction(fog*stepSize);
    gl_FragColor=vec4(vec3(exp(-1.43*depth)),1.);
   }`
 })
 const mesh=new T.Mesh(quad,mat)
 mesh.frustumCulled=false
 mesh.visible=false
 const localToSun=new T.Matrix4()
 function refresh(basis,inverse){
  // Unseen clouds can still shadow the player. Only the weather, the
  // actual bank transform and the incoming light determine this cull.
  const was=mesh.visible
  const {root,content}=cloud
  mesh.visible=!!root.parent&&root.visible&&content.parent===root&&brush.parent===content&&
   brush.visible&&source.cover.value>0&&source.thickness.value>0
  if(!mesh.visible)return was
  brush.updateWorldMatrix(true,false)
  const world=brush.matrixWorld
  localToSun.multiplyMatrices(inverse,world)
  projected.copy(bounds).applyMatrix4(localToSun)
  const a=projected.min,b=projected.max
  if(a.x>1||b.x< -1||a.y>1||b.y< -1||b.z<=0){mesh.visible=false;return was}
  let dirty=!was||!last.equals(world)
  if(dirty)last.copy(world)
  if(volume!==source.volume.value||version!==volume.version){
   volume=source.volume.value
   version=volume.version
   dirty=true
  }
  const weather=source.zones.value,shear=source.shear.value
  for(let i=0;i<11;i++){
   const value=Math.fround(i<7?weather[i]:i===7?shear.x:i===8?shear.y:i===9?source.cover.value:source.thickness.value)
   if(previous[i]!==value){previous[i]=value;dirty=true}
  }
  toLocal.copy(world).invert().multiply(basis)
  return dirty
 }
 return {mesh,refresh}
}

// Resolve the changing sky just once, instead of tracing every screen
// pixel or every instance. This R8 target contains no authored shadows.
export function sunFilter(root,owner,{banks,beam,center,span,size,key,ambient}){
 const target=new T.WebGLRenderTarget(size,size,{
  format:T.RedFormat,type:T.UnsignedByteType,depthBuffer:false,
  minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true
 })
 target.texture.name='实时云层透光率'
 const uniforms={
  sunFilterMap:{value:target.texture},sunU:{value:new T.Vector4()},sunV:{value:new T.Vector4()},
  sunControl:{value:new T.Vector2(1,1)},sunKey:{value:new T.Vector3(...key)},sunAmbient:{value:new T.Vector3(...ambient)}
 }
 // Streamed vegetation can join after the initial scene traversal.
 function bindMaterial(m){
  if(!m?.isShaderMaterial||m.uniforms.beam!==beam)return
  if(!m.defines.SUN_FILTER){
   m.defines.SUN_FILTER=1
   m.needsUpdate=true
  }
  Object.assign(m.uniforms,uniforms)
 }
 root.traverse(o=>bindMaterial(o.material))
 const stage=new T.Scene(),eye=new T.OrthographicCamera(-1,1,1,-1,.1,2)
 stage.background=new T.Color(0xffffff)
 const quad=new T.PlaneGeometry(2,2)
 const layers=banks.map(bank=>passFor(bank,quad))
 for(const {mesh} of layers)stage.add(mesh)
 const basis=new T.Matrix4(),inverse=new T.Matrix4(),previous=new T.Vector3()
 const xAxis=new T.Vector3(),zAxis=new T.Vector3(),pivot=new T.Vector3(...center)
 const normal=new T.Vector3(),up=new T.Vector3(0,1,0),q=new T.Quaternion()
 let updates=0
 function update(renderer){
  normal.copy(beam.value).normalize()
  let dirty=!previous.equals(normal)
  if(dirty){
   q.setFromUnitVectors(up,normal)
   xAxis.set(1,0,0).applyQuaternion(q)
   zAxis.set(0,0,1).applyQuaternion(q)
   for(const [axis,u] of [[xAxis,uniforms.sunU],[zAxis,uniforms.sunV]]){
    u.value.set(axis.x/span,axis.y/span,axis.z/span,.5-pivot.dot(axis)/span)
    axis.multiplyScalar(.5*span)
   }
   basis.makeBasis(xAxis,zAxis,normal).setPosition(pivot)
   inverse.copy(basis).invert()
  }
  for(const layer of layers)if(layer.refresh(basis,inverse))dirty=true
  if(!dirty)return
  const saved=renderer.getRenderTarget(),clear=renderer.autoClear
  try{
   renderer.autoClear=true
   renderer.setRenderTarget(target)
   renderer.render(stage,eye)
   previous.copy(normal)
   updates++
  }finally{
   renderer.setRenderTarget(saved)
   renderer.autoClear=clear
  }
 }
 owner.addEventListener('dispose',()=>{
  target.dispose()
  for(const {mesh} of layers)mesh.material.dispose()
  quad.dispose()
 })
 return {...uniforms,bindMaterial,update,target,get updates(){return updates}}
}
