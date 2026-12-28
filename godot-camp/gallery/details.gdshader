shader_type spatial;
render_mode cull_disabled,ambient_light_disabled,specular_disabled,alpha_to_coverage;
uniform vec3 sun;
uniform float moment;
uniform sampler2D swatches : filter_linear, repeat_disable;
uniform sampler2D brush : filter_linear_mipmap, repeat_disable;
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
void vertex(){
 wp=VERTEX;
 wn=normalize((MODEL_MATRIX*vec4(NORMAL,0.)).xyz);
 buv=UV;
 k0=CUSTOM0;k1=CUSTOM1;k2=CUSTOM2;k3=CUSTOM3;
 opac=0.;
 if(int(CUSTOM3.w+.5)==0){
  wp=(MODEL_MATRIX*vec4(VERTEX,1.)).xyz;
  float wet=clamp((1.-CUSTOM0.y)*1.35,0.,1.)*CUSTOM2.z;
  float fringe=smoothstep(0.,.14,CUSTOM0.z);
  float broad=mod(CUSTOM2.w,2.);
  float cont;
  if(broad>.5){
   opac=smoothstep(0.,.095,wet)*smoothstep(.02,.15,CUSTOM2.z);
   cont=smoothstep(0.,.105,wet)*(.87+.13*wet);
  }else{
   opac=smoothstep(0.,.45,wet)*smoothstep(.02,.15,CUSTOM2.z);
   cont=pow(max(wet,.001),.76);
  }
  vec2 span=CUSTOM1.xy;
  float ang=CUSTOM1.z;
  vec4 vp=MODELVIEW_MATRIX*vec4(VERTEX,1.);
  vec3 nview=normalize((MODELVIEW_MATRIX*vec4(NORMAL,0.)).xyz);
  vec2 off=(CUSTOM2.xy-.5)*span;
  vec2 d=mat2(vec2(cos(ang),sin(ang)),vec2(-sin(ang),cos(ang)))*off;
  d*=mix(1.,.62,fringe)*cont;
  if(broad>.5){
   float inner=smoothstep(.086,.64,abs(nview.z));
   d*=mix(.55,1.,inner);
   d-=.32*nview.xy*dot(nview.xy,d);
  }
  vp.xyz+=vec3(d,0.);
  VERTEX=(inverse(MODELVIEW_MATRIX)*vp).xyz;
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
  if(mark.a*opac<.38)discard;
  float scatter=k0.z,row=k0.w,shadeS=k1.w,cover=k2.z,tags=k2.w;
  float broad=mod(tags,2.);
  float sunbreak=mod(floor(tags*.5),2.);
  vec3 n=normalize(wn);
  float facing=dot(n,sun);
  float direct=smoothstep(-.56,.90,facing);
  float exposure=.097+.195*scatter+.557*direct+.082*facing;
  float band=clamp(exposure+k0.x,.015,1.)*9.;
  float lev=(floor(band)+smoothstep(.14,.86,fract(band)))/9.;
  if(broad>.5){
   lev=clamp(mix(.964*exposure+.52*k0.x,.46+.59*facing,.418)+.022,.056,.992);
   if(sunbreak>.5){
    float milk=.095+.15*exp(-.88*k3.y)+.44*direct+.08*facing+.21*exposure;
    lev=clamp(max(.33+.18*exp(-.65*k3.y),milk*.72),.106,.999);
   }
  }
  vec3 ink=dye(row,lev);
  ink=mix(vec3(.996,.985,.951),ink,shadeS);
  float relief=broad>.5?.0818:.132;
  ink+=(mark.r-.5)*relief*shadeS;
  lit=ink;
  amb=ink*.62;
 }else if(cat==1){
  ALPHA=smoothstep(.037,.737,mark.a);
  int midx=int(k0.w+.5);
  vec2 q=k1.xy;
  float m=vn(q*3.7+vec2(.13,.27));
  float d=vn(q*13.1+vec2(.71,.42));
  float gr=vn(q*37.+.512);
  float v=(m-.5)*.74+(d-.5)*.29+(gr-.5)*.124;
  float grain=(gr-.5)*.66+(d-.5)*.21;
  float temp=(m-.5)+.36*(d-.5);
  float bristle=(m-.5)+.32*(d-.5)+.117*(gr-.5);
  vec3 axis=normalize(wn)*(FRONT_FACING?1.:-1.);
  float f=dot(axis,sun);
  float k=.72;
  if(midx==0)k=.662;
  else if(midx==1)k=.98;
  else if(midx==10)k=.86;
  else if(midx==6)k=1.16;
  else if(midx==7)k=.61;
  vec3 warm=vec3(.133,.043,-.123);
  if(midx==1)warm=vec3(.195,.071,-.081);
  else if(midx==6)warm=vec3(.141,.083,-.034);
  vec3 pig=clamp(k0.rgb*(1.+k*.51*v)+(temp*warm+.071*v)*k,.01,1.);
  float reach=clamp(sun.y*1.07,0.,1.);
  float lean=clamp(.5+.5*axis.y,0.,1.);
  float openv=clamp(k1.z+v*.06,.257,1.);
  float beamTone=f+.097*bristle+.142*v;
  float band=.358*smoothstep(-.05,.068,beamTone)+.35*smoothstep(.218,.366,beamTone)+.292*smoothstep(.483,.656,beamTone);
  float exposed=band;
  vec3 zenith=(pig*vec3(.464,.555,.708)+vec3(.032,.061,.106))*(.54+.74*lean);
  vec3 honey=(pig*vec3(.263,.187,.095)+vec3(.061,.039,.021))*(.61+.4*reach)*(1.-.81*lean);
  vec3 shade=(zenith+honey)*(.892+.111*max(f,0.));
  vec3 lightc=pig*vec3(1.093,1.019,.907)+vec3(.067,.048,.027);
  if(midx==1){
   shade*=vec3(.842,.709,.791);
   lightc=lightc*vec3(.894,.826,.881)+vec3(.009,.008,.015);
   exposed*=.638+.34*smoothstep(.52,.949,beamTone);
  }
  if(midx==10){
   shade=shade*vec3(.881,.852,.991)+vec3(.009,.003,.009);
   lightc=lightc*vec3(1.074,.912,.946)+vec3(.042,.009,.008);
   exposed*=.49+.45*smoothstep(.37,.97,beamTone);
  }
  if(midx==2)shade*=vec3(.964,.904,.961);
  if(midx==6)shade*=vec3(.697,.791,.741);
  if(midx==7)shade*=vec3(.83,.89,.934);
  if(midx==5)lightc=mix(lightc,vec3(.638,.736,.783),smoothstep(.355,.98,grain*1.82+f*.6)*.65);
  if(mod(k2.w,2.)>.5){
   vec3 bounce=mix(vec3(1.,.721,.377),vec3(.56,.74,.92),smoothstep(.04,.89,lean));
   float soft=smoothstep(.05,.86,openv);
   shade+=bounce*(.012+.207*pig)*soft;
   if(midx==0||midx==3){
    float stone=smoothstep(-.23,.27,bristle+.32*(m-.5));
    vec3 mortar=mix(vec3(.35,.519,.671),vec3(.918,.847,.683),.19+.59*stone);
    shade=mix(shade,mortar,.245);
    shade+=vec3(.108,.086,.044)*(.46+.54*stone)*soft;
    lightc=mix(lightc,vec3(1.,.918,.714),.297);
   }
   if(midx==1){
    shade=mix(shade,vec3(.44,.163,.213)+.24*pig,.41);
    lightc=lightc*vec3(1.134,1.094,.971)+vec3(.04,.031,.025);
    exposed=mix(exposed,band,.44);
   }
   openv=mix(openv,sqrt(openv),.26);
  }
  lit=mix(shade,lightc,clamp(exposed,0.,1.))*openv*(1.+.057*grain);
  amb=shade*openv;
  lit=mix(lit,k0.rgb,.15);
  amb=mix(amb,k0.rgb,.17);
  lit=lit*.85+vec3(.078,.076,.082);
  amb=amb*.83+vec3(.082,.078,.09);
  if(midx==1){
   lit=mix(vec3(dot(lit,vec3(.2126,.7152,.0722))),lit,.78);
   amb=mix(vec3(dot(amb,vec3(.2126,.7152,.0722))),amb,.78);
  }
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
