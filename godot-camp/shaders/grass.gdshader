shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled;
#include "paint.gdshaderinc"
varying vec3 pigment;
void vertex(){
 vec4 data=CUSTOM1;
 vec4 shape=CUSTOM2;
 float t=shape.x,phi=data.w,angle=phi+CUSTOM3.z;
 vec2 side=vec2(cos(angle),sin(angle));
 vec2 delta=mat2(vec2(cos(phi),sin(phi)),vec2(-sin(phi),cos(phi)))*CUSTOM3.xy;
 vec3 p=VERTEX+vec3(delta.x,dot(delta,data.xy),delta.y);
 float k=clamp(CUSTOM0.w,0.,1.);
 float h=data.z*shape.z*k;
 float wave=wind_at(p);
 float bend=clamp((.61+.21*sin(1.85*p.x+.84*p.z)+.17*side.x+.59*wave)*(.58+.42*t)+.22*cos(angle+phi*2.)*t,-.93,1.14);
 vec2 dir=normalize(vec2(.91,.41)+.29*side+vec2(-.41,.91)*(.77*sin(phi*4.2+shape.z*21.)));
 vec2 across=vec2(-dir.y,dir.x);
 side=normalize(side+.43*sign(dot(side,across))*across);
 vec2 offset=side*shape.y*k*(.98+1.38/(1.+.092*CUSTOM0.w))+dir*(h*t*sin(bend));
 world=p+vec3(offset.x,h*t*cos(bend)*(1.-.71*winter_amount()),offset.y);
 VERTEX=world;
 float light_dot=dot(normalize(vec3(-data.x,1.,-data.y)),sun);
 vec3 ink=CUSTOM0.xyz*mix(vec3(.68,.78,.8),vec3(1.38,1.24,1.04),t)*(.92+.22*light_dot+shape.w+.26*wave*t);
 vec3 base=CUSTOM0.xyz*vec3(1.05,1.,.97)*(.9+.26*t)*(.96+.18*light_dot+.3*wave*t);
 pigment=display_paint(mix(base,ink,shape.w>.3?.81:.42)+vec3(.36*t*max(0.,shape.w-.19),0.,0.));
}
void fragment(){
 vec3 c=wash_sky(pigment*(1.-drainage(world)*vec3(.24,.14,.06)),world);
 c=mix(c,vec3(1.17,.862,.591)*dot(c,vec3(.27,.61,.12)),.92*winter_amount());
 vec3 shade=vec3(.32,.265,.16)*(1.-.74*weather.y);
 ALBEDO=c*shade;
 EMISSION=c*(1.-shade);
}
#include "sun.gdshaderinc"
