shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled;
#include "paint.gdshaderinc"
varying float shore;
void vertex(){
 world=VERTEX;
 shore=CUSTOM0.w;
}
// Port of the creek's moving pigment bands in src/environment/water.js.


  // One tile from the same ragged stipple atlas as the pine and birch.
  float dab(vec2 p,float fill){
   vec2 id=floor(p);
   float s=rnd(id+8.3);
   vec2 local=fract(p)-.5;
   local.y+=local.x*(s-.5)*.30;
   local=local*vec2(.84+s*.32,1.13+.85*rnd(id+2.1))+.5;
   vec2 tile=floor(4.*vec2(rnd(id),rnd(id+9.7)));
   // The random tile index is discontinuous, so take derivatives before wrapping.
   float lod=clamp(log2(98.*max(length(dFdx(p)),length(dFdy(p)))),0.,4.);
   float ink=textureLod(brush,(tile+clamp(local,0.,1.))*.25,lod).a;
   return smoothstep(.31,.6,ink)*step(s,fill);
  }
  float n(vec2 u){
   vec2 f=fract(u);f=f*f*(3.-2.*f);vec2 i=floor(u);
   return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+vec2(1,1)),f.x),f.y);
  }
  // Keep the painted colour bands. A travelling boundary smaller than a
  // pixel gets a short transition instead of toggling the entire highlight.
  float wash(float edge,float level){
   float w=clamp(.65*fwidth(level),.018,.055);
   return smoothstep(edge-w,edge+w,level);
  }
  void fragment(){
   vec2 q=UV;vec3 p=world;float t=moment;
   float x=q.x,z=q.y;
   float drop=min(abs(z+1.76),min(abs(z-.57),abs(z-2.82)));
   float rapids=1.-smoothstep(.08,.48,drop);
   float edge=smoothstep(.54,1.,abs(x));
   float drift=z-t*.57;
   float grain=n(vec2(14.*x+sin(z*5.),drift*8.));
   float brush_value=n(vec2(x*3.+.8*sin(z*2.),drift*3.+.29*grain));
   float eddy=n(vec2(x*7.+brush_value,drift*8.));
   float pool=.38+.104*sin(3.7*z)+.28*brush_value+.108*eddy+.06*grain-.34*edge;
   pool-=.235*(1.-smoothstep(.0,.155,shore));
   // Broad blocks of teal. Darker patches collect beneath the banks.
   vec3 col=vec3(.118,.248,.245);
   col=mix(col,vec3(.159,.335,.322),wash(.222,pool));
   col=mix(col,vec3(.205,.422,.398),wash(.361,pool));
   col=mix(col,vec3(.26,.525,.485),wash(.483,pool));
   col=mix(col,vec3(.332,.619,.548),wash(.618,pool));
   col=mix(col,vec3(.459,.704,.608),wash(.738,pool));
   vec2 stroke=vec2(x+.032*sin(z*4.+x*2.),z+.012*sin(x*6.+z*3.+t));
   float a=dab(stroke*vec2(3.1,4.25)+vec2(2.7,-1.93*t),.82);
   float b=dab(stroke*vec2(5.6,9.)+vec2(.22,-4.18*t),.73);
   col+=.048*a-.027*b;
   // Short mint reflections, interrupted by a handful of warm coloured marks.
   float lit=dab(vec2(p.x*2.48+brush_value*.17,stroke.y*13.-3.2*t),.34);
   col=mix(col,vec3(.673,.833,.695),lit*.57*wash(.46,pool));
   float froth=dab(vec2(x*5.72,drift*8.3)+vec2(7.8,.22),.84);
   float foam=.37*eddy+.18*grain+.23*brush_value+.24*rapids+.135*froth;
   col=mix(col,vec3(.694,.859,.756),wash(.75,foam));
   col=mix(col,vec3(.941,.962,.837),wash(.849,foam));
   float rim=1.-smoothstep(.001,.021,abs(shore-.024-.014*grain));
   col=mix(col,vec3(.796,.889,.754),rim*smoothstep(.38,.56,eddy)*.84);
   float flash=dab(vec2(p.x*3.93+sin(z*5.)*.21,stroke.y*17.-3.92*t),.096);
   col=mix(col,vec3(.994,.968,.824),flash*wash(.43,pool)*.86);
   float tail=clamp((abs(z)-4.03)/1.56,0.,1.);
   float bristle=n(vec2(x*7.5,z*2.7))*.52+n(vec2(x*21.,z*6.))*.32+n(vec2(x*66.,z*29.))*.16;
   float veil=tail*(1.04+.71*abs(x))-.99*bristle-.12*cos(12.*x+z*1.7);
   float skips=dab(vec2(x*8.1+z*.86,z*4.9),.38);
   veil-=skips*.22;
   if(veil>.181 || tail>.976)discard;
   col=mix(col,vec3(.965,.994,.959),smoothstep(.004,.84,tail)*.94);


   col=mix(col,vec3(.88,.966,1.),impact(world,2.25,false));
   col=wash_sky(col,world);
   vec3 shade=vec3(.32,.265,.16)*(1.-.74*weather.y);
   ALBEDO=col*shade;
   EMISSION=col*(1.-shade);
}
#include "sun.gdshaderinc"
