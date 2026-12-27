import * as T from 'three'
import {scene,texture,r,resetSeed,TAU} from '../materials/batches.js'
import {brushEdges,coverageGLSL,strokeFadeGLSL} from '../materials/coverage.js'
import {grainGLSL,harvestGLSL} from '../materials/grain.js'
import {light,lightGLSL} from '../lighting/light.js'
import {wind,clock,breeze,gust} from './wind.js'
const {sin,cos}=Math
const smooth=T.MathUtils.smoothstep

// Resolve the dry-brush marks in planting space. World-space wind and sunlight
// are shared with the rest of the gallery and stay independent of the camera.
export function meadowPaint(earHeight,field=false){
 resetSeed(278)
 const ink=texture(1024,(c,n)=>{
  c.fillStyle='#808080';c.fillRect(0,0,n,n)
  for(let j=0;j<16500;j++){
   const x=r(0,n),y=r(0,n),w=r(1,9)*(j<4200?2:1),l=r(8,85)*(j<4200?1.37:.67)
   const dx=l*(.13*sin(x*.014+y*.009)+r(-.18,.18)),v=r(-1,1)
   c.fillStyle=v>0?'#fff':'#000'
   c.globalAlpha=Math.abs(v)*.53
   for(const X of x<50?[x,x+n]:x>n-50?[x,x-n]:[x])for(const Y of y<130?[y,y+n]:[y]){
    c.beginPath();c.moveTo(X,Y)
    c.quadraticCurveTo(X-w+dx*.36,Y-l*.67,X+dx,Y-l)
    c.lineTo(X+dx*.56+w*.22,Y-l*.58)
    c.lineTo(X+dx*.74+w*.45,Y-l*.82)
    c.quadraticCurveTo(X+w*.57,Y-l*.27,X,Y);c.fill()
   }
  }
 })
 ink.wrapS=ink.wrapT=T.RepeatWrapping
 const material=new T.ShaderMaterial({
  ...(field?brushEdges:{}),side:T.DoubleSide,defines:field?{WHEAT_FIELD:1}:{},
  uniforms:{...light,brushSamples:{value:0},seconds:clock,windPower:wind,gustPoint:gust,ink:{value:ink},height:{value:earHeight}},
  vertexShader:`
  ${breeze}
  uniform float height;
  attribute vec4 paint;
  varying vec4 mark;
  varying vec3 world,rest,axis;
  void main(){
   rest=position;
   rest.y*=.21/height;
   mark=paint;
   axis=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
   world=(modelMatrix*vec4(position,1.)).xyz;
   float wave=currentAt(vec3(world.x*5.,0.,world.z*4.));
   world+=vec3(.257,-.033,.09)*height*windPower*wave*paint.x*paint.x;
   gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`,
  fragmentShader:`
  ${lightGLSL}
  ${grainGLSL}
  uniform sampler2D ink;
  varying vec4 mark;
  varying vec3 world,rest,axis;
  #ifdef WHEAT_FIELD
   ${harvestGLSL}
   ${coverageGLSL}
   ${strokeFadeGLSL}
   varying float maturity,visibility;
   uniform float reach;
   uniform sampler2D slopeInk;
   uniform vec4 soilBounds;
  #endif
  void main(){
   #ifdef WHEAT_FIELD
    float density=strokeFade(visibility);
   #endif
   vec3 p=rest;
   float s=p.y-.57*p.z;
   vec2 uv=vec2(p.x+.286*s+.006*sin(27.*p.x+11.*s)+.0022*sin(56.*p.x-19.*s),s);
   // Blend ground-plan strokes over the sloping part of the top.
   #ifdef WHEAT_FIELD
    float crest=smoothstep(.102,.217,p.y);
   #else
    float crest=smoothstep(.103,.21,p.y)*smoothstep(.115,.217,s);
   #endif
   vec2 over=vec2(p.x-.114*p.z+.006*sin(p.x*29.-p.z*13.),-.53*p.z);
   #if defined(WHEAT_FIELD) && !defined(SHOOTS)
    // The wash between the grain heads is painted in plan. Projecting
    // a stem UV over the top would stretch it into broad angular bands.
    vec2 flow=mat2(.42,-.91,.91,.42)*p.xz;
    flow.x+=.016*sin(13.*flow.y+flow.x*7.)+.01*sin(p.z*29.);
    uv=flow*vec2(.92,.71);
    over=mat2(.89,.453,-.453,.89)*flow;
    crest=.55;
   #endif
   float fleck1=texture2D(ink,uv*vec2(1.72,1.18)).r-.5;
   float fleck2=texture2D(ink,uv*vec2(3.35,2.7)+.3).r-.5;
   fleck1=mix(fleck1,texture2D(ink,over*vec2(1.88,1.43)).r-.5,.82*crest);
   fleck2=mix(fleck2,texture2D(ink,over*vec2(3.1,2.76)+.41).r-.5,crest);
   float swath=dab(uv*vec2(12.,9.));
   float dab1=dab(uv*vec2(53.,32.));
   dab1=mix(dab1,dab(over*vec2(53.,32.)),crest*.8);
   swath=mix(swath,dab(over*vec2(12.,9.)),crest*.68);
   float stain=.63*fleck1+.37*fleck2;

   float marks=dab(uv*vec2(164.,94.));
   marks=mix(marks,dab(over*vec2(164.,94.)),crest);
   float depth=.66*p.y+.068*mark.x+.035*(swath-.5)+.019*(dab1-.5)+.042*stain;
   depth+=mark.w*.021+.011*(marks-.5);
   float diffuse=abs(dot(normalize(axis),beam));
   #ifdef WHEAT_FIELD
    float range=distance(cameraPosition,world)/reach;
    // Ease the contrast of the honey-coloured tips into the paint beneath
    // them before individual shoots lose coverage in the overlap band.
    float far=smoothstep(7.,16.,range);
    vec3 receiver=world+vec3(0.,far*.71,0.);
    float sun=(1.-shadowAt(receiver))*(.24*diffuse+.76*clamp(beam.y+.31,0.,1.));

    // The load of a broad brush is shared by a whole sheaf. Keep the
    // unlit roots in a warm wine / umber family. Only a few of the folds
    // cross the lightest band, where alternate kernels take the sun.
    float cover=dab(p.xz*vec2(4.,5.)+swath*.26);
    float group=dab(p.xz*vec2(1.49,2.91)+stain*.19);
    float occlude=1.-smoothstep(.09,.215,p.y+.036*(marks-.5)+.031*stain);
    depth+=.027*(cover-.5)-.051*group*occlude;
    float shoulder=smoothstep(.0,.206,depth);
    float stroke=.515*swath+.309*cover+.176*group+.16*stain;
    float lightPatch=smoothstep(.299,.684,stroke);
    float pen=.034*(marks-.5)+.053*(dab1-.5)+.102*stain+.038*mark.w+.43*mark.y;
    float value=.084+shoulder*(.373+.138*sun+.191*lightPatch)+pen;
    vec3 pigment=mix(vec3(.237,.174,.112),vec3(.47,.299,.152),smoothstep(.045,.371,value));
    pigment=mix(pigment,vec3(.798,.527,.231),smoothstep(.186,.572,value));
    pigment=mix(pigment,vec3(.987,.775,.367),smoothstep(.437,.778,value));
    pigment=mix(pigment,vec3(1.,.91,.58),smoothstep(.747,.977,value));
    // A few dry, flat strokes break the line between light and shade
    // without giving each blade a separate specular highlight.
    float sweep=smoothstep(.478,.776,swath+.227*stain+.324*(dab1-.5));
    pigment+=vec3(1.,.91,.621)*(.071*(sweep-.48)+.134*stain)*(.31+.69*shoulder);
    float tips=smoothstep(.61,.97,mark.x)*smoothstep(.475,.762,marks+stain);
    pigment+=vec3(.061,.055,.041)*(tips*sun+2.3*stain);
    float ear=mark.z*(.432+.51*sun)*(.477+.445*lightPatch);
    pigment=mix(pigment,vec3(1.,.928,.624),ear);
    pigment*=mix(vec3(.888,.84,.916),vec3(1.,1.,.985),sun);

    // The broad parcel strokes align with the standing grain and the
    // earth as the individual stems recede. Keep the same slope colour
    // above and between the rows, including on the unseeded banks.
    vec3 plot=texture2D(slopeInk,(world.xz-soilBounds.xy)*soilBounds.zw).rgb;

    vec3 straw=mix(vec3(.782,.477,.185),vec3(.992,.792,.378),.7*cover+.3*swath);
    vec3 distant=mix(straw,harvestCoat(world.xz,plot),smoothstep(8.,21.,range));
    float swish=texture2D(ink,over*vec2(3.8,3.2)).r-.5;
    distant+=vec3(1.,.855,.579)*(.235*swish+.27*stain+.072*(marks-.5));
    float blend=mix(.278*(1.-maturity),.95,far);
    pigment=mix(pigment,distant*(.803+.213*sun),blend);
    pigment=mix(pigment,ruralAir(range*reach),fieldHaze(range*reach));
    gl_FragColor=vec4(wash(pigment,.29+.71*sun,1.),density);
   #else
    float top=smoothstep(.034,.18,depth);
    float sun=(1.-shadowAt(world))*(.48*diffuse+.52*clamp(beam.y+.27,0.,1.));
    float lightness=top*(.7+.3*sun);
    float chop=dab(uv*vec2(276.,220.)+fleck1);
    float dry=smoothstep(.24,.59,marks*.34+chop*.18+abs(stain)*.9);
    lightness+=.059*dry*(.48+top)*(marks-.5);
    vec3 dark=mix(vec3(.136,.079,.058),vec3(.367,.203,.092),smoothstep(-.025,.118,depth));
    vec3 bright=mix(vec3(.686,.405,.127),vec3(1.,.796,.353),.13+.37*swath+.21*dab1+.13*top);
    vec3 pigment=mix(dark,bright,lightness);
    pigment+=vec3(1.,.83,.55)*((.099+.099*top)*stain+.046*(dab1-.5)+.068*(marks-.5)*(.4+top)+.045*(chop-.5));
    pigment+=vec3(.091,.084,.06)*smoothstep(.14,.36,stain+.091*(chop-.5));
    float lightBreak=dab(uv*vec2(79.,50.)+stain*.29);
    float tip=smoothstep(.64,.94,mark.x)*smoothstep(.45,.88,lightBreak);
    pigment+=vec3(.124,.112,.078)*sun*tip*top;
    float lift=mark.w*(.026+.072*top)*(.42+.58*sun);
    float glint=lift+mark.y*(.32+.68*top)*(.37+.63*sun);
    pigment+=vec3(1.,.865,.561)*glint;
    pigment=mix(pigment,vec3(1.,.859,.49),mark.z*sun*(.099+.329*top));
    gl_FragColor=vec4(wash(pigment,.29+.71*sun,1.)*(.79+.31*sun),1.);
   #endif
  }`
 })
 return material
}

export function earBatch(material,scaleY=1){
 const p=[],weights=[],idx=[]
 function point(v,t,tone=0,honey=0,relief=0){
  p.push(v[0],v[1]*scaleY,v[2]);weights.push(t,tone,honey,relief)
  return p.length/3-1
 }
 function triangle(a,b,c){idx.push(a,b,c)}
 function quad(a,b,c,d){idx.push(a,b,c,c,b,d)}
 function geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('paint',new T.Float32BufferAttribute(weights,4))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
 }
 function finish(shadow=false){
  const m=new T.Mesh(geometry(),material);m.userData.solidOccluder=shadow;scene.add(m)
 }
 return {point,triangle,quad,finish,geometry}
}

// The field instances these same forms, with fewer curve subdivisions.
export function earForms(plants,field=false){
 function ribbon(at,width,angle,n,tone,honey=0){
  const ax=cos(angle),az=sin(angle)
  let last,previousTip
  for(let i=0;i<=n;i++){
   const t=i/n,w=width(t),[x,y,z,h]=at(t)
   const k=plants.point([x-w*ax,y,z-w*az],h,tone,honey)
   // A grain, a loose leaf and an awn end in one point. Share that
   // point instead of submitting the second, zero-area triangle.
   const tip=field&&Math.abs(w)<1e-8
   if(!tip)plants.point([x+w*ax,y,z+w*az],h,tone,honey)
   if(i&&!(previousTip&&tip)){
    if(previousTip)plants.triangle(last,k+1,k)
    else if(tip)plants.triangle(last,last+1,k)
    else plants.quad(last,last+1,k,k+1)
   }
   last=k;previousTip=tip
  }
 }
 // A short spindle with alternating ochre and cream facets and a few fine awns.
 function ear(x,z,h,lean,bow,tint,a){
  const y=0,l=field?r(.016,.024):r(.019,.028),b=Math.max(.015,h-l),scale=l/.018
  const stalk=t=>[x+lean*t*t,y+b*t,z+bow*t*t,t]
  for(const angle of [a,a+1.57])ribbon(stalk,t=>.00066*(1-.34*t),angle,field?2:10,tint*.53)
  const [X,Y,Z]=stalk(1),dx=lean*2*l/h,dz=bow*2*l/h
  function spine(t){return [X+dx*t-.0019*t*t,Y+l*t,Z+dz*t,1.]}
  for(const angle of [a,a+1.57])ribbon(spine,t=>.0017*scale*sin(Math.PI*t)**.54,angle,field?3:6,tint,.48)
  for(let j=0;j<6;j++){
   const theta=a+j*3.007,offset=j*.118
   const reach=(.00395-.00022*j)*scale
   const at=t=>{
    const p=spine(offset+t*.32)
    p[0]+=reach*cos(theta)*t;p[2]+=reach*sin(theta)*t
    return p
   }
   ribbon(at,t=>.00143*scale*sin(t*Math.PI)**.72,theta,field?2:4,tint+((j%2)?.048:-.048),.26+.52*(j%2))
   if(j>=3)ribbon(t=>at(.79+1.62*t),t=>.00032*(1-t),theta,field?1:2,tint,.63)
  }
 }
 // Each colony has a common pitch and a distinct light-catching shoulder.
 // Draw the broken fans inside it with darker undersides and pale outer tips.
 function fan(x,z,h,dx,dz,w,angle,shade,flash){
  const y=0,ax=cos(angle),az=sin(angle)
  const twist=r(-.61,.61),crook=r(-.006,.006)
  // Keep the same plant from the path to the far field. One bent blade
  // needs a heel, a shoulder and a tip, including its two painted edges.
  if(field){
   const pair=t=>{
    const k=t*(.52+.48*t),cx=x+dx*k+crook*sin(t*5),cz=z+dz*k
    const side=angle+twist*t,width=w*(t>0 ? .99 : .47)
    const i=plants.point([cx-width*cos(side),y+h*t,cz-width*sin(side)],t,flash*t,0,shade-.35)
    plants.point([cx+width*cos(side),y+h*t,cz+width*sin(side)],t,flash*t,0,shade-.42)
    return i
   }
   const base=pair(0),mid=pair(.59)
   const tip=plants.point([x+dx+crook*sin(5),y+h,z+dz],1,flash,0,shade+.25)
   plants.quad(base,base+1,mid,mid+1)
   plants.triangle(mid,mid+1,tip)
   return
  }
  const steps=5
  for(let i=0;i<=steps;i++){
   const t=i/steps,k=t*(.52+.48*t)
   const cx=x+dx*k+crook*sin(t*5),cz=z+dz*k
   const width=w*(1-.96*t**3.2)
   const side=angle+twist*t
   const edge=shade+.6*smooth(t,.61,1)-.35
   const a=plants.point([cx-width*cos(side),y+h*t,cz-width*sin(side)],t,flash*t,0,edge)
   plants.point([cx+.24*width*az,y+h*t+.0007,cz+.24*width*ax],t,flash*t,0,edge+.11)
   plants.point([cx+width*cos(side),y+h*t,cz+width*sin(side)],t,flash*t,0,edge-.07)
   if(i){plants.quad(a-3,a-2,a,a+1);plants.quad(a-2,a-1,a+1,a+2)}
  }
 }

 return {ribbon,ear,fan}
}

// One low continuous canopy for the shared shadow pass, with a second batch
// for the folded leaves, stalks, alternating grainlets and fine awns.
export function goldenEarPatch({seed,sowing,earHeight}){
 const material=meadowPaint(earHeight)
 resetSeed(seed)
 const phase=r(0,TAU),scaleY=earHeight/.21
 const core=earBatch(material,scaleY),plants=earBatch(material,scaleY)
 const radius=a=>1+.072*sin(5*a+phase)+.048*cos(8*a-phase)
 function location(a,t){
  const d=radius(a)*t
  return [.286*d*cos(a),.201*d*sin(a)]
 }
 const rise=(x,z)=>.188+.012*cos(17*x+9*z)+.009*sin(34*x+21*z)+.005*sin(77*x+29*z)+.007*cos(146*x-25*z)
 const bend=x=>-.044+.01*sin(25*x)+.013*cos(8*x)
 const rings=17,sides=84
 for(let j=0;j<=rings;j++){
  const t=j/rings
  for(let i=0;i<=sides;i++){
   const [x,z]=location(TAU*i/sides,t*.95)
   const fraction=.58*(1-smooth(t,.76,1))
   const y=rise(x,z)*fraction
   const k=core.point([x+bend(x)*fraction*fraction,y,z],fraction)
   if(j&&i)core.quad(k-sides-2,k-sides-1,k-1,k)
  }
 }
 core.finish(true)
 const {ribbon,ear,fan}=earForms(plants)
 const plots=[]
 for(let i=0;i<320*sowing;i++){
  const t=Math.sqrt(r()),[x,z]=location(r(0,TAU),t)
  const swell=.016*sin(49*x-17*z)+.014*sin(39*z+18*x)+.009*cos(66*z+71*x)
  const h=(rise(x,z)+swell)*r(.87,1.12)*(1-.33*smooth(t,.66,1))
  plots.push([x,z,h])
 }
 for(const [x,z,h] of plots){
  const drift=bend(x)+.019*sin(x*32+z*17)+.021*sin(44*z)+r(-.025,.019)
  const side=r(-.023,.021),pitch=r(-1.37,1.37)
  const glow=r(-.34,.36)+.1*sin(40*x+39*z)
  const count=Math.floor(r(7,12))
  for(let i=0;i<count;i++){
   const u=(i/(count-1)-.5)*2,dx=u*.017*cos(pitch),dz=u*.017*sin(pitch)
   const span=h*r(.88,1.095)*(1-.064*Math.abs(u))
   const lean=drift+dx*.73+r(-.013,.013),out=side+dz*.82+r(-.01,.01)
   fan(x+dx,z+dz,span,lean,out,r(.0013,.00365),pitch+r(-1,1),glow+r(-.125,.125),r(-.046,.046))
   if(i===2&&r()<.51){
    ear(x+dx,z+dz,span+r(.012,.039),lean,out,r(.06,.153),pitch)
   }
  }
 }

 // Individual sweeps break the outside contour without exposing a solid rim.
 for(let i=0;i<255*sowing;i++){
  const [x,z]=location(r(0,TAU),r(.82,1.04))
  const h=rise(x,z)*r(.38,.96),dx=bend(x)+r(-.032,.058),dz=r(-.038,.018)
  const tone=r(-.092,.115),w=r(.00031,.0011)
  ribbon(t=>[x+dx*t*t,h*t,z+dz*t*t,t],t=>w*(1-t**4),r(-1.34,1.34),6,tone)
  if(i%13===0)ear(x,z,h+.016,dx,dz,r(.014,.097),r(-1.02,1.02))
 }
 plants.finish()
}
