float fleck(vec2 p){
 vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
 v+=dot(v,v.yzx+19.19);return fract((v.x+v.y)*v.z);
}
float dab(vec2 p){
 vec2 b=floor(p),t=smoothstep(vec2(0.),vec2(1.),fract(p));
 return mix(mix(fleck(b),fleck(b+vec2(1,0)),t.x),mix(fleck(b+vec2(0,1)),fleck(b+1.),t.x),t.y);
}

 vec3 variation(vec3 q){
  vec3 a=fract(q*vec3(.1031,.1073,.0973));
  a+=dot(a,a.yxz+33.33);
  return fract((a.xxy+a.yxx)*a.zyx);
 }

    vec3 weatherCheck(vec2 p){
     vec2 st=p/vec2(1.29,5.47);
     st.y+=.437*floor(st.x);
     vec2 id=floor(st),q=fract(st)-.5;
     vec3 pick=variation(vec3(id,64.31));
     float t=q.y/(.57+.38*pick.y);
     float w=clamp(min(1.2+2.54*t,1.71-3.53*t),0.,1.);
     float crook=.32*max(0.,t-.03)-.64*max(0.,t-.23);
     float side=sign(pick.z-.47);
     float u=q.x-.43*(pick.z-.5)+.12*t+side*crook;
     u+=.017*(dab(p*vec2(2.,5.))-.5);
     float aa=clamp(.48*fwidth(u),.001,.12);
     float r=(.014+.045*pick.y)*w*(.36+.84*dab(p*vec2(.86,1.73)));
     float d=abs(u)-r;
     float twig=abs(u-side*(t+.12)*.36)-.015*w;
     float split=1.-smoothstep(-aa,aa,min(d,max(twig,abs(t-.007)-.13)));
     float lip=(1.-smoothstep(.0,.037*w+aa,d))*(1.-split);
     float hair=1.-smoothstep(.0,.014+aa,abs(u+.091*side+.035*t)-.003*w);
     float keep=w*smoothstep(.24,.58,pick.x)*(1.-smoothstep(.034,.105,aa));
     return keep*vec3(split+.42*hair,lip*sign(u),lip);
    }
    vec3 strokeRelief(vec2 uv){
     return (texture(paintAtlas,uv).rgb*255.-128.)/127.;
    }
   float band(float v){
    float aa=clamp(.52*fwidth(v),.08,.35);
    return floor(v)+smoothstep(.5-aa,.5+aa,fract(v));
   }
   vec3 splitBark(vec2 p){
    vec2 grain=p*vec2(.683,.198);
    grain.x+=.13*dab(grain*.64);
    grain.y+=.39*floor(grain.x);
    vec2 id=floor(grain);
    vec3 pick=variation(vec3(id,107.13));
    vec3 k=variation(vec3(id,13.007));
    vec2 q=fract(grain)-.5;
    q-=.19*(k.yz-.5);
    q.x+=(pick.z-.5)*q.y*.42+.16*max(0.,q.y-k.y*.33);
    q.y+=(k.x-.5)*q.x*.46;
    float reach=.59+.37*pick.y;
    float t=q.y/reach+.5;
    float tip=clamp(min(1.8*t,3.8*(1.-t)),.0,1.);
    float w=(.038+.194*pick.z)*tip;
    float nick=.02*smoothstep(.23,.28,t)*(1.-smoothstep(.45,.50,t));
    float cut=q.x-.38*w;
    float aa=clamp(fwidth(cut)*.52,.003,.157);
    float painted=smoothstep(.021,.11,tip)*smoothstep(.18,.47,pick.x);
    float bare=1.-smoothstep(w-aa,w+aa,abs(cut+nick));
    float split=1.-smoothstep(.03*tip,.06*tip+aa,abs(q.x+w*.88+.061*max(.0,t-.43)));
    float border=1.-smoothstep(.013*tip,.028*tip+aa,abs(q.x+.61*w+.016+nick));
    return painted*vec3(bare*(k.x-.46)*2.1,split*step(k.y,.69),border*(.37+.63*k.z));
   }

void riven_paint(vec3 world, vec3 local, vec3 basis, vec3 tangent, vec3 age, vec2 fibre, float range, out vec3 albedo_out, out vec3 normal_out, out float facing_out, out float sky_out) {
  float h=age.x;
  vec3 n=basis;
    float root=1.-smoothstep(3.,7.,h);
    float exposed=smoothstep(.3,.95,age.z);
    float nearWood=1.-smoothstep(6.,24.,range);
    float pixel=max(length(dFdx(local)),length(dFdy(local)));
    float focus=(1.-smoothstep(22.,73.,range))*(1.-smoothstep(.067,.179,pixel));
    float plane=dab(fibre*vec2(.243,.104)+.07*local.xz);
    vec3 peel=splitBark(fibre);
     vec2 run=fibre;
     run.x+=.27*(dab(fibre*vec2(.75,.28))-.5)+.051*(dab(fibre*vec2(2.3,1.12))-.5);
     vec3 paint=strokeRelief(run/vec2(9.17,20.86));
     vec3 small=strokeRelief(run/vec2(2.47,6.85)+.32);
     float accent=smoothstep(.21,.62,abs(paint.b)+.13*plane);
     paint+=nearWood*(.38+.52*accent)*small;
     vec3 check=weatherCheck(run)*(1.-exposed)*focus;
     peel*=vec3(.67,.32,.42);
     float mark=paint.r+.29*peel.x;
    mark=clamp(mark,-1.23,1.36);
    float recess=smoothstep(.07,.44,-age.y);
    float heart=min(1.,max(0.,age.y)*1.3+exposed);
    vec3 albedo=vec3(.613,.626,.636)+vec3(.085,.028,-.032)*heart;
     float fibreTone=dab(run*vec2(4.39,.51))-.5;
     float tooth=1.+.266*mark+.122*(plane-.5)+.154*fibreTone;
     tooth*=1.-.57*check.x+.078*check.z;
     float cambium=clamp(.53+.44*fibreTone-.27*mark+.49*check.x,0.,1.);
     albedo=mix(albedo,vec3(.515,.407,.293),(.39*root+.16)*cambium);
     albedo+=vec3(.067,.018,-.04)*paint.b+vec3(.043,.019,-.027)*mark;
     float chip=paint.b;
    float closeUp=(1.-smoothstep(.031,.151,pixel))*(.29+.71*focus);
    tooth*=1.-closeUp*(.169*peel.y+.141*peel.z);
    albedo*=tooth*(1.-.19*recess);
    // Accumulate lichen on ledges in a few connected patches.
    float ledge=smoothstep(.04,.74,basis.y);
    float spread=dab(local.xz*.268+local.y*.215);
     float island=.73*spread+.17*ledge+.21*paint.g+.15*paint.b+.13*mark;
     float rim=.04+.49*smoothstep(.6,1.,island)+.14*ledge;
     albedo*=mix(vec3(.63,.55,.45),vec3(1.),smoothstep(.04,.84,h+.21*mark));
    float moss=(1.-smoothstep(rim-.058,rim+.068,h))*smoothstep(.691,.834,island)*root*(1.-exposed);
    albedo=mix(albedo,meadowInk(.36+.064*mark),.84*moss);
    albedo*=.854+.146*smoothstep(-.13,.521,h);
    vec3 crossGrain=cross(n,tangent);
     float bevel=.153*peel.x+.33*paint.g+.62*check.y;
     vec3 fold=tangent-dot(n,tangent)*n;
     n=normalize(n+fold*.28*paint.b);
    float split=sin(3.7*fibre.x+.61*fibre.y)+.39*sin(8.5*fibre.x-1.78*fibre.y);
    vec3 cleft=normalize(n+(.62*(smoothstep(-.16,.16,split)-.5)+.21*chip)*tangent);
    n=mix(n,cleft,exposed*focus);
    bevel+=closeUp*(.441*peel.y-.372*peel.z);
    n=normalize(n+bevel*crossGrain);
    float facing=dot(n,sun);
     float key=facing+.063*mark;
     facing=mix(facing,.25*band(4.*key),.83);
    float skyView=.5+.5*n.y;
    skyView=mix(skyView,.2*band(5.*skyView),.46);
  albedo_out=albedo;
  normal_out=n;
  facing_out=facing;
  sky_out=skyView;
}
