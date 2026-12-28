shader_type spatial;
render_mode cull_disabled,unshaded,fog_disabled;
#include "phenology.gdshaderinc"
varying vec2 arm;
varying float layer;
void vertex(){
 arm=UV*2.-1.;
 vec2 ext=spread(CUSTOM0.w,CUSTOM3.w);
 layer=(MODELVIEW_MATRIX*vec4(VERTEX,1.)).z+22.;
 VERTEX+=mat3(INV_VIEW_MATRIX)*vec3(arm*ext*CUSTOM1.x*.31,0.);
}
void fragment(){
 if(dot(arm,arm)>1.)discard;
 float d=(layer+12.)/24.*255.;
 ALBEDO=vec3(floor(d)/255.,fract(d),1.);
}
