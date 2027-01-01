import * as T from 'three'
import {wind} from '../../environment/wind.js'
import {precipitationGeometry,rainChart} from '../../environment/precipitation.js'
import {light} from '../../lighting/light.js'

// Rasterise the solid roof into the same height chart as the track. Keep
// both pitches of the cross gable and the whole overhang above the door.
function landingMap(surface,roof){
 const west=-40,north=-82,step=.16,width=500,height=680
 const chart=rainChart({west,north,step,width,height,surface,crowns(){}})
 const pixels=chart.map.image.data
 const {position,paint}=roof.geometry.attributes,indices=roof.geometry.index.array
 roof.updateWorldMatrix(true,false)
 const a=new T.Vector3(),b=a.clone(),c=a.clone()
 function read(p,i){
  p.fromBufferAttribute(position,i).applyMatrix4(roof.matrixWorld)
  p.x=(p.x-west)/step-.5
  p.z=(p.z-north)/step-.5
 }
 for(let i=0;i<indices.length;i+=3){
  if(paint.getW(indices[i])!==0)continue
  read(a,indices[i]);read(b,indices[i+1]);read(c,indices[i+2])
  const det=(b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z)
  if(Math.abs(det)<1e-6)continue
  // The snow shader looks up a whole cell by its centre. Include
  // partially covered cells along the verge, even at an oblique yaw.
  const radius=(p,q)=>(Math.abs(q.x-p.x)+Math.abs(q.z-p.z))*.5/Math.abs(det)
  const du=radius(a,c),dv=radius(a,b),dw=radius(b,c)
  const minX=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)-.5))
  const maxX=Math.min(width-1,Math.floor(Math.max(a.x,b.x,c.x)+.5))
  const minZ=Math.max(0,Math.ceil(Math.min(a.z,b.z,c.z)-.5))
  const maxZ=Math.min(height-1,Math.floor(Math.max(a.z,b.z,c.z)+.5))
  for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
   const u=((x-a.x)*(c.z-a.z)-(z-a.z)*(c.x-a.x))/det
   const v=((z-a.z)*(b.x-a.x)-(x-a.x)*(b.z-a.z))/det
   const w=1-u-v
   if(u < -du||v < -dv||w < -dw)continue
   const A=Math.max(0,w),B=Math.max(0,u),C=Math.max(0,v)
   const k=(x+z*width)*4
   pixels[k]=Math.max(pixels[k],(A*a.y+B*b.y+C*c.y)/(A+B+C))
  }
 }
 return chart
}

export function winterWeather(scene,ground){
 const chart=landingMap(ground.heightAt,scene.getObjectByName('snow-farm'))
 const squall=ground.mesh.material.uniforms.squall
 const air={value:new T.Vector3()}
 const g=precipitationGeometry(22300,2803)
 const material=new T.ShaderMaterial({
  uniforms:{airflow:air,sky:light.sky,beam:light.beam,bed:{value:chart.map},bounds:{value:chart.domain}},
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   attribute vec4 seed;
   uniform sampler2D bed;
   uniform vec4 bounds;
   uniform vec3 airflow,beam;
   varying vec2 nib;
   varying float alpha,rim;
   void main(){
    float t=airflow.x;
    // Move through a periodic volume in metres. The eye only selects
    // the closest copy. Each flake keeps its own fall speed and wobble.
    float phase=seed.x*31.+t*(.81+seed.z);
    float drift=airflow.y*(.82+.37*seed.z);
    vec2 q=seed.xy*36.+vec2(.91,.41)*drift+.17*vec2(sin(phase),cos(phase*.73));
    vec2 xz=cameraPosition.xz+mod(q-cameraPosition.xz+18.,36.)-18.;
    float y=seed.z*18.-t*(.47+.81*seed.w)+.053*sin(phase*1.71);
    y=cameraPosition.y+mod(y-cameraPosition.y+9.,18.)-9.;
    float floorY=texture2D(bed,(xz-bounds.xy)*bounds.zw).r;
    vec3 world=vec3(xz.x,y,xz.y);
    vec4 view=viewMatrix*vec4(world,1.);
    float d=length(view.xyz);
    alpha=(1.-smoothstep(11.,17.85,d))*(1.-smoothstep(6.,8.9,abs(y-cameraPosition.y)));
    alpha*=smoothstep(.4,1.51,-view.z)*smoothstep(floorY,floorY+.09,y);
    if(alpha<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
    rim=pow(max(0.,dot(normalize(world-cameraPosition),beam)),6.);
    float twist=phase*.64+seed.y*28.;
    vec2 dir=vec2(cos(twist),sin(twist));
    nib=vec2(position.x,position.y*2.-1.);
    float size=.004+.014*seed.w*seed.w;
    float radius=max(size,.0018*d);
    alpha*=min(1.,size/radius)*(.46+.49*seed.w);
    vec2 tip=dir*nib.x+vec2(-dir.y,dir.x)*nib.y*.78;
    vec3 flow=vec3(.91*airflow.z,-.64-seed.w*.71,.41*airflow.z);
    view.xy+=tip*radius+(mat3(viewMatrix)*flow).xy*nib.y*.003;
    gl_Position=projectionMatrix*view;
   }`,
  fragmentShader:`
   uniform vec3 sky;
   varying vec2 nib;
   varying float alpha,rim;
   void main(){
    float edge=abs(nib.x+nib.y*.23)+.52*abs(nib.y)+.16*sin(8.*nib.y);
    float coverage=(1.-smoothstep(.56,1.1,edge))*(1.-smoothstep(.52,1.,abs(nib.y)));
    vec3 ink=mix(vec3(.86,.92,1.),vec3(1.,.91,.74),rim);
    gl_FragColor=vec4(ink*(.48+.52*sky.x),coverage*alpha);
   }`
 })
 material.addEventListener('dispose',()=>chart.map.dispose())
 const mesh=new T.Mesh(g,material)
 mesh.name='雪野 · 飘雪'
 mesh.frustumCulled=mesh.visible=false
 mesh.renderOrder=6
 scene.add(mesh)

 // The dusk palette stays intact under the cloud. Only the light
 // reaching the surfaces and the air between them and the eye changes.
 const haze=[]
 scene.traverse(({material:m})=>{
  if(m?.uniforms?.air)haze.push([m.uniforms.air,m.uniforms.air.value])
  if(m?.defines?.SNOW_LIGHT&&m.uniforms.paintAtlas)m.uniforms.squall=squall
 })
 let last=0,travel=0,choice=0,from=0,start=0
 const density=t=>T.MathUtils.lerp(from,choice,T.MathUtils.smoothstep(t-start,0,2.4))
 function set(t,k,instant=false){
  from=instant?k:density(t);choice=k;start=t
 }
 return {kind:'snow',squall,set,get choice(){return choice},
  save:()=>({time:choice,playing:false}),seek:(t,k)=>set(t,k,true),
  update(t){
   const rate=density(t),storm=T.MathUtils.smoothstep(rate,1,2)
   squall.value=.21*Math.min(1,rate)+.79*storm
   const gust=1+.23*Math.sin(t*1.14)+.19*Math.sin(t*.48+1.)
   const speed=wind.value*gust*(1.37+4.29*storm)
   travel+=(t-last)*speed;last=t
   air.value.set(t,travel,speed)
   mesh.visible=rate>0
   g.instanceCount=Math.floor(5750*Math.min(1,rate)+16550*storm)
   for(const [a,base] of haze)a.value=base+.013*squall.value
  }}
}
