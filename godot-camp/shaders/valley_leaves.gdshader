shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled,alpha_to_coverage;

#include "valley_weather.gdshaderinc"
#include "valley_cloud.gdshaderinc"

uniform sampler2D swatches : filter_linear, repeat_disable;
uniform sampler2D crowns_ink : filter_linear_mipmap, repeat_disable;

varying vec3 vColor;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec2 vSlope;
varying vec2 vCoord;
varying float vCluster;
varying float vShade;

vec3 dye(float row,float t){
 float rows=max(1.0,float(textureSize(swatches,0).y));
 float y=(clamp(row,0.0,rows-1.0)+0.5)/rows;
 return textureLod(swatches,vec2(clamp(t,0.002,0.998),y),0.0).rgb;
}
float spray_current(vec3 p){
 float travel=dot(p.xz,vec2(0.91,0.41));
 float phase=moment*1.64-travel*1.03+p.y*0.37;
 float wave=sin(phase)+0.37*sin(phase*1.76+p.z*0.94)+0.16*sin(phase*3.1+p.x);
 float front=0.5+0.5*sin(0.93*moment-0.71*travel+0.4*sin(p.z*1.2));
 return 0.19+0.41*front+wave*(0.36+0.48*front);
}
vec3 spray_bend(vec3 p){
 float h=clamp((p.y-0.87)/5.3,0.0,1.1);
 float flex=p.x<0.0 ? 1.0 : 0.77;
 float sw=spray_current(p)*(0.042*h+0.123*h*h)*flex;
 return 0.3*vec3(sw,-sw*sw*0.57,sw*0.39+0.018*sin(moment*1.99+p.x)*h);
}

void vertex(){
 vec4 k0=CUSTOM0;
 vec2 radial=CUSTOM1.xy;
 float roll=CUSTOM1.z;
 vec4 dir=CUSTOM2;
 vec2 span=CUSTOM3.xy;
 vec3 anchor=VERTEX;
 vec3 sunDir=normalize(sun);
 float shade=cloud_mass(cloud_uv((MODEL_MATRIX*vec4(anchor,1.0)).xyz,sun,moment));
 vShade=shade;

 int flags=int(floor(k0.w+0.5));
 int f1=flags/2;
 bool isRooted=(flags-2*f1)==1;
 int f2=f1/2;
 bool isCluster=(f1-2*f2)==1;

 vec3 spriteN=normalize(NORMAL+vec3(0.000001,0.0,0.0));
 vNormal=spriteN;
 vSlope=vec2(0.0);

 if(!isRooted){
  float scaleX=max(0.0001,length(MODEL_MATRIX[0].xyz));
  float scaleY=max(0.0001,length(MODEL_MATRIX[1].xyz));
  float gustW=0.3*spray_current(anchor);
  float flutter=0.3*sin(3.6*moment-1.7*anchor.x+anchor.y*2.15+anchor.z*1.6);
  float sc=mix(1.0,0.74,dir.w);
  vec3 sway=spray_bend(anchor);
  sway+=sc*vec3(0.032*gustW+0.011*flutter,0.019*flutter-0.008*gustW,0.015*gustW);
  roll+=sc*(0.088*gustW+0.061*flutter);
  vec3 place=anchor+sway;

  vec2 dv=(MODELVIEW_MATRIX*vec4(dir.xyz,0.0)).xy;
  dv/=scaleX;
  float ang=roll+(dir.w>0.5 ? atan(dv.y,dv.x) : 0.0);
  vec2 local=(UV-0.5)*span*vec2(scaleX,scaleY);
  local.x*=mix(1.0,0.65+0.35*length(dv),dir.w);
  mat2 tw=mat2(vec2(cos(ang),sin(ang)),vec2(-sin(ang),cos(ang)));
  vec4 vp=MODELVIEW_MATRIX*vec4(place,1.0);
  vp.xy+=tw*local;
  VERTEX=(inverse(MODELVIEW_MATRIX)*vp).xyz;
 }

 float facing=dot(spriteN,sunDir);
 float side=dot(radial,sunDir.xz);
 float lit=smoothstep(-0.46,0.64,side*0.85+facing*0.22+0.18)*(1.0-0.5*shade);
 float level=k0.y+lit*0.36+0.108*facing+side*0.228;
 vec3 color;
 if(isCluster){
  vec3 axis=spriteN;
  vec3 tangent=normalize(cross(abs(axis.y)>0.98 ? vec3(1.0,0.0,0.0) : vec3(0.0,1.0,0.0),axis));
  vSlope=vec2(dot(sunDir,tangent),dot(sunDir,cross(axis,tangent)));
  color=vec3(k0.x,level+k0.z,lit);
 }else{
  float band=level*9.0;
  float paint=(floor(band)+smoothstep(0.13,0.87,fract(band)))*0.11;
  color=dye(k0.x,paint+k0.z);
 }
 vColor=color;
 vCluster=isCluster ? 1.0 : 0.0;

 float group=floor(UV2.y/16.0);
 float tile=UV2.y-group*16.0;
 vec2 atlas=vec2(mod(tile,4.0),group*4.0+floor(tile*0.25))+UV;
 vCoord=atlas*vec2(0.25,1.0/12.0);
 vWorld=(MODEL_MATRIX*vec4(VERTEX,1.0)).xyz;
}

void fragment(){
 bool isCluster=vCluster>0.5;
 vec4 mark=texture(crowns_ink,vCoord);
 ALPHA=smoothstep(0.07,0.77,mark.a);
 ALPHA_SCISSOR_THRESHOLD=0.45;
 ALPHA_ANTIALIASING_EDGE=0.34;
 ALPHA_TEXTURE_COORDINATE=vCoord*vec2(textureSize(crowns_ink,0));
 vec3 c=vColor;
 if(isCluster){
  vec3 mrgb=mark.rgb*mark.a/max(0.08,mark.a);
  float lightness=vColor.y+0.31*(mrgb.r-0.5)+(0.07+0.21*vColor.z)*dot(mrgb.gb-0.5,vSlope);
  float band=lightness*9.0;
  c=dye(vColor.x,(floor(band)+smoothstep(0.13,0.87,fract(band)))*0.11);
 }else{
  float depth=1.0/max(0.0001,FRAGCOORD.w);
  float nearLeaf=1.0-0.76*smoothstep(4.0,40.0,depth);
  float value=clamp(mark.r,0.13,0.91)-0.53;
  c*=1.0+value*(0.25+0.79*nearLeaf);
  c+=vec3(0.031,0.017,0.006)*max(0.0,value)*nearLeaf;
 }
 vec3 sn=normalize(vNormal+vec3(0.000001,0.0,0.0));
 float facing=dot(sn,normalize(sun));
 float gap=1.0-vShade;
 float sunLevel=clamp((0.55+0.43*facing)*(0.45+0.55*gap),0.04,1.0);
 c*=mix(vec3(0.80,0.84,0.90),vec3(1.0),gap);
 float lum=dot(c,vec3(0.287,0.59,0.123));
 vec3 gray=mix(c,vec3(lum),0.12);
 gray=gray*0.963+vec3(0.034,0.036,0.028);
 vec3 cool=gray*vec3(0.77,0.86,0.92)+vec3(0.015,0.026,0.051);
 vec3 warm=gray*vec3(1.061,1.044,0.982)+vec3(0.025,0.023,0.014);
 c=mix(c,mix(cool,warm,sunLevel),0.24);
 c=max(c,vec3(0.0));
 c+=max(vec3(0.0),vec3(1.0)-c)*vec3(0.04,0.05,0.07);
 ALBEDO=c*0.35;
 EMISSION=c*0.65*valley_ambient_scale();
 float rain_a=valley_rain_veil(vWorld,INV_VIEW_MATRIX[3].xyz);
 ALBEDO*=1.0-rain_a;
 EMISSION=EMISSION*(1.0-rain_a)+valley_rain_color(1.0)*rain_a;
}

void light(){
 DIFFUSE_LIGHT+=vec3(ATTENUATION)*valley_sun_control();
}
