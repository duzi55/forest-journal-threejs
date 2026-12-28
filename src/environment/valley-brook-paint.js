import * as T from 'three'
import {reflectionsGLSL} from '../materials/creek-reflections.js'
import {light,lightGLSL} from '../lighting/light.js'
import {slatePaint} from '../materials/slate.js'

const wetPigment=`
 ${lightGLSL}
 uniform sampler2D brush;
 varying vec3 world,local;
 float band(float threshold,float level,float edge){
  float width=clamp(fwidth(level)*.58,edge,.11);
  return smoothstep(threshold-width,threshold+width,level);
 }
 vec3 waterLight(vec3 pigment,vec3 normal,float sun,float blocked){
  vec3 lit=wash(pigment,sun,0.);
  lit*=1.-vec3(.41,.34,.23)*blocked*(.46+.54*sky.x);
  float farBank=smoothstep(32.,119.,length(world-cameraPosition));
  vec3 mist=mix(vec3(.12,.2,.29),vec3(.68,.76,.835),sky.x);
  vec3 rgb=sRGBTransferEOTF(vec4(mix(lit,mist,.53*farBank),1.)).rgb;
  if(lampCount>0)rgb+=nearby(world,normal)*(.14+.93*rgb);
  return rgb;
 }
`

export function shalePaint(){return slatePaint(true)}

export function brookPaint({ink,field,span,length,sample,t,brush}){
 return new T.ShaderMaterial({
  side:T.DoubleSide,transparent:!sample,forceSinglePass:true,
  defines:{...(sample?{BROOK_SWATCH:1}:{}),...(brush?{BROOK_ATLAS:1}:{})},
  uniforms:{...light,t,brush:{value:ink},ink:{value:field},
   fieldScale:{value:new T.Vector2(1/span,1/length)},...(brush?{paintAtlas:{value:brush}}:{})},
  vertexShader:`
   uniform float t;
   attribute float fall;
   attribute vec4 section;
   varying vec3 world,local;
   varying vec4 bank;
   varying vec3 river;
   varying vec3 axis,across,along;
   void main(){
    float amplitude=smoothstep(.005,.21,section.w)*(.004+.018*fall);
    float phase=uv.y-t*.63;
    float ripple=.72*sin(phase*5.4+4.5*uv.x)+.44*sin(phase*9.7-10.2*uv.x);
    local=position;
    local.y+=ripple*amplitude;
    world=(modelMatrix*vec4(local,1.)).xyz;
    bank=section;
    river=vec3(uv,fall);
    axis=normalize((vec4(normalMatrix*vec3(0.,1.,fall),0.)*viewMatrix).xyz);
    across=normalize(modelMatrix[0].xyz);
    along=normalize(modelMatrix[2].xyz);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${wetPigment}
   uniform float t;
   uniform sampler2D ink;
   uniform vec2 fieldScale;
   varying vec4 bank;
   varying vec3 river;
   varying vec3 axis,across,along;

   #ifdef BROOK_ATLAS
    uniform sampler2D paintAtlas;
    ${reflectionsGLSL}
   #endif

   void main(){
    vec4 stones=texture2D(ink,bank.xy);
    float rim=.80*stones.r-.18;
    float lee=stones.g;
    float rapid=smoothstep(.025,.093,river.z);
    float low=smoothstep(.013,.27,bank.w);
    float edge=smoothstep(.48,1.,abs(river.x));
    float x=river.x;
    float drift=river.y-t*.62;
    vec4 pool=texture2D(brush,local.xz*vec2(.052,.096));
    vec4 under=texture2D(brush,vec2(drift*.149,x*.327)+.034*pool.gg);
    vec2 stream=vec2(drift*.322,x*.81)+vec2(.034,.053)*(under.ga-.5);
    vec4 smear=texture2D(brush,stream);
    vec2 crest=vec2(x*.53,drift*.31)+.019*(smear.gg-.5);
    vec4 ripples=texture2D(brush,crest);
    vec4 chips=texture2D(brush,crest*vec2(2.16,2.51)+.037*under.rg);
    float detail=1.-smoothstep(.08,.63,fwidth(drift)+fwidth(x));
    float drag=.28*(under.r-.5)+.22*(smear.a-.5)+.113*(chips.r-.5);
    float coarse=.74*under.g+.26*smear.g;
    float moving=.75*smear.g+.25*chips.g;

    // Silver light grazes the stream. The same patches seen from above
    // show the cooler, deeper wash of the stream bed.
    vec3 eye=isOrthographic?vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z):normalize(cameraPosition-world);
    vec3 n=normalize(axis+(.19+.32*lee+.17*rapid)*
       (across*(smear.g-.5)+along*(ripples.g-.5)));
    float up=clamp(dot(eye,n),.0,1.);
    float face=dot(n,beam);
    float blocked=shadowAt(world+.045*axis);
    float clearSky=sunThrough(world);
    float sun=smoothstep(-.04,.91,face)*(1.-blocked)*clearSky;
    float open=1.-smoothstep(.15,.76,up);
    vec3 ray=reflect(-eye,n);
    float glimmer=pow(max(.0,dot(ray,beam)),8.)*sun;
    float lightPatch=.49*pool.g+.361*coarse+.149*ripples.g+.33*drag;
    float value=lightPatch+.082*(face-.68)*clearSky+.113*open+.132*glimmer-.159*edge;
    vec3 paint=mix(vec3(.105,.215,.242),vec3(.249,.315,.382),band(.296,value,.029));
    paint=mix(paint,vec3(.379,.445,.525),band(.453,value,.029));
    paint=mix(paint,vec3(.513,.586,.672),band(.562,value,.036));
    paint=mix(paint,vec3(.642,.692,.758),band(.67,value,.033));
    paint=mix(paint,vec3(.751,.795,.851),band(.787,value,.042));
    paint+=drag*.275;
    float bottom=(1.-open)*(.18+.34*(1.-low));
    paint=mix(paint,vec3(.207,.332,.384)+.28*coarse+.4*drag,bottom);
    paint*=.84+.16*low;
    #ifndef BROOK_SWATCH
     float lip=smoothstep(.006,.102,bank.w+.079*drag);
     paint=mix(vec3(.199,.246,.276)+.18*drag,paint,.43+.57*lip);
    #endif

    // Trace two lengths along the local reflected ray. A short stone
    // only reflects at the waterline; high, distant rocks reach further.
    vec2 planeRay=vec2(dot(ray,across),dot(ray,along));
    vec2 dir=vec2(planeRay.x-planeRay.y*bank.z,planeRay.y)*fieldScale/max(.29,ray.y);
    vec4 nearRock=texture2D(ink,bank.xy+dir*(.107+.069*drag));
    vec4 farRock=texture2D(ink,bank.xy+dir*(.372+.27*drag));
    float dark=max(nearRock.a*smoothstep(.014,.17,nearRock.b),
                   farRock.a*smoothstep(.17,.51,farRock.b));
    dark=max(dark*open,1.-smoothstep(.0,.155,rim));
    paint=mix(paint,vec3(.142,.195,.236)+.23*drag,.76*dark);
    // Thin interrupted strokes, rather than an outline around every rock.
    float pulse=.53*moving+.28*smear.r+.19*chips.a;
    float washRing=1.-smoothstep(.011,.061,abs(rim-.061-.05*(moving-.5)));
    float spur=band(.519,.71*pulse+.29*ripples.g,.061)*washRing;
    float churn=.28*rapid+.42*lee;
    float spume=band(.87,.57*pulse+.22*ripples.b+.24*smear.a+.161*chips.b+churn,.052);
    float skip=band(.634,under.a+.166*drag,.043);
    float edgePaint=band(.659,ripples.b+.37*chips.b+.31*drag,.069);
    #ifdef BROOK_ATLAS
     float dry=dab(vec2(x*6.5+pool.g*.32,drift*7.4),.88);
     spume*=.67+.33*dry;
    #endif
    float flash=.54*skip*edgePaint*(.66+.34*open);
    #ifdef BROOK_ATLAS
     // The same broken brush as the camp stream. The smaller grain
     // follows the current, longer dabs break up the silver sky reflection.
     vec2 sweep=vec2(local.x+.24*coarse,local.z+.044*smear.r);
     float sheen=dab(sweep*vec2(1.52,3.64)+vec2(.061*t,-1.26*t),.249);
     float blink=dab(sweep*vec2(2.211,5.74)+vec2(.142*t,-2.03*t),.062);
     paint=mix(paint,vec3(.759,.869,.856),.49*sheen*band(.465,value,.068)*sun);
     float catchLight=1.-.81*smoothstep(24.,38.,distance(cameraPosition,world));
     paint=mix(paint,vec3(.965,.975,.909),(.43+.406*clearSky)*blink*band(.492,value,.079)*detail*catchLight);
    #endif
    float foam=max(spur,max(spume,flash));
    paint=mix(paint,vec3(.82,.92,.926),.816*foam);
    paint=mix(paint,vec3(.973,.989,.991),.68*band(.78,foam*.68+chips.b*.42,.06)*detail);
    #ifdef BROOK_SWATCH
     vec4 fringe=texture2D(brush,vec2(river.y*.34,x*1.29));
     float fade=max(abs(x)-.89,(abs(local.z)-4.05)*.55);
     float bristle=.53*(fringe.a-.5)+.77*(fringe.g-.5)+.31*(fringe.r-.5);
     if(fade>.09+bristle*.47)discard;
     paint=mix(paint,vec3(.833,.881,.892),.66*smoothstep(-.17,.34,fade));
    #endif
    float farWash=smoothstep(26.,48.,distance(world,cameraPosition));
    paint=mix(paint,vec3(.468,.522,.61),.206*(1.-farWash));
    paint=mix(paint,vec3(.641,.725,.783),.502*farWash);
    #ifdef SUN_FILTER
     // Cool reflected sky remains under clouds. Only the glints and the
     // light on shallow gravel take their warmth from direct sunlight.
     paint+=vec3(.119,.083,.049)*(1.-farWash)*(1.-.84*dark)*open;
     paint*=mix(vec3(.961,.976,1.),mix(vec3(1.),sunKey,.203),sun*sky.x);
    #endif
    // Reveal the immersed shoulder through a narrow window in the
    // silver wash. The actual submerged triangles supply the silhouette.
    float alpha=1.;
    #ifndef BROOK_SWATCH
     float toe=1.-smoothstep(.036,.245,rim+.071*drag);
     float refractDepth=texture2D(ink,bank.xy-dir*.107).a;
     float shallows=max(.67*toe,refractDepth)*low;
     paint=mix(paint,vec3(.121,.249,.302)+.21*drag,.43*shallows*(1.-foam));
     alpha-=.65*shallows*(1.-foam)*(.72+.28*up);
    #endif
    gl_FragColor=vec4(waterLight(paint,n,sun,blocked*.84),alpha);
    #include <colorspace_fragment>
   }`
 })
}
