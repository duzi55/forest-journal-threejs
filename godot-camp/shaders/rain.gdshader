shader_type spatial;
render_mode cull_disabled,blend_mix,unshaded,depth_draw_never;
#include "paint.gdshaderinc"
varying float strength;
varying float drip;
void vertex(){
 vec4 seed=INSTANCE_CUSTOM;
 drip=step(.8,seed.w);
 float speed=mix(6.5+seed.z*3.,4.3,drip);
 float h=mod(seed.y*8.-speed*weather.x,8.)-1.3;
 vec2 slope=vec2(.91,.41)*(.10+.28*weather.z)*(1.-.9*drip);
 vec2 xz=vec2(14.*seed.x-6.,11.*seed.z-4.8)-slope*h;
 vec3 p=vec3(xz.x,h,xz.y);
 vec4 bed=site(p);
 float cover=bed.b*step(h,bed.g);
 world=p;
 float t=age_at(p);
 float rain=rate(t)*(1.-.86*cover);
 float wet=cover*(smoothstep(33.,48.,t)-smoothstep(60.,79.,t));
 float fade=1.-smoothstep(.69,1.0,length(xz*vec2(.153,.21)));
 fade*=1.-smoothstep(4.6,6.2,h);
 fade*=smoothstep(bed.r,bed.r+.10,h);
 strength=fade*smoothstep(0.,.47,mix(rain,wet,drip)-.55*seed.y)*(.49+.58*seed.w);
 float length_y=mix(.095+.265*seed.w,.08,drip);
 p+=vec3(-slope.x,1.,-slope.y)*length_y*UV.y;
 p+=INV_VIEW_MATRIX[0].xyz*(UV.x-.5)*(.024+.021*seed.z);
 VERTEX=p;
}
void fragment(){
 float edge=abs(UV.x-.5)*2.+.53*UV.y;
 float mark=(1.-smoothstep(.16,1.,edge))*smoothstep(.0,.19,UV.y)*(1.-smoothstep(.4,1.,UV.y));
 ALBEDO=mix(vec3(.90,.966,1.),vec3(.95,.96,.78),drip*.38);
 ALBEDO=mix(ALBEDO,vec3(.48,.65,.77),smoothstep(2.8,5.6,world.y));
 ALPHA=strength*mark;
}
