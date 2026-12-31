import * as T from 'three'
import {light} from '../../lighting/light.js'

// One pigment pass over the same geometry for walking, flying and captures.
// The grain stays on the paper. Position, occlusion and lighting are resolved
// by the world pass, including the thin edges of leaves and the lamp cage.
export function watercolour(){
 const size=new T.Vector2(),paper=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const field=new T.WebGLRenderTarget(1,1,{colorSpace:T.SRGBColorSpace,samples:4})
 const geometry=new T.PlaneGeometry(2,2)
 const material=new T.ShaderMaterial({
  depthWrite:false,depthTest:false,
  uniforms:{pigment:{value:field.texture},extent:{value:size}},
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
   varying vec2 v;
   uniform sampler2D pigment;
   uniform vec2 extent;
   vec2 hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.xx+q.yz)*q.zy)-.5;
   }
   vec2 stain(vec2 p){
    vec2 s=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(s),hash(s+vec2(1,0)),f.x),
               mix(hash(s+vec2(0,1)),hash(s+1.),f.x),f.y);
   }
   vec3 ink(vec2 p){return sRGBTransferOETF(texture2D(pigment,p)).rgb;}
   float value(vec3 p){return dot(p,vec3(.27,.63,.10));}
   void main(){
    float scale=clamp(extent.y/1350.,.61,1.65);
    vec2 pt=gl_FragCoord.xy/scale,pixel=scale/extent;
    vec2 grains=hash(floor(gl_FragCoord.xy)),tooth=stain(pt*.49),fiber=stain(pt*vec2(.154,.197));
    vec2 water=stain(pt*.047+fiber*.29);
    vec2 wobble=1.27*tooth+1.43*fiber+.86*water+.64*grains;
    vec2 q=v+pixel*wobble;
    vec3 c=ink(q);
    float red=smoothstep(.105,.512,c.r-c.g);
    vec2 r=pixel*(1.07+.78*red+grains.x);
    vec3 adjacent=.25*(ink(q+r)+ink(q-r)+ink(q+vec2(r.x,-r.y))+ink(q+vec2(-r.x,r.y)));
    vec3 pool=ink(v+pixel*(3.1*wobble+3.*tooth));
    float edge=value(adjacent)-value(c);
    c=mix(c,adjacent,.19+.13*red);
    c=mix(c,pool,.115+.082*red);
    c-=vec3(.13,.142,.148)*max(edge,0.);
    c+=(c-.48)*(.077+.067*red);
    float grain=.59*grains.y+.58*tooth.x+.58*fiber.y+.35*water.y;
    float white=smoothstep(.8,1.,value(c));
    c=min(c,vec3(.99,.987,.993));
    c+=grain*mix(.088,.017,white);
    gl_FragColor=vec4(c,1.);
   }`
 })
 paper.add(new T.Mesh(geometry,material))
 const clear=new T.Color(),sky=new T.Color(),white=new T.Color(0xffffff),night=new T.Color(0x17283e)
 return {
  render(renderer,scene,eye){
   renderer.getDrawingBufferSize(size)
   field.samples=size.x*size.y>2200000?0:Math.min(4,renderer.capabilities.maxSamples)
   field.setSize(size.x,size.y)
   const target=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
   renderer.getClearColor(clear)
   sky.copy(night).lerp(white,light.sky.value.x)
   try{
    renderer.setRenderTarget(field)
    renderer.setClearColor(sky,1)
    renderer.render(scene,eye)
   }finally{
    renderer.setRenderTarget(target)
    renderer.setClearColor(clear,alpha)
   }
   renderer.render(paper,cam)
  },
  dispose(){field.dispose();geometry.dispose();material.dispose()}
 }
}
