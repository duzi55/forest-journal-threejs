// Orthographic sun camera. Compare depth at five offsets around each original
// spray centre before choosing a pigment from the nine bands of the ramp.
uniform sampler2D crown_map : filter_nearest, repeat_disable;
uniform vec3 right_axis;
uniform vec3 up_axis;
uniform vec4 year_rows;
float gap(vec2 uv,float h){
 vec3 q=textureLod(crown_map,uv,0.).rgb;
 float depth=(q.x+q.y/255.)*24.-12.;
 return exp(-3.2*max(0.,depth-h-.018));
}
float leaf_light(vec3 p,float r){
 vec2 uv=.5+vec2(dot(right_axis,p),-dot(up_axis,p))/16.;
 float h=dot(p,sun);
 vec2 d=vec2(r/16.,0.);
 if(dot(up_axis,up_axis)<.1)return .61;
 return .2*(gap(uv,h)+gap(uv+d,h)+gap(uv-d,h)+gap(uv+d.yx,h)+gap(uv-d.yx,h));
}
vec3 season_ink(float row,float v,float bud,float release){
 vec3 original=dye(row,v);
 float u=fract(year);
 float q=smoothstep(.36*bud,.61+.37*bud,u);
 if(release<0.){
  vec3 fresh=mix(original,dye(year_rows.z,v),.13+.26*bud);
  vec3 winter=original*vec3(.89,.953,1.019);
  if(year<1.)return mix(fresh,original,q);
  if(year<2.)return original;
  if(year<3.)return mix(original,winter,q);
  return mix(winter,fresh,q);
 }
 if(year<1.)return mix(dye(year_rows.x,v),dye(year_rows.y,v),q);
 if(year<2.)return mix(dye(year_rows.y,v),original,q);
 if(year<3.)return mix(original,dye(year_rows.w,v),smoothstep(.52*release,release,u)*(.09+.26*bud));
 return dye(year_rows.x,v);
}
