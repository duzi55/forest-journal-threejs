shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled,alpha_to_coverage;
#include "res://gallery/house.gdshaderinc"
uniform vec3 sun;
uniform float moment;
uniform sampler2D swatches : filter_linear, repeat_disable;
uniform sampler2D brush : filter_linear_mipmap, repeat_disable;
uniform sampler2D house_atlas : filter_linear_mipmap, repeat_enable;
varying vec3 wp;
varying vec3 wn;
varying vec2 buv;
varying vec4 k0;
varying vec4 k1;
varying vec4 k2;
varying vec4 k3;
varying float opac;

vec3 dye(float row,float t){
 return texture(swatches,vec2(clamp(t,.002,.998),(row+.5)/float(textureSize(swatches,0).y))).rgb;
}
float hsh(vec2 p){
 return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);
}
float vn(vec2 p){
 vec2 i=floor(p),f=fract(p);
 f=f*f*(3.-2.*f);
 return mix(mix(hsh(i),hsh(i+vec2(1.,0.)),f.x),mix(hsh(i+vec2(0.,1.)),hsh(i+vec2(1.,1.)),f.x),f.y);
}
float stepb(float v){
 float w=4.*v;
 float aa=clamp(.52*fwidth(w),.08,.35);
 return .25*(floor(w)+smoothstep(.5-aa,.5+aa,fract(w)));
}
vec3 cloudToLinear(vec3 c){
 return mix(c*.0773993808,pow(c*.9478672986+vec3(.0521327014),vec3(2.4)),step(vec3(.04045),c));
}
// light.js washGLSL at the 9am sky (sky.x = 1, sky.y = 0), in display pigments.
vec3 cloudWash9(vec3 ink,float sunlight,float leaf){
 float l=dot(ink,vec3(.287,.59,.123));
 float soft=.09+.03*leaf;
 vec3 c=mix(ink,vec3(l),soft);
 c=c*.963+vec3(.034,.036,.028);
 vec3 cool=c*vec3(.77,.86,.92)+vec3(.015,.026,.051);
 vec3 warm=c*vec3(1.061,1.044,.982)+vec3(.025,.023,.014);
 return mix(ink,mix(cool,warm,sunlight),.24);
}
float brushCoverage(float a,float edge){
 float w=max(fwidth(a),.0001);
 return smoothstep(edge-w,edge+w,a);
}
void vertex(){
 wp=VERTEX;
 wn=normalize((MODEL_MATRIX*vec4(NORMAL,0.)).xyz);
 buv=UV;
 k0=CUSTOM0;k1=CUSTOM1;k2=CUSTOM2;k3=CUSTOM3;
 opac=0.;
 if(int(CUSTOM3.w+.5)==0){
  wp=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
  float cover=CUSTOM2.z;
  float wet=smoothstep(-.066,.096,cover-CUSTOM0.y);
  float fringe=smoothstep(0.,.14,CUSTOM0.z);
  float broad=mod(CUSTOM2.w,2.);
  float sunbreak=mod(floor(CUSTOM2.w*.5),2.);
  float cont;
  if(broad>.5){
   opac=smoothstep(0.,.095,wet)*smoothstep(.02,.15,cover);
   cont=smoothstep(0.,.105,wet)*(.87+.13*wet);
  }else{
   opac=smoothstep(0.,.45,wet)*smoothstep(.02,.15,cover);
   cont=pow(max(wet,.001),.76);
  }
  vec2 span=CUSTOM1.xy;
  float ang=CUSTOM1.z;
  vec4 vp=MODELVIEW_MATRIX*vec4(VERTEX,1.);
  vec3 nview=normalize((MODELVIEW_MATRIX*vec4(NORMAL,0.)).xyz);
  vec3 bisector=vec3(0.,0.,1.);
  vec3 plane=nview;
  if(broad>.5){
   float inner=smoothstep(.086,.64,abs(nview.z));
   if(sunbreak>.5){
    bool ortho=abs(PROJECTION_MATRIX[3][3])>.5;
    vec3 sight=ortho?vec3(0.,0.,1.):normalize(vec3(-vp.xy,max(.01,-vp.z)));
    bisector=normalize(sight+vec3(0.,0.,1.));
    plane=vec3(nview.xy-2.*dot(nview,bisector)*bisector.xy,dot(nview,sight));
    ang=ang*(.67+.33*inner)-.53*plane.x*plane.y-.25*plane.x;
   }else{
    ang=ang*(.21+.79*inner)-.43*plane.x*plane.y-.17*plane.x;
   }
   float tipRoll=1.-smoothstep(.18,.9,wet);
   float full=inner*smoothstep(.22,.89,wet);
   float baseX=(sunbreak>.5?.268:.198)+.084*tipRoll;
   float baseY=(sunbreak>.5?.243:.163)+.048*tipRoll;
   span.x=mix(baseX,span.x,full);
   span.y=mix(baseY,span.y,full);
  }
  vec2 off=(CUSTOM2.xy-.5)*span;
  vec2 d=mat2(vec2(cos(ang),sin(ang)),vec2(-sin(ang),cos(ang)))*off;
  d*=mix(1.,.62,fringe)*cont;
  vec3 delta=vec3(d,0.);
  if(broad>.5){
   if(sunbreak>.5)delta-=bisector*2.*dot(delta,bisector);
   else delta.xy-=.32*plane.xy*dot(plane.xy,delta.xy);
  }
  vp.xyz+=delta;
  VERTEX=(inverse(MODELVIEW_MATRIX)*vp).xyz;
 }else if(int(CUSTOM3.w+.5)==1){
  wp=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
 }
}
void fragment(){
 int cat=int(k3.w+.5);
 vec4 mark=texture(brush,buv);
 ALPHA=1.0;
 ALPHA_SCISSOR_THRESHOLD=.45;
 ALPHA_ANTIALIASING_EDGE=.34;
 ALPHA_TEXTURE_COORDINATE=buv*vec2(textureSize(brush,0));
 vec3 lit=vec3(1.);
 vec3 amb=vec3(.5);
 if(cat==0){
  float row=k0.w,shadeS=k1.w,cover=k2.z,tags=k2.w;
  float broad=mod(tags,2.);
  float sunbreak=mod(floor(tags*.5),2.);
  float small=smoothstep(.049,.16,max(length(dFdx(buv)),length(dFdy(buv))));
  float area=brushCoverage(min(1.,mark.a*(1.+.92*small))*opac,.38);
  ALPHA=area;
  ALPHA_SCISSOR_THRESHOLD=0.0;
  if(area<=.0001)discard;
  vec3 beam=normalize(sun);
  vec3 n=normalize(wn);
  float facing=dot(n,beam);
  // Density volume, shear, zones, origin/invSize and crownMap are not in the
  // baked cloud records. Use the baked cover/thickness as the optical depth.
  float fog=k3.y*(.37+.63*cover);
  float scatter=exp(-.88*fog);
  float direct=smoothstep(-.56,.90,facing)*exp(-1.43*fog);
  float exposure=.097+.195*scatter+.557*direct+.082*facing;
  float band=clamp(exposure+k0.x,.015,1.)*9.;
  float lev=(floor(band)+smoothstep(.14,.86,fract(band)))/9.;
  float silver=exp(-.65*fog);
  if(broad>.5){
   float rounded=.46+.59*facing;
   if(sunbreak>.5){
    float milk=.095+.15*scatter+.44*direct+.08*facing+.21*exposure;
    float fieldLight=mix(milk,mix(.318,rounded,scatter),.166);
    float reflected=.112+.278*scatter+.018*(1.+facing)+.157*max(0.,-n.y);
    lev=max(reflected,fieldLight-.076+.113*scatter);
    lev+=.088*silver;
    lev=clamp(lev+.34*k0.x,.106,.999);
   }else{
    lev=clamp(mix(.964*exposure+.52*k0.x,rounded,.418)+.022,.056,.992);
   }
  }
  vec3 ink=dye(row,lev);
  if(sunbreak>.5){
   float diffuseLight=(.088+.115*silver)*smoothstep(-.09,.81,beam.y);
   ink=mix(ink,vec3(1.,.961,.901),diffuseLight);
  }
  bool ortho=abs(PROJECTION_MATRIX[3][3])>.5;
  if(!ortho){
   vec3 toCam=wp-CAMERA_POSITION_WORLD;
   float range=length(toCam);
   float depth=smoothstep(3100.,17100.,range);
   float elevation=normalize(toCam).y;
   vec3 ambient=mix(vec3(.34,.51,.63),vec3(.19,.39,.54),smoothstep(.03,.26,elevation));
   if(sunbreak>.5){
    ambient=mix(vec3(.79,.855,.937),vec3(.635,.745,.865),smoothstep(.024,.278,elevation));
    depth*=.69;
    ink=mix(ink,ambient,.88*(1.-smoothstep(.025,.219,elevation)));
    float angle=dot(normalize(toCam),beam);
    float pearl=smoothstep(.043,.283,angle)*smoothstep(.289,.71,lev);
    pearl*=smoothstep(.017,.617,beam.y);
    ink=mix(ink,vec3(1.06,1.012,.943),.746*pearl);
   }
   float haze=.48*smoothstep(11600.,23000.,range)*(1.-smoothstep(.035,.16,elevation));
   ink=mix(ink,ambient,min(.88,depth*(.53-.33*lev)+haze));
  }
  vec3 white=cloudWash9(vec3(.996,.985,.951),.94,0.);
  ink=mix(white,cloudWash9(ink,lev,0.),shadeS);
  float relief=broad>.5?.0818:.132;
  ink+=(mark.r-.5)*relief*shadeS;
  ink=cloudToLinear(ink);
  lit=ink;
  amb=ink*.62;
 }else if(cat==1){
  ALPHA=smoothstep(.037,.737,mark.a);
  vec2 coord=k1.xy;
  vec3 mass=texture(house_atlas,coord*.766).rgb-.5;
  vec3 dash=texture(house_atlas,vec2(coord.y,-coord.x)*2.71+.237).rgb-.5;
  vec3 dry=texture(house_atlas,coord*7.33+.512).rgb-.5;
  vec3 axis=normalize(wn)*(FRONT_FACING?1.:-1.);
  house_paint(mass,dash,dry,k0.rgb,k0.w,axis,k1.z,normalize(sun),
   (mod(k2.w,2.)>.5?1.:0.),distance(wp,CAMERA_POSITION_WORLD),lit,amb);
 }else if(cat==2){
  ALPHA=smoothstep(.037,.737,mark.a);
  float f=dot(normalize(wn),sun);
  float b=.21*smoothstep(-.33,-.094,f)+.49*smoothstep(.035,.384,f)+.3*smoothstep(.371,.834,f);
  vec3 shade=k0.rgb*mix(vec3(.578,.632,.714),vec3(.391,.516,.617),k0.w)+vec3(.032,.058,.085);
  vec3 gold=k0.rgb*vec3(1.12,1.045,.871)+vec3(.042,.027,.01);
  lit=mix(shade,gold,b);
  amb=shade;
 }else if(cat==3){
  ALPHA=smoothstep(.037,.737,mark.a);
  float f=dot(normalize(wn),sun);
  vec3 cool=k0.rgb*vec3(.31,.413,.57)+vec3(.027,.033,.052);
  vec3 warm=k0.rgb*vec3(1.12,1.067,.96)+vec3(.019);
  lit=mix(cool,warm,smoothstep(-.16,.591,f));
  amb=cool;
 }else{
  ALPHA=smoothstep(.037,.737,mark.a);
  float height=k0.x,heart=k0.y,exposed=smoothstep(.3,.95,k0.z);
  vec2 fibre=k1.xy;
  vec3 loc=vec3(k1.z,0.,k1.w);
  vec3 basis=normalize(k2.xyz);
  vec3 strand=normalize(wn);
  vec3 flowD=normalize(k3.xyz);
  float pixel=max(length(dFdx(wp)),length(dFdy(wp)));
  float focus=1.-smoothstep(.045,.155,pixel);
  float root=1.-smoothstep(3.,7.,height);
  float recess=smoothstep(.07,.44,-heart);
  float heartAmt=min(1.,max(0.,heart)*1.3+exposed);
  vec3 albedo=vec3(.613,.626,.636)+vec3(.085,.028,-.032)*heartAmt;
  float grain=vn(fibre*vec2(4.39,.51))-.5;
  float plane=vn(fibre*vec2(.243,.104)+loc.xz*.07)-.5;
  float peel=vn(fibre*vec2(.683,.198)+vec2(.3))-.5;
  float markv=peel*.72+grain*.35+plane*.25;
  float tooth=1.+.266*markv+.244*plane+.154*grain;
  tooth*=1.-.19*recess;
  float cambium=clamp(.53+.44*grain-.27*markv,0.,1.);
  albedo=mix(albedo,vec3(.515,.407,.293),(.39*root+.16)*cambium);
  albedo+=vec3(.067,.018,-.04)*markv+vec3(.043,.019,-.027)*markv*.6;
  float island=vn(fibre*.41+loc.xz*.19)+.17*smoothstep(.04,.74,basis.y)+.21*markv;
  float rim=.04+.49*smoothstep(.6,1.,island)+.14*smoothstep(.04,.74,basis.y);
  albedo*=mix(vec3(.63,.55,.45),vec3(1.),smoothstep(.04,.84,height+.21*markv));
  float moss=(1.-smoothstep(rim-.058,rim+.068,height))*smoothstep(.691,.834,island)*root*(1.-exposed);
  albedo=mix(albedo,vec3(.31,.36,.19)*(.8+.2*markv),.84*moss);
  albedo*=.854+.146*smoothstep(-.13,.521,height);
  albedo*=tooth*(.85+.15*focus);
  vec3 n=normalize(mix(basis,strand,(.358+.055*root)*(1.-exposed+.08)));
  n=normalize(n+flowD*.12*markv);
  float facing=dot(n,sun);
  float facet=stepb(facing+.063*markv);
  facing=mix(facing,facet,.83);
  float skyB=.5+.5*n.y;
  vec3 diffuse=mix(vec3(.45,.48,.52),vec3(1.08,1.03,.95),smoothstep(-.25,.62,facing));
  if(facing<0.)diffuse=mix(vec3(.32,.34,.38),vec3(.62,.6,.55),smoothstep(-.25,0.,facing));
  lit=albedo*diffuse;
  amb=albedo*mix(vec3(.36,.4,.46),vec3(.55,.56,.52),skyB);
 }
 ALBEDO=max(lit-amb,vec3(0.));
 EMISSION=amb;
}
void light(){
 DIFFUSE_LIGHT+=vec3(ATTENUATION);
}
