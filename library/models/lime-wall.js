import * as T from 'three'
import {bristleSheet} from './hamlet/impasto.js'
import {gouache,roller} from '../../src/materials/house-paint.js'
import {light,lightGLSL} from '../../src/lighting/light.js'

// The facade occupies z = 0, with the masonry behind it. Keep a small
// bevel on the corners to catch light when looking down the lane.
function masonry(opening){
 const wall=new T.Shape()
 if(opening){
  const {half,top}=opening
  wall.moveTo(-3,-.05)
  for(const [x,y] of [[-half,-.05],[-half,top],[half,top],[half,-.05],[3,-.05],[3,4.8],[-3,4.8]])wall.lineTo(x,y)
  wall.closePath()
  return new T.ExtrudeGeometry(wall,{depth:.23,bevelEnabled:false}).translate(0,0,-.23)
 }
 wall.moveTo(-3,-.23)
 for(const [x,z] of [[3,-.23],[3,-.025],[2.992,-.009],[2.974,0],[-2.98,0],[-2.998,-.014],[-3,-.027]])
  wall.lineTo(x,z)
 wall.closePath()
 const geometry=new T.ExtrudeGeometry(wall,{depth:4.85,bevelEnabled:false})
 geometry.rotateX(Math.PI/2)
 return geometry.translate(0,4.8,0)
}

// Press the same 16 dry brushes as the houses into a repeatable layer of
// pigment. Keep the paint inside the reveal, without adding offset cards
// that could float in front of the wall when looking along it.
function limewash(){
 const ink=bristleSheet(),cell=ink.width/4,r=roller(7284)
 const sheet=ink.cloneNode()
 const brush=sheet.getContext('2d')
 brush.drawImage(ink,0,0)
 brush.globalCompositeOperation='source-in'
 brush.fillStyle='white'
 brush.fillRect(0,0,sheet.width,sheet.height)
 const paint=document.createElement('canvas'),size=1024
 paint.width=paint.height=size
 const ctx=paint.getContext('2d')
 ctx.fillStyle='#808080'
 ctx.fillRect(0,0,size,size)
 function sweep(x,y,w,h,a,amount){
  const tile=Math.floor(r(0,16))
  ctx.globalAlpha=Math.abs(amount)
  const tip=amount>0?sheet:ink
  const reach=.5*Math.hypot(w,h)
  x=(x+size)%size
  y=(y+size)%size
  for(let u=x-reach<0?size:0;u>=(x+reach>size?-size:0);u-=size){
   for(let v=y-reach<0?size:0;v>=(y+reach>size?-size:0);v-=size){
    ctx.setTransform(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),x+u,y+v)
    ctx.drawImage(tip,tile%4*cell,Math.floor(tile/4)*cell,cell,cell,-w/2,-h/2,w,h)
   }
  }
 }
 // Work in short runs, feathering the last stroke beside a loaded brush.
 for(let i=0;i<243;i++){
  const x=r(0,size),y=r(0,size),lean=r(-.37,.33)
  const angle=(r()<.73?Math.PI/2:0)+lean,sign=r()<.52?1:-1
  const w=r(46,142),h=w*r(.14,.41),count=r(1,4)
  for(let j=0;j<count;j++){
   const gap=j*h*.64,along=r(-.34,.34)*w
   const u=x+along*Math.cos(angle)-gap*Math.sin(angle)
   const v=y+along*Math.sin(angle)+gap*Math.cos(angle)
   sweep(u,v,w*r(.48,1.1),h*r(.56,1.23),angle+r(-.14,.17),sign*r(.21,.82)/(1+.23*j))
   if(r()<.55)sweep(u-.5*h,v,w*r(.31,.83),h*.14,angle,-sign*r(.25,.66))
  }
 }
 const tex=new T.CanvasTexture(paint)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.anisotropy=4
 return tex
}

let strokes,brushes
export function limeWall({seed,patina=0},opening){
 const geometry=masonry(opening)
 // Clones share a single canvas source, yet can be released independently.
 strokes??=gouache()
 brushes??=limewash()
 const material=new T.ShaderMaterial({
  defines:{WOODLAND_GROUND:1},uniforms:{...light,
   paintAtlas:{value:strokes.clone()},brush:{value:brushes.clone()},
   salt:{value:seed%101},patina:{value:patina},courtSeasons:{value:new T.Vector4(1,0,0,0)}},
  vertexShader:`
   varying vec3 p,n,local;
   varying vec2 paperUV;
   void main(){
    p=(modelMatrix*vec4(position,1.)).xyz;
    local=position;
    paperUV=vec2(position.x*length(modelMatrix[0].xyz)+position.z,position.y*length(modelMatrix[1].xyz));
    n=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   varying vec3 p,n,local;
   varying vec2 paperUV;
   uniform sampler2D paintAtlas,brush;
   uniform float salt,patina;
   uniform vec4 courtSeasons;
   float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+31.32);
    return fract((q.x+q.y)*q.z);
   }
   float blot(vec2 q){
    vec2 b=floor(q),a=fract(q);
    a=a*a*(3.-2.*a);
    return mix(mix(hash(b),hash(b+vec2(1,0)),a.x),
               mix(hash(b+vec2(0,1)),hash(b+1.),a.x),a.y);
   }
   // A compact, smooth penumbra from the live sun. Compare each depth
   // against the actual plane, without warping its coordinates with noise.
   float plasterShadow(vec3 normal){
    if(shadowScale<=0.)return 0.;
    vec3 q=(sunView*vec4(p+.017*normal,1.)).xyz*.5+.5;
    if(any(greaterThan(abs(q-.5),vec3(.5))))return 0.;
    vec2 grid=vec2(textureSize(crownMap,0));
    vec2 slope=receiverSlope(normal);
    vec2 f=fract(q.xy*grid-.5);
    float sum=0.,weight=0.;
    for(int y=-2;y<=3;y++)for(int x=-2;x<=3;x++){
     vec2 offset=vec2(x,y)-f;
     float kernel=max(0.,1.-dot(offset,offset)/9.);
     vec2 tap=offset/(grid*shadowScale);
     vec3 receiver=q;
     receiver.z+=clamp(dot(slope,tap),-1.6,0.)/shadowDepth;
     sum+=kernel*smoothstep(.032,.31,lightDepth(receiver,tap));
     weight+=kernel;
    }
    return sum/weight;
   }
   void main(){
    vec3 axis=normalize(n);
    float lightness=dot(beam,axis);
    vec2 st=paperUV+vec2(salt*.327,salt*.133);
    // House gouache at three stroke sizes. A broad limewash, broken
    // upright sweeps and fine cross-grain catch on the dry plaster.
    vec3 layer=texture2D(paintAtlas,st*vec2(.275,.24)).rgb-.5;
    vec3 drag=texture2D(paintAtlas,vec2(st.y+.085*st.x,-st.x)*vec2(.59,1.19)+.142).rgb-.5;
    vec3 chalk=texture2D(paintAtlas,st*vec2(2.72,2.97)+.47).rgb-.5;
    float stroke=texture2D(brush,vec2(st.x,st.y+.048*st.x)/4.85).r-.5;
    float marks=1.09*stroke+.31*layer.r+.21*drag.r+.115*chalk.r;
    float dust=.62*drag.b+.38*chalk.b;
    float h=local.y;
    float damp=blot(st*vec2(3.1,1.6))-.5;
    float skirt=h+.25*damp+.19*marks+.075*dust;
    float toe=1.-smoothstep(-.01,.36,skirt);
    float rim=smoothstep(4.24,4.88,h+.27*marks);
    float shade=plasterShadow(axis);
    // Leave grouped shadows intact. Dry paint breaks their outermost
    // edges gently, without ringing the silhouettes in white.
    float veil=shade*(1.-shade);
    float shadow=clamp(.36*shade+.64*smoothstep(.12,.88,shade)+.52*marks*veil,0.,1.);
    float sun=(1.-shadow)*(.81+.19*max(0.,lightness));
    vec3 lime=mix(vec3(.952,.95,.95),vec3(.939,.934,.92),patina);
    lime+=.021*lightness+(.18+.074*shadow)*marks+.025*dust;
    lime+=vec3(.053,.014,-.054)*(layer.g+.4*drag.g);
    lime-=toe*vec3(.26,.24,.20)*(.71+.68*dust);
    if(patina>0.){
     float under=1.-smoothstep(.08,1.13,skirt);
     lime-=(.10+.31*max(0.,-marks))*under+.17*rim*(.85+layer.b+.42*dust);
     float flake=1.-smoothstep(.0,.17,skirt+.22*drag.g+.115*chalk.r);
     float moss=1.-smoothstep(.03,.24,h+.19*damp+.20*drag.r+.084*chalk.b);
     vec3 green=mix(vec3(.118,.155,.088),vec3(.49,.55,.229),.48+drag.g+.32*layer.b);
     green=mix(green,vec3(.32,.29,.172)+.23*marks,.49*courtSeasons.z+.77*courtSeasons.w);
     lime=mix(lime,vec3(.46,.47,.414)+.38*marks,.79*flake);
     lime=mix(lime,green,.94*moss);
    }
    vec3 paint=wash(lime,sun,0.);
    vec3 ink=mix(vec3(.784,.818,.9),vec3(.811,.825,.867),patina);
    paint*=mix(vec3(1.),ink+.093*layer.b,shadow*(.33+.67*sky.x));
    vec3 linear=sRGBTransferEOTF(vec4(max(vec3(0.),paint),1.)).rgb;
    if(lampCount>0)linear+=nearby(p,axis)*(.85-.83*sky.x);
    gl_FragColor=vec4(linear,1.);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(geometry,material)
 mesh.userData.solidOccluder=true
 return mesh
}
