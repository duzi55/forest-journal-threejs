shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled;
#include "paint.gdshaderinc"
uniform int kind;
uniform sampler2D textile : filter_linear_mipmap;
varying vec3 tint;
varying float stone;
void vertex(){
 world=VERTEX;
 tint=display_paint(CUSTOM0.rgb);
 stone=step(CUSTOM0.w,-.5);
 if(kind==0){
  tint=dye(CUSTOM0.x,CUSTOM0.y+CUSTOM0.z*dot(NORMAL,sun));
  VERTEX+=sway(world);
 }else if(CUSTOM0.w>0. && kind!=2){
  float h=CUSTOM0.w;
  VERTEX.y-=.91*h*winter_amount();
  float a=wind_at(world)*.58*smoothstep(.0,.24,h);
  VERTEX+=vec3(.91*sin(a),cos(a)-1.,.41*sin(a))*h;
 }
}
void fragment(){
 vec3 axis=normalize(cross(dFdx(world),dFdy(world)));
 if(dot(axis,INV_VIEW_MATRIX[2].xyz)<0.) axis=-axis;
 vec3 c=tint;
 if(kind==2){c*=texture(textile,UV).rgb;}
 if(kind==3){
  float f=smoothstep(-.3,.78,dot(axis,sun));
  c*=mix(vec3(.795,.863,.915),vec3(1.23,1.205,1.11),f);
 }
 float wet=drainage(world);
 if(stone>.5){
  float v=dot(c,vec3(.28,.61,.11))*11.;
  float aa=min(.18,.035+.45*fwidth(v));
  c+=.72*(floor(v)+smoothstep(.5-aa,.5+aa,fract(v))-v)/11.;
  float top=smoothstep(.38,.91,axis.y);
  float drag=texture(brush,fract(world.xz*vec2(.54,1.22))).a;
  c*=mix(vec3(1.),vec3(.59,.71,.81),wet);
  c+=wet*top*vec3(.53,.76,.93)*(.09+.23*drag+.73*impact(world,3.8,true));
 }else{
  c*=mix(vec3(1.),kind==3?vec3(.93,.87,.79):vec3(.73,.845,.91),wet);
  if(kind==3){
   vec2 drip=world.xz*vec2(2.8,1.11)+vec2(world.y*.27,moment*.33);
   c+=wet*.075*texture(brush,fract(drip)).a*max(0.,axis.y);
  }
 }
 if(kind==4 || kind==1){
  float plant=kind==4?1.:smoothstep(.0,.08,c.g-c.r);
  c=mix(c,vec3(1.12,.89,.72)*dot(c,vec3(.28,.61,.11)),plant*.78*winter_amount());
 }
 c=wash_sky(c,world);
 if(kind==3){
  float canvas=smoothstep(.09,.28,tint.r-tint.b);
  c+=vec3(.129,.045,.005)*canvas*weather.y;
 }
 vec3 shade=vec3(.335,.284,.185)*(1.-.74*weather.y);
 ALBEDO=c*shade;
 EMISSION=c*(1.-shade);
}
#include "sun.gdshaderinc"
