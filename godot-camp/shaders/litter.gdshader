shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled;
#include "paint.gdshaderinc"
varying vec2 coord;
varying vec3 ink;
void vertex(){
 vec4 target=CUSTOM0;
 float release=target.w;
 float phase=CUSTOM1.w*6.28318;
 bool old_pin=CUSTOM2.w>.5;
 float u=clamp((year-2.-release)/CUSTOM1.z,0.,1.);
 float strength=year<2.+release?0.:1.-smoothstep(3.01,3.64,year);
 if(old_pin){
  strength=.48+.39*smoothstep(1.,2.,year)-.39*smoothstep(3.,4.,year);
  u=1.;
 }
 float q=(u-.2*(1.-exp(-5.*u)))/.80134759;
 float arc=sin(u*3.14159);
 float spin=phase+u*(11.+6.*CUSTOM1.w);
 vec3 landing=vec3(VERTEX.x+target.x,target.y,VERTEX.z+target.z);
 vec3 source=VERTEX+sway(VERTEX);
 world=mix(source,landing,q)+.234*arc*vec3(sin(spin)+2.4*wind_at(source),.44*sin(spin*1.35),cos(.83*spin)+wind_at(source));
 world.y=max(world.y,site(world).x+.017);
 vec2 offset=(UV-.5)*vec2(.177,old_pin?.021:.131)*(.72+.62*CUSTOM2.z)*strength;
 float a=phase+4.*u;
 vec2 xz=mat2(vec2(cos(a),sin(a)),vec2(-sin(a),cos(a)))*offset;
 vec3 resting=vec3(xz.x,dot(xz,CUSTOM2.xy),xz.y);
 vec3 air=mat3(INV_VIEW_MATRIX)*vec3(xz.x,xz.y*cos(spin),xz.y*sin(spin));
 VERTEX=world+mix(air,resting,smoothstep(.78,1.,u));
 coord=(UV+vec2(mod(CUSTOM1.y,4.),floor(CUSTOM1.y*.25)))*.25;
 ink=dye(CUSTOM1.x,.41+.43*CUSTOM2.z);
}
void fragment(){
 if(texture(brush,coord).a<.39)discard;
 vec3 c=wash_sky(ink,world);
 ALBEDO=c*.25;
 EMISSION=c*.75;
}
#include "sun.gdshaderinc"
