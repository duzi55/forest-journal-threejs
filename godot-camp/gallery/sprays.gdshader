shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled,alpha_to_coverage;

uniform vec3 sun = vec3(-0.88,0.65,0.22);
uniform float moment = 0.0;
uniform sampler2D swatches : filter_linear, repeat_disable;
uniform sampler2D brush : filter_linear_mipmap, repeat_disable;

varying vec3 vColor;
varying vec3 vNormal;
varying vec2 vSlope;
varying vec2 vCoord;
varying float vFlags;

vec3 display_paint(vec3 c){
 c=max(c,vec3(0.0));
 return mix(c*12.92,1.055*pow(c,vec3(0.416667))-0.055,step(vec3(0.00313),c));
}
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
 vec4 shape=CUSTOM1;
 vec4 dir=CUSTOM2;
 vec4 sn=CUSTOM3;
 vec3 anchor=VERTEX;
 vec3 sunDir=normalize(sun);
 float scaleX=max(0.0001,length(MODEL_MATRIX[0].xyz));
 float scaleY=max(0.0001,length(MODEL_MATRIX[1].xyz));

 int fl=int(floor(sn.w+0.5));
 bool isCloud=fl>=32;
 int r0=fl/2;
 int b0=fl-2*r0;
 bool isFoliage=b0==1;
 int r1=r0/2;
 int b1=r0-2*r1;
 bool isLayered=b1==1;
 int r2=r1/2;
 int b2=r1-2*r2;
 bool isRooted=b2==1;
 int r3=r2/2;
 int b3=r2-2*r3;
 bool isGraded=b3==1;
 int r4=r3/2;
 int b4=r3-2*r4;
 bool isCluster=b4==1;

 vec3 localN=normalize(sn.xyz+vec3(0.000001,0.0,0.0));
 vec3 spriteN=normalize(MODEL_NORMAL_MATRIX*localN+vec3(0.000001,0.0,0.0));
 vec3 place=anchor;
 vec2 span=shape.xy;
 float roll=shape.z;
 float tile=shape.w;
 vec3 color=vec3(1.0);
 vNormal=spriteN;
 vSlope=vec2(0.0);

 if(isFoliage){
  float facing=dot(spriteN,sunDir);
  vec3 radialW=mat3(MODEL_MATRIX)*NORMAL*k0.w;
  vec2 radial=radialW.xz/scaleX;
  float side=dot(radial,sunDir.xz);
  float lit=smoothstep(-0.46,0.64,side*0.85+facing*0.22+0.18);
  float level=k0.y+lit*(isLayered ? 0.36 : 0.375)+0.108*facing+side*(isLayered ? 0.228 : 0.197);
  float gustW=0.3*spray_current(anchor);
  float flutter=0.3*sin(3.6*moment-1.7*anchor.x+anchor.y*2.15+anchor.z*1.6);
  float sc=mix(1.0,0.74,dir.w);
  vec3 sway=isRooted ? vec3(0.0) : spray_bend(anchor);
  sway+=sc*vec3(0.032*gustW+0.011*flutter,0.019*flutter-0.008*gustW,0.015*gustW);
  roll+=sc*(0.088*gustW+0.061*flutter);
  place=anchor+sway;
  if(isRooted){
   vec3 along=normalize(dir.xyz+vec3(0.0,0.000001,0.0));
   vec3 widthAxis=cross(vec3(0.0,1.0,0.0),along);
   if(dot(widthAxis,widthAxis)<0.001)widthAxis=cross(vec3(1.0,0.0,0.0),along);
   widthAxis=normalize(widthAxis);
   float bank=localN.y*2.45;
   widthAxis=cos(bank)*widthAxis+sin(bank)*cross(along,widthAxis);
   mat2 tw=mat2(vec2(cos(roll),sin(roll)),vec2(-sin(roll),cos(roll)));
   vec2 local=tw*((UV-0.5)*span*vec2(1.24,1.62));
   place+=along*local.x+widthAxis*local.y;
   VERTEX=place;
  }else{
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
 }else{
  float h=dir.y;
  if(h>0.0){
   float cur=spray_current(anchor);
   float gustW=0.3*cur;
   float b=cur*0.35+0.085*sin(4.1*moment-2.16*anchor.x+anchor.z*2.4);
   float angle=0.3*1.24*b*smoothstep(0.0,0.245,h);
   place+=vec3(0.90*sin(angle),cos(angle)-1.0,0.43*sin(angle))*h;
   roll+=-0.27*gustW*smoothstep(0.0,0.185,h);
  }
  if(isCloud){
   float facing=dot(spriteN,sunDir);
   float fb=floor(4.0*facing+0.5)*0.25;
   vec3 tint=mix(vec3(0.68,0.81,0.94),vec3(1.27,1.19,1.05),0.49+0.5*fb);
   color=display_paint(k0.rgb*tint);
  }else{
   color=display_paint(k0.rgb);
  }
  if(dir.w<0.0){
   vec2 local=(UV-0.5)*span;
   mat2 tw=mat2(vec2(cos(roll),sin(roll)),vec2(-sin(roll),cos(roll)));
   vec2 xz=tw*vec2(local.x,-local.y);
   place+=vec3(xz.x,dot(xz,dir.xz),xz.y);
   VERTEX=place;
  }else{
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
 }
 vColor=color;
 vFlags=sn.w;
 vCoord=(vec2(mod(tile,4.0),floor(tile*0.25))+UV)*0.25;
}

void fragment(){
 int fl=int(floor(vFlags+0.5));
 bool isCloud=fl>=32;
 int r0=fl/2;
 int b0=fl-2*r0;
 bool isFoliage=b0==1;
 int r1=r0/2;
 int b1=r0-2*r1;
 bool isLayered=b1==1;
 int r2=r1/2;
 int b2=r1-2*r2;
 bool isRooted=b2==1;
 int r3=r2/2;
 int b3=r2-2*r3;
 bool isGraded=b3==1;
 int r4=r3/2;
 int b4=r3-2*r4;
 bool isCluster=b4==1;

 vec4 mark=texture(brush,vCoord);
 ALPHA=smoothstep(0.07,0.77,mark.a);
 ALPHA_SCISSOR_THRESHOLD=0.45;
 ALPHA_ANTIALIASING_EDGE=0.34;
 ALPHA_TEXTURE_COORDINATE=vCoord*vec2(textureSize(brush,0));
 vec3 c=vColor;
 if(isFoliage){
  if(isCluster){
   vec3 mrgb=mark.rgb*mark.a/max(0.08,mark.a);
   float lightness=vColor.y+0.31*(mrgb.r-0.5)+(0.07+0.21*vColor.z)*dot(mrgb.gb-0.5,vSlope);
   float band=lightness*9.0;
   c=dye(vColor.x,(floor(band)+smoothstep(0.13,0.87,fract(band)))*0.11);
  }else if(isLayered){
   float depth=1.0/max(0.0001,FRAGCOORD.w);
   float nearLeaf=isGraded ? (1.0-0.76*smoothstep(4.0,40.0,depth)) : 0.0;
   float value=clamp(mark.r,0.13,0.91)-0.53;
   c*=1.0+value*(0.25+0.79*nearLeaf);
   c+=vec3(0.031,0.017,0.006)*max(0.0,value)*nearLeaf;
  }
 }
 vec3 sn=normalize(vNormal+vec3(0.000001,0.0,0.0));
 float facing=(isFoliage||isCloud) ? dot(sn,normalize(sun)) : 0.75;
 float sunLevel=isFoliage ? clamp(0.55+0.43*facing,0.04,1.0)
  : clamp(0.93*(0.84+0.2*facing),0.05,1.0);
 float lum=dot(c,vec3(0.287,0.59,0.123));
 vec3 gray=mix(c,vec3(lum),0.09+(isFoliage ? 0.03 : 0.0));
 gray=gray*0.963+vec3(0.034,0.036,0.028);
 vec3 cool=gray*vec3(0.77,0.86,0.92)+vec3(0.015,0.026,0.051);
 vec3 warm=gray*vec3(1.061,1.044,0.982)+vec3(0.025,0.023,0.014);
 c=mix(c,mix(cool,warm,sunLevel),0.24);
 c=max(c,vec3(0.0));
 c+=max(vec3(0.0),vec3(1.0)-c)*vec3(0.04,0.05,0.07);
 ALBEDO=c*0.05;
 EMISSION=c*0.95;
}

void light(){
 DIFFUSE_LIGHT+=vec3(ATTENUATION);
}
