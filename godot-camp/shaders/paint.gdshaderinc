// Our pigments are display colours. Compatibility uses sRGB output.
#include "phenology.gdshaderinc"
uniform sampler2D cover_map : filter_nearest, repeat_disable;
uniform sampler2D brush : filter_linear_mipmap, repeat_disable;
uniform sampler2D swatches : filter_linear, repeat_disable;
uniform sampler2D exposure_map : filter_nearest, repeat_disable;
uniform vec3 sun;
uniform float moment;
uniform vec4 weather; // front clock, cloud, gust, veil
uniform float fire;
uniform bool has_canopy = false;
uniform bool has_hearth = false;
varying vec3 world;

vec3 display_paint(vec3 c){
 c=max(c,vec3(0.0));
 return mix(c*12.92,1.055*pow(c,vec3(0.416667))-.055,step(vec3(.00313),c));
}
vec3 dye(float row,float t){
 return textureLod(swatches,vec2(clamp(t,.002,.998),(row+.5)/32.),0.).rgb;
}
float wind_at(vec3 p){
 float d=dot(p.xz,vec2(.91,.41));
 float wave=moment*1.64-d*1.03+p.y*.37;
 float f=.5+.5*sin(.93*moment-.71*d+.4*sin(p.z*1.2));
 return (.30+.44*weather.z)*(.19+.41*f+(sin(wave)+.37*sin(1.76*wave+p.z*.94)+.16*sin(3.1*wave+p.x))*(.36+.48*f))+.46*weather.z;
}
vec3 sway(vec3 p){
 float h=clamp((p.y-.87)/5.3,0.,1.1);
 float s=wind_at(p)*(.042*h+.123*h*h)*(p.x<0.?1.:.77);
 return vec3(s,-.48*s*s,s*.39);
}
float winter_amount(){
 return smoothstep(2.08,2.97,year)*(1.-smoothstep(3.13,3.98,year));
}
float cover_tile(vec2 uv,float i){
 return textureLod(cover_map,(uv+vec2(mod(i,8.),floor(i/8.)))/vec2(8.,4.),0.).r;
}
vec4 site(vec3 p){
 vec2 uv=clamp(p.xz/14.+.5,vec2(.0001),vec2(.9999));
 vec4 bed=textureLod(exposure_map,uv,0.);
 if(!has_canopy)return bed;
 if(year>2.){
  float i=year<3.?clamp((year-2.)/.58,0.,1.)*15.:16.+15.*(year-3.);
  bed.b=mix(cover_tile(uv,floor(i)),cover_tile(uv,ceil(i)),fract(i));
 }else if(year<1.){
  bed.b=mix(cover_tile(uv,31.),bed.b,smoothstep(0.,1.,year));
 }
 return bed;
}
float age_at(vec3 p){return weather.x-clamp(dot(p.xz,vec2(.86,.61)),-6.,6.);}
float rate(float t){return smoothstep(25.,39.,t)-smoothstep(52.,65.,t);}
float drainage(vec3 p){
 vec4 bed=site(p);
 float open=1.-bed.b*smoothstep(p.y,p.y+.42,bed.g);
 float t=age_at(p);
 float wet=smoothstep(26.,44.,t)*(1.-smoothstep(65.,108.-21.*open,t));
 return wet*(1.-smoothstep(.07,.23,bed.a-p.y))*(.39+.61*open);
}
vec3 wash_sky(vec3 c,vec3 p){
 float far_bank=smoothstep(-3.5,4.8,-p.z);
 c*=mix(vec3(1.),vec3(.655,.756,.902),weather.y);
 c=mix(c,vec3(.59,.731,.799),weather.w*(.031+.18*far_bank));
 if(!has_hearth)return c;
 vec3 d=p-vec3(.81,.632,2.11);
 vec3 lantern=p-vec3(1.80,1.72,1.53);
 float warmth=(.59+.36*weather.y)*fire*exp(-1.92*dot(d,d))+(.31+.32*weather.y)*exp(-2.41*dot(lantern,lantern));
 return c+vec3(1.,.491,.122)*warmth*(.48+.61*weather.y);
}
float rnd(vec2 cell){
 vec3 h=fract(cell.xyx*vec3(.1031,.103,.0973));
 h+=dot(h,h.yzx+33.33);
 return fract((h.x+h.y)*h.z);
}
float impact(vec3 p,float scale,bool rock){
 vec2 xy=p.xz*scale,cell=floor(xy);
 float time=age_at(p);
 float tick=time*1.81+rnd(cell);
 float s=rnd(cell+floor(tick));
 vec2 q=fract(xy)-.5+.29*(vec2(s,fract(s*11.1))-.5);
 float t=fract(tick);
 float d=abs(length(q)-.014-(rock?.19:.354)*t);
 float ring=1.-smoothstep(.0,max(.036,fwidth(d)),d);
 float arc=smoothstep(-.088,.06,q.y*.6+q.x*(s-.5));
 if(rock){arc=smoothstep(.01,.066,abs(q.x*s+.41*q.y));}
 return ring*arc*(1.-t)*smoothstep(s,s+.21,rate(time)*(rock?.74:1.12)*(1.-.8*site(p).b));
}
