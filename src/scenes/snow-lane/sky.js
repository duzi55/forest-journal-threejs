import * as T from 'three'
import {light} from '../../lighting/light.js'
import {dabGLSL} from '../../materials/grain.js'
import {wind} from '../../environment/wind.js'
import {skyCamera} from '../../camera/sky.js'
import {assemble} from '../../core/assemble.js'
import {cloudBank} from '../../environment/cloud-bank.js'

const buildBank={cloudBank:(a,p,c)=>cloudBank(p,a.form,c.parent)}

// As in the wheat fields the sky has its own kilometre-scale depth range.
// The sun is on the same world ray as the key light, even during a drag.
export function winterSky(brush,squall){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),banks=[]
 const dome=new T.Mesh(new T.SphereGeometry(59000,56,34),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:{beam:light.beam,sky:light.sky,ink:brush,squall},
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position-cameraPosition;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   ${dabGLSL}
   varying vec3 ray;
   uniform sampler2D ink;
   uniform float squall;
   uniform vec3 beam,sky;
   void main(){
    vec3 d=normalize(ray),k=d*d;
    vec3 p=d*vec3(.54,1.31,.54);
    float tooth=dot(k,vec3(texture2D(ink,p.yz).g,texture2D(ink,p.xz).g,texture2D(ink,p.xy).g))-.403;
    float stroke=dab(d.xy*vec2(7.,14.)+d.z)-.45;
    float y=d.y+.014*stroke+.021*tooth;
    vec3 azur=mix(vec3(.776,.771,.738),vec3(.489,.548,.556),smoothstep(-.113,.502,y));
    azur=mix(azur,vec3(.164,.332,.51),smoothstep(.38,.92,y));
    float r=length(d-beam);
    float halo=.701*exp(-7.7*r)+.39*exp(-30.*r);
    vec3 day=mix(azur,vec3(1.,.766,.54),halo+.27*exp(-8.*abs(y-.106))*sky.y);
    day=mix(day,vec3(.309,.348,.387),.969*(1.-smoothstep(.046,.128,y)));
    day+=.114*tooth+.042*stroke;
    day+=vec3(.32,.246,.146)*exp(-41.*r)+vec3(.52,.64,.58)*(1.-smoothstep(.003,.008,r+.008*tooth));
    day=mix(day,mix(vec3(.72,.76,.79),vec3(.431,.504,.58),smoothstep(0.,.54,y)),squall*.89);
    vec3 night=mix(vec3(.184,.259,.38),vec3(.051,.099,.178),smoothstep(-.17,.59,y));
    gl_FragColor=vec4(mix(night,day,sky.x),1.);
   }`
 }))
 dome.renderOrder=-3
 scene.add(dome)
 function bank(form,seed,x,z,y,width,height,yaw,depth){
  const model=assemble('sky.'+form,{seed,cloudSpan:width,cloudStyle:y>2?2:1,cloudCover:y>2?.967:1,cloudShade:.994,opticalDepth:depth},buildBank)
  const {root,content,bounds}=model
  root.scale.y*=1000*height/bounds.max.y
  root.rotation.y=yaw
  if(y>2)root.rotation.z=x<0?-.12:.26
  root.position.set(x*1000,y*1000,z*1000)
  const paint=content.children[0].material
  paint.uniforms.squall=squall
  scene.add(root)
  banks.push({model,home:root.position.clone(),speed:form==='fractus'?5:2.6})
 }
 bank('stratus',578,.36,-17.1,.63,13,2.16,.15,1.63)
 bank('swept',1307,1.292,-13.82,-.416,8.73,3.201,.16,1.55)
 bank('cumulus',2368,-1.296,-12.66,1.014,3.104,1.723,.66,.258)
 bank('fractus',6132,-3.38,-12.64,.037,5.9,1.427,.4,1.72)
 bank('cumulus',7831,-3.18,-9.67,3.1,4.68,1.38,.51,.32)
 bank('fractus',3185,3.43,-9.16,3.07,4.82,1.63,-.76,.43)
 for(let i=1;i<=6;i++){
  const a=i*2*Math.PI/7
  bank(i%3?'stratus':'fractus',6734+i,15*Math.sin(a),-15*Math.cos(a),.27,14,2.63,a,.98)
 }
 let last=0,weather=0
 return {scene,camera,opaque:true,update(seconds,eye){
  skyCamera(eye,camera)
  weather+=(seconds-last)*wind.value*(1+1.8*squall.value)
  last=seconds
  for(const {model,home,speed} of banks){
   const drift=780*Math.sin(weather*speed/780)
   model.root.position.copy(home)
   model.root.position.x+=drift
   model.root.position.z+=drift*.41
   model.update(seconds,null,{wind:wind.value*.165})
  }
 }}
}
