import * as T from 'three'
import {coverageGLSL,brushEdges} from './coverage.js'
import {brushes,rivenStrokes,barkPaintGLSL} from './bark-strokes.js'
import {light,lightGLSL,shadowGLSL,washGLSL} from '../lighting/light.js'
import {dabGLSL} from './grain.js'
import {valleyDiffuseGLSL} from '../lighting/valley-diffuse.js'
import {valleyLight} from './valley.js'

export function rivenWood(variant,site,tips=false){
 const hero=variant==='hero'
 return new T.ShaderMaterial({
  ...(tips?brushEdges:{}),defines:{...(tips?{DRY_TIPS:1}:{}),...(hero?{RIVEN_STROKES:1}:{})},side:T.DoubleSide,
  uniforms:{...light,...(tips?{brushSamples:{value:0}}:{}),ink:{value:brushes()},mistAmount:{value:site?1:0},
   ...(hero?{paintAtlas:{value:rivenStrokes()}}:{})},
  vertexShader:`
   #if defined(ROOT_BED) && defined(SUN_FILTER)
    uniform vec3 sky,beam;
    ${washGLSL}
    ${shadowGLSL}
    ${valleyLight}
    attribute vec4 soilA,soilB;
    varying vec3 groundLight;
    vec3 reflectGround(vec4 probe){
     vec3 up=vec3(0.,1.,0.);
     float shadow=shadowAt(probe.xyz,0.,receiverSlope(up));
     float sunlight=opening(probe.xyz)*max(0.,beam.y)*(1.-shadow);
     vec3 soil=mix(vec3(.35,.246,.173),meadowInk(probe.w),smoothstep(-.43,.28,probe.w));
     return soil*(sunAmbient+sunKey*sunlight);
    }
   #endif
   attribute vec3 wood,growth,flow;
   #ifdef DRY_TIPS
    attribute vec3 origin,U,V;
    attribute vec4 splash;
    varying vec3 edge;
   #endif
   varying vec3 drag,sideways,tangent;
   varying vec3 world,axis,form,age,local;
   varying vec2 fibre;
   void main(){
    axis=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    form=normalize((vec4(normalMatrix*growth,0.)*viewMatrix).xyz);
    #ifdef DRY_TIPS
     float tile=floor(splash.z+.5);
     edge=vec3((vec2(mod(tile,4.),3.-floor(tile*.25))+uv)*.25,splash.w);
     vec3 delta=U*position.x+V*position.y;
     local=origin+delta;
     vec3 side=cross(flow,growth);
     fibre=splash.xy+vec2(dot(delta,side),dot(delta,flow));
     world=(modelMatrix*vec4(origin+delta,1.)).xyz;
    #else
     world=(modelMatrix*vec4(position,1.)).xyz;
     fibre=uv;local=position;
    #endif
    age=wood;
    #if defined(ROOT_BED) && defined(SUN_FILTER)
     groundLight=wood.x<7.?mix(reflectGround(soilA),reflectGround(soilB),.49):vec3(0.);
    #endif
    drag=flow;sideways=growth;
    tangent=normalize((modelMatrix*vec4(flow,0.)).xyz);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${dabGLSL}
   ${valleyLight}
   ${barkPaintGLSL}
   varying vec3 tangent;
   #ifdef DRY_TIPS
    ${coverageGLSL}
    varying vec3 edge;
   #endif
   varying vec3 world,axis,form,age,local;
   varying vec2 fibre;
   uniform float mistAmount;
   #ifdef RIVEN_STROKES
    uniform sampler2D paintAtlas;
    // Checks follow arc length down a root. One long tapered opening
    // forks at a torn lip. Vary the interval and leave some boards whole.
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
     return (texture2D(paintAtlas,uv).rgb*255.-128.)/127.;
    }
   #endif
   ${valleyDiffuseGLSL}
   // Widen only the boundary of a value group when seen edge-on.
   float band(float v){
    float aa=clamp(.52*fwidth(v),.08,.35);
    return floor(v)+smoothstep(.5-aa,.5+aa,fract(v));
   }
   // Pull an opaque brush along the measured length of a board. The
   // slanted tip, dry edge and short return all use the same pigment.
   float pull(vec2 p,float tilt,float size,float weight){
    vec2 path=vec2(p.x+p.y*tilt,p.y)/vec2(1.,2.71)/size;
    vec2 a=fwidth(path);
    float detail=max(a.x,a.y);
    if(detail>=.31||weight<=0.)return 0.;
    vec3 key=variation(vec3(floor(path),17.));
    vec2 q=fract(path)-.5;
    q-=(key.yz-.5)*.214;
    q.x+=q.y*(key.z-.5)*.57;
    q*=vec2(1.34+1.46*key.y,1.+.31*key.z);
    vec2 cell=vec2(floor(4.*key.z),floor(3.*key.x)+1.);
    vec2 coord=(cell+clamp(q.yx+.5,.009,.991))*.25;
    float level=log2(max(.001,detail*float(textureSize(ink,0).x)*.31));
    float tip=textureLod(ink,coord,level).a;
    float mask=smoothstep(.326,.642,tip)*(1.-smoothstep(.425,.493,max(abs(q.x),abs(q.y))));
    return weight*(key.x-.5)*2.*mask*(1.-smoothstep(.134,.31,detail));
   }
   // A tapered, angular cut. Leave a clean stretch of wood between
   // adjacent marks. Shade only the short torn lip at the head.
   vec2 axe(vec2 p,float aa){
    vec2 st=p*vec2(.549,.396);
    vec2 q=fract(st)-.5,cell=floor(st);
    float r=fleck(cell-9.46),k=fleck(cell+13.96);
    q-=.36*vec2(r-.5,k-.5);
    float t=q.y/(.29+.37*k);
    float off=q.x+.23*(k-.5)*t+.18*max(0.,t-.147)*sign(.42-r);
    float size=1.-smoothstep(-.29,.53,t);
    float w=(.011+.047*r)*size;
    float range=smoothstep(-.45,-.398,t-.019*off)*(1.-smoothstep(.41,.467,t));
    float m=range*smoothstep(.386,.634,fleck(cell+.63));
    return m*vec2(1.-smoothstep(w-aa,w+aa,abs(off)),(1.-smoothstep(.008,.028+aa,abs(off+w+.013)))*size);
   }
   // A plane of bark with a tapered foot and a ragged crown. The
   // neighbouring sliver interrupts its edge, leaving the long side quiet.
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
   void main(){
    float coverage=1.;
    #ifdef DRY_TIPS
     vec4 tip=texture2D(ink,edge.xy);
     coverage=brushCoverage(tip.a,.461);
    #endif
    float h=age.x;
    vec3 basis=normalize(form),strand=normalize(axis);
    float range=length(world-cameraPosition);
    float root=1.-smoothstep(3.,7.,h);
    float exposed=smoothstep(.3,.95,age.z);
    float nearWood=isOrthographic?0.:1.-smoothstep(6.,24.,range);
    float pixel=max(length(dFdx(local)),length(dFdy(local)));
    float focus=(1.-smoothstep(22.,73.,range))*(1.-smoothstep(.067,.179,pixel));
    float plane=dab(fibre*vec2(.243,.104)+.07*local.xz);
    vec3 peel=splitBark(fibre);
    #ifdef RIVEN_STROKES
     // The wide strokes establish a plane, both in pigment and in slope.
     // Only break their ends into shorter strokes near the viewer.
     vec2 run=fibre;
     run.x+=.27*(dab(fibre*vec2(.75,.28))-.5)+.051*(dab(fibre*vec2(2.3,1.12))-.5);
     vec3 paint=strokeRelief(run/vec2(9.17,20.86));
     vec3 small=strokeRelief(run/vec2(2.47,6.85)+.32);
     float accent=smoothstep(.21,.62,abs(paint.b)+.13*plane);
     paint+=nearWood*(.38+.52*accent)*small;
     vec3 check=weatherCheck(run)*(1.-exposed)*focus;
     peel*=vec3(.67,.32,.42);
     float mark=paint.r+.29*peel.x;
    #else
     vec3 stem=normalize(drag),side=cross(stem,sideways);
     side=normalize(length(side)<.01?cross(stem,abs(stem.y)<.74?vec3(0.,1.,0.):vec3(1.,0.,0.)):side);
     vec3 back=cross(side,stem);
     vec4 big=bristles(.412*local,stem,side,back,1.44,.93,pixel*.412);
     float cut=pull(fibre,.033,1.69,1.);
     float chip=pull(fibre+vec2(2.1,3.74),-.19,.778,1.);
     float edgePaint=smoothstep(.418,.65,plane);
     float mark=big.x*.831+cut*.789+chip*(.387+.413*edgePaint+.287*focus);
     float flick=pull(fibre+vec2(.5,-3.2),.44,.381,nearWood);
     mark+=flick*.646*edgePaint+.76*peel.x;
     mark+=.298*big.x+.337*cut+.371*chip+.28*peel.x;
    #endif
    mark=clamp(mark,-1.23,1.36);
    #ifdef DRY_TIPS
     mark=.72*mark+.42*edge.z;
    #endif
    // Pigment belongs to the surface. Paint and fissures change its
    // reflectance, independently of the camera, the time and the sun.
    float recess=smoothstep(.07,.44,-age.y);
    float heart=min(1.,max(0.,age.y)*1.3+exposed);
    vec3 albedo=vec3(.613,.626,.636)+vec3(.085,.028,-.032)*heart;
    #ifdef RIVEN_STROKES
     float fibreTone=dab(run*vec2(4.39,.51))-.5;
     float tooth=1.+.266*mark+.122*(plane-.5)+.154*fibreTone;
     tooth*=1.-.57*check.x+.078*check.z;
     float cambium=clamp(.53+.44*fibreTone-.27*mark+.49*check.x,0.,1.);
     albedo=mix(albedo,vec3(.515,.407,.293),(.39*root+.16)*cambium);
     albedo+=vec3(.067,.018,-.04)*paint.b+vec3(.043,.019,-.027)*mark;
     float chip=paint.b;
    #else
     float aa=min(.06,.24*length(fwidth(fibre)))+.002;
     vec2 nick=nearWood>0.?axe(fibre,aa):vec2(0.);
     float tooth=1.+.173*mark+.142*(plane-.5);
     tooth*=1.+nearWood*(.13*nick.y-.256*nick.x);
    #endif
    float closeUp=(1.-smoothstep(.031,.151,pixel))*(.29+.71*focus);
    tooth*=1.-closeUp*(.169*peel.y+.141*peel.z);
    albedo*=tooth*(1.-.19*recess);
    // Accumulate lichen on ledges in a few connected patches.
    float ledge=smoothstep(.04,.74,basis.y);
    float spread=dab(local.xz*.268+local.y*.215);
    #ifdef RIVEN_STROKES
     float island=.73*spread+.17*ledge+.21*paint.g+.15*paint.b+.13*mark;
     float rim=.04+.49*smoothstep(.6,1.,island)+.14*ledge;
     albedo*=mix(vec3(.63,.55,.45),vec3(1.),smoothstep(.04,.84,h+.21*mark));
    #else
     float island=spread+.203*ledge+.252*big.y+.16*cut+.139*chip;
     float rim=(.23+1.36*smoothstep(.61,.942,island)+.561*ledge+.389*mark)*.32;
    #endif
    float moss=(1.-smoothstep(rim-.058,rim+.068,h))*smoothstep(.691,.834,island)*root*(1.-exposed);
    albedo=mix(albedo,meadowInk(.36+.064*mark),.84*moss);
    albedo*=.854+.146*smoothstep(-.13,.521,h);
    #ifdef INSPECT_ALBEDO
     gl_FragColor=vec4(albedo,coverage);
     return;
    #endif
    // Calculate the directional response only after laying in the pigment.
    vec3 surface=normalize(cross(dFdx(world),dFdy(world)));
    surface*=dot(surface,basis)<0.?-1.:1.;
    vec3 n=normalize(mix(basis,strand,(.358+.055*root)*(1.-exposed)));
    #ifdef RIVEN_STROKES
     // Let a sheared plane turn as a unit. Keep the narrow ridge bevel
     // interpolated, so the topology of the cap and the quads stays hidden.
     float ridge=smoothstep(.019,.18,1.-dot(basis,strand));
     n=normalize(mix(n,strand,(.32+.25*root)*(1.-exposed)*ridge));
    #else
     n=normalize(mix(n,surface,.065*(1.-exposed)));
    #endif
    // A tapered stroke turns the wood surface across its grain. This
    // change in slope moves the highlight when the beam crosses the cut.
    vec3 crossGrain=cross(n,tangent);
    #ifdef RIVEN_STROKES
     float bevel=.153*peel.x+.33*paint.g+.62*check.y;
     vec3 fold=tangent-dot(n,tangent)*n;
     n=normalize(n+fold*.28*paint.b);
    #else
     float paring=pull(fibre+vec2(1.37,3.29),.17,.617,nearWood);
     float bevel=.261*peel.x+.16*cut+.21*chip+.19*flick;
     bevel+=.244*paring+nearWood*.176*chip+nearWood*(.48*nick.y-.56*nick.x);
    #endif
    // Shade the split across its layers, independently of cap diagonals.
    float split=sin(3.7*fibre.x+.61*fibre.y)+.39*sin(8.5*fibre.x-1.78*fibre.y);
    vec3 cleft=normalize(n+(.62*(smoothstep(-.16,.16,split)-.5)+.21*chip)*tangent);
    n=mix(n,cleft,exposed*focus);
    bevel+=closeUp*(.441*peel.y-.372*peel.z);
    #ifdef DRY_TIPS
     bevel+=.28*edge.z;
    #endif
    n=normalize(n+bevel*crossGrain);
    float facing=dot(n,beam);
    #ifdef RIVEN_STROKES
     float key=facing+.063*mark;
     facing=mix(facing,.25*band(4.*key),.83);
    #else
     float key=facing+.047*mark;
     facing=mix(facing,band(key*5.63)/5.63,.62);
    #endif
    #ifdef SUN_FILTER
     float covered=shadowAt(world+basis*.052,0.,receiverSlope(surface));
    #else
     float covered=shadowAt(world+basis*.052);
    #endif
    float site=isOrthographic?0.:mistAmount;
    float skyLight=opening(world);
    float skyView=.5+.5*n.y;
    skyView=mix(skyView,.2*band(5.*skyView),.46);
    #ifdef RIVEN_STROKES
     // A reverse-facing plane already occludes its own sun. Avoid
     // projecting depth-map texels down the dark side of a buttress.
     #ifdef SUN_FILTER
      float horizon=min(dot(surface,beam),dot(basis,beam));
      float incidence=mix(dot(n,beam),horizon,.56);
      covered=mix(1.,covered,smoothstep(-.04,.18,incidence));
     #endif
     // Break up only the penumbra. The shadow map still selects the
     // dark group and the beam still decides which planes face the sun.
     float penumbra=covered*(1.-covered);
     covered=mix(covered,.5*band(2.*covered-1.71*mark*penumbra),.62);
     float rough=.76;
    #else
     float rough=.48;
    #endif
    vec3 pigment=valleyDiffuse(albedo,facing,skyView,h,rough,meadowInk(.36),skyLight,covered);
    if(lampCount>0) pigment+=nearby(world,n)*.36;
    gl_FragColor=vec4(mix(pigment,valleyAir(pigment,world),site),coverage);
   }`
 })
}
