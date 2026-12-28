shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled;
#include "paint.gdshaderinc"
#include "leaf_light.gdshaderinc"
uniform int kind; // 0 crown, 1 fringe, 2 flecks, 3 rain cloud
varying vec3 colour;
varying vec2 coord;
varying float row;
void vertex(){
 vec3 p=VERTEX;
 vec4 shape=CUSTOM1;
 vec4 dir=CUSTOM2;
 vec2 size=shape.xy;
 float roll=shape.z;
 float g=wind_at(p);
 colour=display_paint(CUSTOM0.rgb);
 row=CUSTOM0.x;
 if(kind==0){
  float facing=dot(normalize(CUSTOM3.xyz),sun);
  float side=dot(UV2,sun.xz);
  float key=CUSTOM0.y+.108*facing+.197*side;
  vec2 extent=spread(CUSTOM0.w,CUSTOM3.w);
  size*=extent;
  float v=key+.375*leaf_light(p,.19*size.x);
  v=(floor(v*9.)+smoothstep(.13,.87,fract(v*9.)))*.11+CUSTOM0.z;
  colour=season_ink(row,v,CUSTOM0.w,CUSTOM3.w);
  p+=sway(p)+vec3(.035*g,-.01*g,.014*g);
  roll+=.092*g+.026*sin(3.6*moment-1.7*p.x+p.y*2.15+p.z*1.6);
 }else if(kind==3){
  float f=dot(normalize(CUSTOM3.xyz),sun);
  colour*=mix(vec3(.85,.9,.956),vec3(1.12,1.09,1.024),.49+.5*f);
  colour=mix(colour,colour*vec3(.61,.69,.77)+vec3(.11,.13,.16)*max(0.,f),weather.y);
  size*=length(MODEL_MATRIX[0].xyz);
 }else if(dir.y>0.){
  p.x+=dir.y*g*.43;
  size*=1.-.97*winter_amount();
  roll-=.26*g;
 }
 world=(MODEL_MATRIX*vec4(p,1.)).xyz;
 vec2 axis=(VIEW_MATRIX*vec4(dir.xyz,0.)).xy;
 if(dir.w>.5){roll+=atan(axis.y,axis.x);size.x*=.65+.35*length(axis);}
 vec2 offset=(UV-.5)*size;
 mat2 twist=mat2(vec2(cos(roll),sin(roll)),vec2(-sin(roll),cos(roll)));
 if(dir.w<0.){
  vec2 xz=twist*vec2(offset.x,-offset.y);
  p+=vec3(xz.x,dot(xz,dir.xz),xz.y);
 }else{
  p+=mat3(inverse(MODELVIEW_MATRIX))*vec3(twist*offset,0.);
 }
 VERTEX=p;
 coord=(UV+vec2(mod(shape.w,4.),floor(shape.w*.25)))*.25;
}
void fragment(){
 float mask=texture(brush,coord).a;
 if(mask<.37)discard;
 vec3 c=colour;
 if(kind==0){
  c*=mix(vec3(1.),vec3(.837,.868,.916),weather.y);
  c*=1.-vec3(.036,.048,.045)*drainage(world);
  c=mix(c,vec3(.48,.606,.70),weather.w*(.06+.088*smoothstep(0.,4.,-world.z)));
  EMISSION=c;
  ALBEDO=vec3(0.);
 }else if(kind==3){
  ALBEDO=vec3(0.);
  EMISSION=c;
 }else{
  if(kind==2)c*=1.-vec3(.17,.12,.076)*drainage(world);
  c=wash_sky(c,world);
  if(kind==1)c=mix(c,vec3(1.),smoothstep(.67,.99,colour.b));
  vec3 shade=vec3(.32,.265,.16)*(1.-.74*weather.y);
  ALBEDO=c*shade;
  EMISSION=c*(1.-shade);
 }
}
#include "sun.gdshaderinc"
