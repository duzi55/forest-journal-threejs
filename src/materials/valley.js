import {Vector4} from 'three'
import {meadowGreen,paintStop} from './creek-palette.js'

// Local defaults for the meadow. The planting stays fixed when the
// scene changes its screen-space policy. The two pairs control detail
// contrast (including projected shadows) and merging into the ground.
export function meadowView({detail=[15,36],merge=[22,40]}={}){
 const [a,b]=detail,[c,d]=merge
 if(!(0<a&&a<b&&c>=a&&c<d&&b<=d&&Number.isFinite(d)))throw Error('草地过渡区间无效')
 return {angleScale:{value:1},meadowRange:{value:new Vector4(a,b,c,d)}}
}

// Both the sward and the soil are painted with the same pigments. The light
// filter follows the beam through the full moving cloud volume. Neither
// time of day nor the shape of a shadow enters the albedo.
export const valleyLight=`
 // A distant meadow reads as a single wash. Fade the tuft shadows
 // along with their painted detail, keeping large-object shadows intact.
 uniform vec4 meadowRange;
 float tuftFade(float d){return smoothstep(meadowRange.x,meadowRange.y,d);}
 vec3 valleyAir(vec3 c,vec3 p){
  vec3 mist=mix(vec3(.102,.164,.23),mix(vec3(.63,.733,.811),vec3(.937,.713,.526),sky.y),sky.x);
  float depth=distance(p,cameraPosition);
  #ifdef SUN_FILTER
   // A shallow layer of humid air scatters sky and direct light.
   // Approximate the path length inside it at two points along the ray.
   // One sample of the existing cloud column lights the denser end.
   vec2 h=max(vec2(0.),mix(vec2(cameraPosition.y),vec2(p.y),vec2(.25,.75))-1.);
   vec2 density=1./(1.+.088*h*h);
   float path=depth*.5*(density.x+density.y);
   float scatter=(1.-exp(-.0068*path))*sky.x*(1.-.69*smoothstep(82.,154.,depth));
   float toward=mix(.5,.91,density.y/(density.x+density.y));
   float transmittance=sunThrough(mix(cameraPosition,p,toward));
   float sunlight=smoothstep(-.05,.58,beam.y)*transmittance;
   vec3 radiance=mist*(sunAmbient+sunKey*sunlight*1.12);
   c=mix(c,radiance,scatter);
  #endif
  float dust=.205*smoothstep(15.,62.,depth);
  vec3 veil=mix(mist,vec3(.851,.843,.632),sky.x*(1.-smoothstep(37.,64.,depth))*.49);
  return mix(c,veil,dust+.58*smoothstep(52.,208.,depth));
 }
 float opening(vec3 p){
  #ifdef SUN_FILTER
   return sunThrough(p);
  #else
   return 1.;
  #endif
 }
 vec3 meadowInk(float l){
  // The same unlit Creekside Camp greens at every distance. There is
  // no sun-facing stop and no valley-specific golden pigment here.
  vec3 c=mix(${paintStop(meadowGreen,.124)},${paintStop(meadowGreen,.392)},smoothstep(-.23,.312,l));
  c=mix(c,${paintStop(meadowGreen,.636)},smoothstep(.125,.629,l));
  return mix(c,${paintStop(meadowGreen,.736)},smoothstep(.619,.968,l));
 }
 vec3 meadowLight(vec3 pigment,float face,float open,float shade){
  float skyView=1.-shade;
  float bright=clamp(.106+1.144*face,0.,1.07);
  float direct=open*skyView*bright;
  #ifdef SUN_FILTER
   // A cool diffuse sky survives occlusion. Only direct light carries
   // the warmth of the sun. Both terms use the scene's shared colours.
   vec3 ambient=pigment*sunAmbient*mix(vec3(.63,.741,.835),vec3(1.),1.-shade*(.64+.36*open));
   vec3 energy=.898*mix(vec3(.585,.731,.92),sunKey,sky.x);
   vec3 lit=ambient+vec3(.011,.018,.028)+direct*(pigment*energy+vec3(.047,.04,.029));
   // Roll off only high exposures. When the sun is overhead,
   // preserve the brush detail at the tips instead of clipping to white.
   vec3 surplus=max(vec3(0.),lit-.891);
   lit-=surplus*surplus/(surplus+.128);
   return wash(lit,clamp(direct,0.,1.),0.);
  #else
   vec3 stage=pigment*(vec3(.411,.461,.546)+direct*vec3(.731,.691,.559));
   return wash(stage,clamp(direct,0.,1.),0.);
  #endif
 }
`
