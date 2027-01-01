import * as T from 'three'
import {cloudRandom} from './cloud-weather.js'

// One world-space chart, independent of camera frustum, LOD and solar angle.
// R = first solid or stream, G = upper crown, B = intercepted fraction.
// Store the real surface under a crown so delayed drops can reach the ground.
export function rainChart({west,north,step,width,height,surface,crowns}){
 const pixels=new Float32Array(width*height*4)
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const k=4*(i+j*width)
  pixels[k]=surface(west+(i+.5)*step,north+(j+.5)*step)
  pixels[k+1]=pixels[k]
 }
 crowns((x,y,z,r)=>{
  const u=(x-west)/step,v=(z-north)/step,b=r/step
  for(let j=Math.max(0,Math.floor(v-b));j<Math.min(height,v+b);j++)
   for(let i=Math.max(0,Math.floor(u-b));i<Math.min(width,u+b);i++){
    const w=1-((i+.5-u)**2+(j+.5-v)**2)/(b*b)
    const k=4*(i+j*width)
    if(w<=0||y<=pixels[k])continue
    pixels[k+1]=Math.max(pixels[k+1],y)
    pixels[k+2]+=(1-pixels[k+2])*.54*w
   }
 })
 const map=new T.DataTexture(pixels,width,height,T.RGBAFormat,T.FloatType)
 map.needsUpdate=true
 return {map,domain:new T.Vector4(west,north,1/(width*step),1/(height*step)),
  cover({x,y,z}){
   const i=Math.floor((x-west)/step),j=Math.floor((z-north)/step)
   if(i<0||i>=width||j<0||j>=height)return 0
   const k=4*(i+j*width)
   return y<pixels[k]?1:y<pixels[k+1]?pixels[k+2]:0
  }}
}

export const rainGLSL=`
 uniform vec3 shower;
 uniform vec4 rainDomain;
 uniform sampler2D rainMap;
 vec3 rainSite(vec2 p){
  return texture2D(rainMap,(p-rainDomain.xy)*rainDomain.zw).rgb;
 }
 float frontTime(vec2 p){
  return shower.x-clamp(dot(p,vec2(.135,.098)),-8.,8.);
 }
 float rainRate(float t){return smoothstep(25.,39.,t)-smoothstep(52.,65.,t);}
 float filmAt(vec3 p,float sun){
  if(shower.x<17.)return 0.;
  vec3 site=rainSite(p.xz);
  float roof=1.-smoothstep(p.y+.25,p.y+.75,site.x);
  float exposed=1.-site.z*smoothstep(p.y,p.y+.7,site.y);
  float t=frontTime(p.xz);
  float dry=smoothstep(64.,107.-21.*sun*exposed,t);
  return roof*(.38+.62*exposed)*smoothstep(26.,45.,t)*(1.-dry);
 }
 vec3 rainAir(vec3 c,vec3 p,float day){
  float d=length(p-cameraPosition);
  float veil=shower.z*(1.-exp(-.0088*d));
  return mix(c,mix(vec3(.086,.137,.21),vec3(.508,.632,.70),day),veil*.71);
 }
`

// Tapered, broken strokes in a repeating world volume. Wrap only outside
// the visible radius. The camera selects the volume, never the drop phase.
export function precipitationGeometry(count,seed){
 const g=new T.InstancedBufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,-1,1,0,1,1,0],3))
 g.setIndex([0,1,2,2,1,3])
 const seeds=new Float32Array(count*4)
 for(let i=0;i<seeds.length;i++)seeds[i]=cloudRandom(seed,i)
 g.setAttribute('seed',new T.InstancedBufferAttribute(seeds,4))
 g.instanceCount=count
 return g
}
export function rainBrush(uniforms){
 const g=precipitationGeometry(13600,8143)
 const m=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
  vertexShader:`
   ${rainGLSL}
   attribute vec4 seed;
   uniform float windPower;
   varying vec2 stroke;
   varying float alpha;
   void main(){
    float drip=step(.83,seed.w);
    float t=shower.x;
    float v=mix(10.+seed.z*4.,5.7,drip);
    vec2 slope=vec2(.91,.41)*(.52*windPower)*(1.-.86*drip);
    float y=seed.z*20.-v*t;
    float h=cameraPosition.y+mod(y-cameraPosition.y+10.,20.)-10.;
    vec2 xz=cameraPosition.xz+mod(seed.xy*38.-slope*h-cameraPosition.xz+19.,38.)-19.;
    vec3 site=rainSite(xz);
    float age=frontTime(xz);
    float rate=rainRate(age),under=step(h,site.y)*site.z;
    float strength=rate*(1.-.83*under);
    if(drip>.5){
     strength=under*(smoothstep(33.,49.,age)-smoothstep(60.,79.,age));
    }
    float d=length(xz-cameraPosition.xz);
    float fade=(1.-smoothstep(12.,18.8,d))*(1.-smoothstep(8.,9.9,abs(h-cameraPosition.y)));
    float span=mix(.14+.26*seed.w,.115,drip);
    float dh=span*position.y;
    vec3 p=vec3(xz.x,h,xz.y)+vec3(-slope.x,1.,-slope.y)*dh;
    vec4 q=viewMatrix*vec4(p,1.);
    float depth=-q.z;
    alpha=fade*smoothstep(.66,2.8,depth)*smoothstep(site.x,site.x+.13,h)
     *smoothstep(0.,.36,strength-.65*seed.x*seed.y)*(.22+.46*seed.w);
    if(alpha<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
    q.x+=position.x*max(.012,.00208*depth)*(.69+.61*seed.z);
    stroke=position.xy;
    gl_Position=projectionMatrix*q;
   }`,
  fragmentShader:`
   uniform vec3 sky;
   varying vec2 stroke;
   varying float alpha;
   void main(){
    float nib=1.-smoothstep(.18,1.,abs(stroke.x+.11*sin(stroke.y*14.))+.52*stroke.y);
    float load=smoothstep(0.,.11,stroke.y)*(1.-smoothstep(.41,1.,stroke.y));
    vec3 chalk=mix(vec3(.28,.46,.64),vec3(.83,.93,.96),sky.x);
    gl_FragColor=vec4(chalk,alpha*nib*load);
   }`
 })
 const mesh=new T.Mesh(g,m)
 mesh.name='溪谷阵雨 · 飞白'
 mesh.renderOrder=6
 mesh.visible=mesh.frustumCulled=false
 return mesh
}
