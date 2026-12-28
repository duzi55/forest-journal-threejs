shader_type spatial;
render_mode cull_back,specular_disabled,ambient_light_disabled;

uniform vec2 patch_size = vec2(0.0);
uniform vec3 patch_center = vec3(0.0);
uniform sampler2D marks : filter_linear_mipmap, repeat_disable;
uniform vec4 weather = vec4(0.0);
uniform vec3 umber = vec3(0.0);
uniform vec3 gold = vec3(0.0);
uniform float contact_radius = 0.0;
uniform vec3 paper_color = vec3(1.0);

varying vec3 world_pos;

void vertex(){
 world_pos=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
}

void fragment(){
 vec3 paper=paper_color;
 if(patch_size.x>0.0&&patch_size.y>0.0){
  vec2 at=(world_pos.xz-patch_center.xz)/patch_size+vec2(0.5);
  vec4 m=texture(marks,at);
  float d=length(at-vec2(0.5));
  float edge=d+0.07*(0.5-m.r);
  float alpha=m.a*(1.0-smoothstep(0.36,0.50,edge));
  vec3 soil=mix(vec3(0.235,0.172,0.123),vec3(0.817,0.654,0.388),m.r);
  vec3 moss=mix(vec3(0.119,0.236,0.172),vec3(0.752,0.823,0.344),m.r);
  moss=mix(moss,soil,0.47*weather.x);
  vec3 straw=mix(vec3(0.382,0.24,0.127),vec3(0.983,0.833,0.492),m.r);
  vec3 leaf=mix(umber,gold,smoothstep(0.12,0.86,m.r));
  vec3 litter=mix(straw*0.84,leaf,weather.w);
  litter=mix(litter,straw,smoothstep(0.53,0.85,m.g));
  vec3 pigment=mix(soil,moss,smoothstep(0.08,0.72,m.g)*weather.y);
  float cover=smoothstep(0.16,0.68,m.b-0.66*(1.0-weather.z));
  pigment=mix(pigment,litter,cover*min(1.0,weather.z*1.7));
  pigment*=0.76+0.24*smoothstep(0.0,0.153,d);
  vec3 base=pigment*0.978+vec3(0.027,0.029,0.018);
  paper=mix(paper_color,base,alpha);
 }
 if(contact_radius>0.0){
  float contact=1.0-smoothstep(
   0.0,1.0,length(world_pos.xz-patch_center.xz)/contact_radius
  );
  paper*=mix(vec3(1.0),vec3(0.84,0.70,0.52),0.34*contact);
 }
 EMISSION=0.75*paper;
 ALBEDO=0.25*paper;
}

void light(){
 float dist=length(world_pos.xz-patch_center.xz);
 float patch_w=max(patch_size.x,patch_size.y);
 float contact=max(contact_radius,0.0001);
 float reach=max(2.0*patch_w,2.0*contact);
 float fade=smoothstep(contact,reach,dist);
 // Full 0.25 shadow darkening at contact fading to 0.03 beyond two patch widths.
 float shadow_scale=mix(1.0,0.03/0.25,fade);
 DIFFUSE_LIGHT+=vec3(mix(1.0,ATTENUATION,shadow_scale));
}
