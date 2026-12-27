import * as T from 'three'
import {light,lightGLSL} from '../../src/lighting/light.js'
import {dabGLSL} from '../../src/materials/grain.js'
import {valleyLight} from '../../src/materials/valley.js'

const {sin,cos,PI,hypot,max,min}=Math
const {smoothstep,lerp}=T.MathUtils
const turn=PI*2
const V=(x,y,z)=>new T.Vector3(x,y,z)

// The grain follows the path of each fibre bundle, including the turn
// from fluted bole to root. No directional light is in the brush coordinates.
function silverWood(variant){
 return new T.ShaderMaterial({
  side:T.DoubleSide,
  uniforms:{...light,mistAmount:{value:1},bleach:{value:variant==='snag'?1:variant==='log'?.84:0}},
  vertexShader:`
   attribute vec2 wood;
   varying vec3 world,axis,span;
   varying vec2 fibre,age;
   void main(){
    axis=normalize((vec4(normalMatrix*normal,0.)*viewMatrix).xyz);
    world=(modelMatrix*vec4(position,1.)).xyz;
    span=mat3(modelMatrix)*position;
    fibre=uv; age=wood;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   ${dabGLSL}
   ${valleyLight}
   varying vec3 world,axis,span;
   varying vec2 fibre,age;
   uniform float mistAmount,bleach;
   void main(){
    vec2 p=fibre;
    float warp=dab(p*vec2(.85,.33));
    float scuff=dab(p*vec2(5.1,2.6));
    p.x+=.31*warp+.023*scuff;
    // A few oval knots push fibres apart. Whorls and checks remain
    // fixed in unfolded metres rather than following the camera.
    vec2 knotUV=p*vec2(.39,.21);
    vec2 knot=fract(knotUV)-.5+.23*(vec2(fleck(floor(knotUV)+.75),fleck(floor(knotUV)+8.3))-.5);
    float radius=length(knot)*3.17;
    float whorl=(1.-smoothstep(.13,1.13,radius))*smoothstep(.61,.88,fleck(floor(knotUV)));
    p.x+=.87*whorl*knot.x;
    float plane=dab(p*vec2(.92,.16));
    float band=dab(p*vec2(2.39,.39)+scuff*.089);
    float streak=dab(p*vec2(6.31,.92)+.22*band);
    float close=1.-smoothstep(.025,.18,fwidth(p.x));
    float grain=dab(p*vec2(17.3,2.93));
    float nick=smoothstep(.65,.77,grain+.19*streak);
    float cut=smoothstep(.694,.815,streak+.16*band-.07*grain);
    float dark=1.-smoothstep(.19,.31,band-.098*streak+.05*scuff);
    float scar=.48*plane+.36*band+.16*scuff;
    float lightPatch=smoothstep(.53,.615,scar+.134*(streak-.5));
    float sepia=smoothstep(.59,.83,warp+.13*plane)-.7*cut;
    float check=p.x*1.19+.212*plane+.106*band+.028*streak;
    float fissure=abs(fract(check)-.5);
    float aay=min(.25,.68*fwidth(check));
    float gap=smoothstep(.27,.65,band+.28*scuff-.15*plane);
    float lip=.021+.046*gap;
    float crack=(1.-smoothstep(lip-aay,lip+aay+.016,fissure))*gap;
    float rim=(1.-smoothstep(.017-aay,.054+aay,abs(fissure-lip-.041)))*gap;
    float flake=smoothstep(.645,.689,streak-.08*plane+.13*scuff);
    float knotInk=whorl*(.052*cos(27.*radius)-.18*(1.-smoothstep(.15,.4,radius)));
    float dry=.139*(plane-.5)+.11*(streak-.5)+.06*(lightPatch-.5)
             -.075*dark-.112*cut*close+.054*nick*close+.057*flake
             +(.074*rim-.223*crack)*(.33+.67*close)+knotInk;

    // Narrow broken strands resolve only at walking distance. Set
    // their length in metres to stay in place while the camera moves.
    float nearWood=1.-smoothstep(.008,.049,fwidth(p.x));
    if(nearWood>0.){
     float rake=dab(p*vec2(37.,2.75)+.29*grain);
     float tine=dab(p*vec2(68.,8.4));
     float chip=smoothstep(.68,.81,rake+.18*grain-.16*tine);
     float sliver=1.-smoothstep(.08,.22,rake+.21*tine-.13*streak);
     dry+=nearWood*(.108*chip-.135*sliver+.064*(tine-.5));
    }

    vec3 face=normalize(cross(dFdx(world),dFdy(world)));
    // Keep the torn planes readable from the far bank. When walking
    // beside a buttress, do not light each triangle as a separate facet.
    float facet=(bleach>0.||isOrthographic) ? .679 : mix(.14,.551,smoothstep(14.,34.,distance(cameraPosition,world)));
    vec3 n=normalize(mix(normalize(axis),face*sign(dot(axis,face)),facet));
    float f=dot(n,beam);
    float shade=shadowAt(world+n*.046);
    // Read the primary volume before breaking it up with individual
    // flutes. Large roots share a diffuse plane. Their highlights rotate
    // with the beam even where adjacent bundles have opposite normals.
    float root=1.-smoothstep(4.6,12.4,age.x);
    vec3 bole=normalize(vec3(span.x,1.24+root*.28*length(span.xz),span.z));
    float volume=smoothstep(-.138,.773,dot(bole,beam));
    float exposure=clamp(f,0.,1.);
    float key=mix(exposure,volume,(.686-.168*volume)*(1.-bleach));
    float site=isOrthographic?0.:mistAmount;
    float transmission=mix(1.,opening(world),site);
    float sun=key*(1.-(.721+.217*bleach)*shade)*transmission;
    // Shape in cloud shadow comes from cool diffuse skylight.
    // The directional highlight disappears with the transmitted beam.
    float bounce=(1.-transmission)*(.096+.241*max(0.,n.y));
    float level=sun+bounce+.24*(scar-.5)+.115*(streak-.5)+.047*(scuff-.5);
    vec3 shale=mix(vec3(.201,.253,.313),vec3(.325,.386,.474),
                   smoothstep(-.497,.31,mix(.6*n.y,f-.66*shade,transmission)));
    vec3 chalk=mix(vec3(.711,.691,.641),vec3(.976,.938,.839),
                   smoothstep(.57,.923,level));
    vec3 ink=mix(shale,vec3(.491,.523,.537),smoothstep(.179,.43,level));
    ink=mix(ink,chalk,smoothstep(.391,.627,level));
    ink+=vec3(.079,.034,-.022)*(sepia+age.y);
    ink+=dry*mix(.481,.911,sun);
    ink-=vec3(.058,.058,.047)*shade;
    // Heartwood inside the split and small, ragged lichens at soil level.
    ink*=1.+.45*min(0.,age.y);
    float gray=dot(ink,vec3(.3,.56,.14));
    ink=mix(ink,vec3(gray),.087+.46*bleach);
    float lichen=(1.-smoothstep(.07,2.03,age.x))*
                 smoothstep(.423,.588,.34*warp+.18*band+.48*scuff);
    ink=mix(ink,mix(vec3(.184,.227,.143),vec3(.634,.645,.366),sun),lichen*(.81-.23*bleach));
    ink*=.67+.33*smoothstep(-.08,.73,age.x);
    // Interpolate the height above the local ground, not the camera
    // depth. Lichen bridges the contact without tinting a distant edge.
    float soil=1.-smoothstep(.03,.46,age.x+.17*(scuff-.5)+.26*(band-.52));
    vec3 moss=mix(vec3(.153,.203,.155),vec3(.398,.441,.241),.76*sun+.24*warp);
    ink=mix(ink,moss,soil*.76);
    // The gallery uses a white orthographic stage. In a perspective
    // valley, passing under the same cloud bank also shades the logs.
    float cloud=(1.-transmission)*(.197+.54*bleach);
    vec3 pigment=wash(ink,sun*(1.-.64*cloud),0.);
    pigment*=mix(vec3(1.),vec3(.58,.698,.831),cloud*sky.x);
    float fade=bleach*site*(.073+.198*smoothstep(8.,97.,length(world-cameraPosition)));
    pigment=mix(pigment,wash(vec3(.616,.638,.662),sun,0.),fade);
    if(lampCount>0) pigment+=nearby(world,n)*.36;
    gl_FragColor=vec4(mix(pigment,valleyAir(pigment,world),site),1.);
   }`
 })
}

// Rings share one indexed mesh. Duplicate the last spoke for the UV seam,
// then weld just its normals so a sweep can be seen from every direction.
function timber(seed,heightAt,detail,variant){
 const points=[],grain=[],ages=[],indices=[],weld=[]
 function rand(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 function point(v,u,t,core=0,adapt=0){
  const y=heightAt(v.x,v.z)
  // Fallen timber rests along the slope. Upright stems only conform at
  // their foot, keeping every splinter vertical when planted on a hillside.
  const h=variant==='log'?v.y-.48*(1-smoothstep(v.y,.12,1.71)):v.y
  const follow=variant==='log'?1-.21*smoothstep(h,.35,2.81)
   :variant==='snag'?max(adapt,1-smoothstep(h,.2,3)):adapt
  points.push(v.x,h+follow*y,v.z)
  ages.push(h-(1-follow)*y,core)
  grain.push(u,t)
  return points.length/3-1
 }
 function ring(n,sample,previous,reverse=false){
  const start=points.length/3
  for(let i=0;i<=n;i++){
   sample(i===n?0:i,i/n)
   if(!i||previous===undefined)continue
   const a=previous+i-1,b=start+i-1
   if(reverse)indices.push(a,b,a+1,b,b+1,a+1)
   else indices.push(a,a+1,b,b,a+1,b+1)
  }
  weld.push([start,start+n])
  return start
 }
 function close(n,last,centre,invert=false){
  for(let i=0;i<n;i++){
   if(invert)indices.push(last+i+1,last+i,centre)
   else indices.push(last+i,last+i+1,centre)
  }
 }
 // Each control point contains its two half-widths. Broaden the surface
 // along the tangent as it meets the floor, not into a chain of spheres.
 function sweep(path,{n=18,steps=17,tear=0,root=false,ripple=1,heart=0,side}={}){
  const count=n
  n=max(6,Math.round(count*detail))
  steps=max(path.length-1,Math.round(steps*detail))
  const phase=turn*rand(),offset=36*rand(),bias=rand()*24
  const last=path.length-1
  const axis=V(...path[last]).sub(V(...path[0]))
  const across=side?V(...side):V(axis.z,0,-axis.x).normalize()
  const radius=path[0][3]*.39+path[last>>1][3]*.61
  const width=max(.42,turn*radius)
  // Omit spokes without changing random draws for the following branches.
  const spokes=Array.from({length:count},(_,i)=>{
   const a=i*turn/count
   return [a+.61*(rand()-.5)*turn/count,rand()-.5,rand()-.5]
  })
  function section(t){
   const q=max(0,min(1,t))*last,i=min(last-1,Math.floor(q)),f=q-i
   const a=path[max(0,i-1)],b=path[i],c=path[i+1],d=path[min(last,i+2)]
   return b.map((v,k)=>v+.5*f*(c[k]-a[k]+f*(2*a[k]-5*v+4*c[k]-d[k]+f*(3*(v-c[k])+d[k]-a[k]))))
  }
  const p=t=>V(...section(t))
  let row,prev,length=0
  for(let j=0;j<=steps;j++){
   const t=j/steps,[x,y,z,w,h]=section(t),center=V(x,y,z)
   if(j)length+=prev.distanceTo(center)
   prev=center
   const dir=p(t+.018).sub(p(t-.018)).normalize()
   const up=dir.clone().cross(across).normalize(),lateral=up.clone().cross(dir)
   const adapt=root?smoothstep(t,.12,.68):0
   const jag=tear*smoothstep(t,root ? .61 : .54,1)
   const earth=root?smoothstep(t,.34,.97):0
   row=ring(n,(i,u)=>{
    const [a,k,sliver]=spokes[Math.round(i*count/n)]
    const b=a+.13*sin(phase+4.6*t)+.043*cos(phase+9.6*t+a*3)
    const cuts=sin(5*a+phase+.51*sin(t*6))
    const r=1+.113*cuts+.073*cos(3*a-phase+t*2.3)+.153*k+.064*sin(11*t+phase+7*a)
    const notch=jag*(.41*sin(a+phase)+.14*cuts+.81*sliver)
    const hold=root?1.13+.19*ripple*cos(3*b+phase+.83*cos(t*7.1)):1
    const ridge=root?max(0,sin(b)):0
    const crease=1+.21*ridge*cuts+ripple*(.126*sin(t*13+9*a+phase)+.13*k)
    const v=center.clone().addScaledVector(lateral,cos(b)*r*w*hold*(1+.85*earth-.27*ridge))
      .addScaledVector(up,sin(b)*r*h*crease).addScaledVector(dir,notch)
    if(root){
     v.y-=earth*(.74+ripple*(.36*sin(phase+1.16*t*turn)+.29*sliver+.41*sin(19*t+phase+2*a)))
     v.y+=min(0,sin(b))*.88*smoothstep(t,.34,.54)*(1-smoothstep(t,.76,1))
     // Only small side roots dive at a steep angle. Stop the broad roots
     // gradually so their tips disappear into turf before the cap.
     v.y-=smoothstep(t,.754,1)*max(0,v.y+.31)
    }
    point(v,offset+u*width,bias+length+notch,heart,adapt)
   },row)
   if(j===0)close(n,row,point(center,offset+.5*width,bias,heart,adapt),true)
   if(j===steps){
    center.addScaledVector(dir,-.26*tear)
    if(root)center.y=min(-.31,center.y-.47)
    close(n,row,point(center,offset+.5*width,bias+length,.46,adapt))
   }
  }
 }

 function geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(grain,2))
  g.setAttribute('wood',new T.Float32BufferAttribute(ages,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  const normal=g.attributes.normal,v=V(),w=V()
  for(const [a,b] of weld){
   v.fromBufferAttribute(normal,a).add(w.fromBufferAttribute(normal,b)).normalize()
   normal.setXYZ(a,v.x,v.y,v.z);normal.setXYZ(b,v.x,v.y,v.z)
  }
  return g
 }
 return {rand,sweep,ring,point,close,geometry}
}

// A ragged, hollow perimeter. Split heights wrap around the full tree so
// the near teeth conceal a lower, scooped-out bowl, including on a flyover.
const breakLine=[
 [-90,12],[-81,13],[-71,11],[-61,15.9],[-58,14],[-51,17],[-43,13],
 [-36,15],[-21,16],[-12,13],[-5,15],[6,12.9],[15,15.1],[22,14],
 [30,19.1],[36,17.1],[45,18],[51,16],[56,19.5],[62,19.9],[67,19.3],
 [70,19.29],[76,19.85],[79,17.63],[86,21.8],[90,21.74],[97,19.24],
 [100,18.4],[103,18.22],[106,17.76],[112,16.46],[119,14.37],[126,17.4],
 [131,19.6],[135,19.43],[140,17.66],[144,19.2],[149,16.61],[151,15.7],
 [156,17.98],[161,16.31],[165,17.61],[169,15.51],[176,16.9],[183,13.8],
 [188,14.8],[201,12.1],[213,14.3],[219,11.7],[225,12.9],[238,15.1],
 [248,13.4],[255,16.7],[258,15.8],[263,11.3],[270,12]
]

function bole({ring,point,rand,close},detail){
 const n=Math.round(156*detail),steps=Math.round(32*detail)
 const phase=turn*rand()
 const rays=Array.from({length:156},(_,i)=>{
  const angle=-90+360*i/156
  const k=breakLine.findIndex(([a])=>a>angle)
  const [a,low]=breakLine[k-1],[b,high]=breakLine[k]
  return [angle*PI/180,lerp(low,high,(angle-a)/(b-a))+.75*(rand()-.5),
   rand()-.5,rand()-.5,rand()]
 })
 const spokes=Array.from({length:n},(_,i)=>rays[Math.round(i*156/n)])
 // Broad longitudinal flutes grow out of the buttresses. A narrow groove
 // inside a flute carries the split down the grain, well below its lip.
 const surface=(i,t)=>{
  const [a,tip,k,b,groove]=spokes[i]
  const y=lerp(-.68,tip,t)
  const twist=.036*sin(y*.26-.2)+.06*smoothstep(y,10,23)
  const phi=a+twist+.018*cos(9*a+y*.47)+.018*k
  const radial=5.96+2.42*(1-smoothstep(y,-4,8))+.26*sin(y*.37)
    +.41*sin(a*5+phase+y*.07)+.39*cos(11*a-.06*y+phase)
    +.18*sin(19*a+phase+.32*y)+.11*sin(34*a+phase+.51*y)
    +.27*k-.49*max(0,1-8*groove)+.091*sin(y*1.7+23*a)
  const lean=-1.19+.073*y+.61*sin(.3*y-1.3)+.304*max(y-16,0)
  const x=lean+cos(phi)*radial+.55*b*smoothstep(y,11,19)
  const z=-.34+.41*sin(y*.37)+sin(phi)*radial*1.15
  return V(x,y,z)
 }
 let top
 for(let j=0;j<=steps;j++){
  top=ring(n,(i,u)=>{
   const v=surface(i,j/steps)
   point(v,u*turn*6,v.y,0,1-smoothstep(v.y,0,6))
  },top,true)
  if(!j)close(n,top,point(V(0,-.8,0),0,0))
 }
 for(let j=1;j<=11;j++){
  const t=(j-1)/10
  top=ring(n,(i,u)=>{
   const v=surface(i,1)
   const [a,,k,b]=spokes[i]
   const width=.22+.47*k+.13*cos(a*4)
   v.x-=(.49+width)*cos(a)
   v.z-=(.49+width)*sin(a)
   v.y-=.25+.56*b
   const y=lerp(v.y,6.4+.27*sin(9*a),t)
   v.lerp(surface(i,y/(spokes[i][1]+.68)),t*.45)
   v.y=y; v.x*=1-.43*t; v.z*=1-.37*t
   point(v,u*turn*6,v.y,lerp(.47,-1.48,smoothstep(t,0,.78)))
  },top,true)
 }
 close(n,top,point(V(-.6,5.9,0),1,5.9,-1.53),true)
}

function crown({sweep}){
 // The high splinter continues the rear wall. Cut its edge into several
 // blunt forks with independent profiles instead of tapering to a cone.
 const tine=(path,n,tear,heart=0)=>sweep(path,{n,tear,heart,side:[0,0,1],steps:2*path.length+4})
 tine([[1.1,8,-1.4,4,4.7],[2.9,12.8,-2.2,4.1,3.9],[4.6,17,-2.9,3.4,3.5],
       [6.4,20.5,-2,2.46,2.3],[8.7,22.63,-1,1.62,1.39],[10.31,23.64,-.8,.88,.94]],32,1.37)
 tine([[3.4,11,-2.8,2.9,3.2],[6.2,17.3,-1.7,2.27,1.85],[8.2,20.3,-1.6,1.87,1.32],
       [11.07,23.05,-1.96,.83,.7]],19,.85)
 tine([[2.2,13,-.8,2.1,1.89],[4.7,18.5,.35,1.45,1.25],[7.3,21.7,.7,.87,.69],
       [9.51,23.99,.98,.56,.43]],18,.69,.28)
 tine([[1,9.6,1,3.6,3.2],[4.6,13,1.2,3.1,3.1],[7.25,15.2,.55,2.51,2.18],
       [11.21,16.2,.43,1.73,1.73],[14.19,17.1,.4,1.49,1.21],[17.69,18.72,.71,1.1,.96]],30,1.57)
 tine([[10,16,.67,1.41,1.21],[13.7,16.3,1.14,1.37,1.27],[16.29,15.98,1.65,1.11,.77],
       [17.16,14.91,1.55,.73,.45],[19.31,14.16,2,.34,.33]],17,.47)
 tine([[11.4,16.9,.42,.61,.89],[13.44,17.33,1,.66,.48],[14.18,18.37,1.2,.29,.27]],11,.49)
 tine([[12.24,16.68,.09,.84,.95],[16.57,17.81,-.81,.76,.77],[18.86,18.81,-1.38,.89,.61]],13,.62)
 tine([[4.71,10.73,2.33,1.79,1.71],[6.7,13.8,2.9,1.23,1.34],[9.6,15.3,2.5,1.18,.9],
       [12.41,16.92,2.51,.51,.38],[13.06,18.1,2.22,.38,.24]],15,.56)
 // Vertical lips run irregularly down into the solid, with tiny slivers at
 // the top to break the tangent where the split is seen against the sky.
 tine([[-5.7,9,2.3,2.23,1.85],[-5.3,14,2.52,2.05,1.66],[-4.36,17.4,2.96,1.68,1.24],
       [-3.72,18.97,3.32,.98,.84]],22,1.39,.14)
 tine([[-5.4,10,2.63,1.32,1.17],[-5.3,15.7,3.79,.86,.68],[-5.01,18.17,3.65,.34,.32]],12,.7,.31)
 tine([[-6.02,8.2,1.69,1.81,1.34],[-6.64,11.23,2,1.53,1.16],[-6.61,14.8,1.8,.64,.73],
       [-6.64,17.24,1.81,.46,.48]],15,.54,.22)
 tine([[.09,7.03,4.79,1.44,1.21],[.12,13.4,5.71,1.84,1.52],[.51,17.7,5.69,1.42,1.47],
       [.88,20.51,5,.79,.87],[1.03,21.17,5,.78,.68]],22,1.12,.07)
 tine([[.51,10.11,5.61,1.19,.96],[1.19,16.3,6.19,1.31,.96],[1.47,19,5.62,.73,.64],[2.18,19.81,5.52,.26,.38]],13,.7)
 tine([[3.7,4,-3,2.81,2.5],[4.98,10.6,-4.28,1.66,1.86],[6.8,14.19,-6.83,1.07,.93],
       [7.9,15.4,-7.86,.42,.48]],15,1.1)
}

// Long, asymmetric plates; width and height are independent. Every control
// point after the shoulder samples the ground directly below its rim.
const buttresses=[
 [[-4.9,14,1.8,2.1,.98],[-6.7,10,2.1,3.6,1.78],[-8.91,6.92,3.2,3.27,2.04],
  [-13.9,3.48,5.22,3.37,2.12],[-18,2.37,8.53,2.3,1.42],[-23.7,1.12,12.01,1.56,1.14],[-28.66,-.37,18,.42,.53]],
 [[-2.73,16.41,4.1,1.52,1.3],[-4,11.4,5.17,2.1,1.9],[-6.6,7.01,5.89,2.61,2.28],
  [-11,4.23,8.43,3.17,1.89],[-13.7,2.04,11.42,2.85,1.72],[-17.7,1.08,15.79,1.93,1.06],
  [-20.16,.68,18.39,.93,.84],[-22.3,-.39,20.18,.32,.55]],
 [[-1.64,13.69,3.8,1.26,.6],[-2.49,10.8,4.93,2.17,1.23],[-3.14,7.83,5.83,2.48,1.31],
  [-5.63,4,8.81,2.3,1.53],[-8.22,2.23,11.81,2.16,1.29],[-11.52,1.16,15.8,1.67,.97],
  [-14.76,-.45,20.37,.68,.71]],
 [[1.52,14.42,4.33,1.83,1.18],[1.42,10.23,5.57,2.23,1.71],[1.43,6.77,6.64,2.47,1.72],
  [1.11,3.46,9.15,2.42,1.49],[.36,2.07,12.87,2.16,1.21],[-1.19,.98,16.24,1.42,.92],
  [-2.96,.38,19.56,1.07,.71],[-5.84,-.31,22.31,.61,.67]],
 [[3.53,14.48,3.47,1.83,1.28],[3.66,9.21,4.83,2.83,1.95],[3.89,5.66,5.17,2.91,2.02],
  [5.76,3.31,7.99,2.67,1.56],[7.31,1.97,10.21,2.34,1.42],[9.48,1.2,12.61,1.74,1.01],
  [13.72,-.69,16.5,.84,.91]],
 [[4.12,15.5,.7,2.73,1.44],[5.31,11.43,.39,3.01,1.91],[5.92,8.32,1.16,3.17,2.35],
  [8.19,5.81,3.61,2.97,1.74],[12.91,3.62,4.14,2.28,1.76],[15.78,1.05,6.6,1.88,1.26],
  [18.53,.99,7.91,1.41,.93],[21.57,-.36,8.82,.71,.49]],
 [[3.48,13.41,-1.8,3.28,.97],[5.52,8.75,-2.24,3.05,1.78],[7.42,5.97,-3.87,2.71,2.14],
  [12.31,3.46,-4.68,3.29,1.93],[18.9,1.82,-1.9,2.91,1.42],[23.7,.6,1.3,1.14,1.02],
  [26.9,-.35,-.35,.46,.61]],
 [[2.54,12,-3.9,1.86,1.29],[3.1,6.72,-6.36,2.3,2.24],[5.8,4.28,-10.2,2.53,1.61],
  [6.61,2.92,-12.46,2.32,1.56],[10.74,1.27,-14.76,1.77,1.14],[14.25,-.39,-17.7,.47,.56]],
 [[.31,10.92,-4.17,1.62,1],[-.71,7.65,-6.4,2.54,2.36],[.66,3.83,-10.41,2.44,1.83],
  [-2.42,2.84,-13.08,2.98,1.44],[-4.93,1.26,-17.42,1.61,1.26],[-5.21,-.43,-22.72,.52,.71]],
 [[-2.93,12.4,-3.3,2.43,1.08],[-3.8,9.3,-4.9,2.64,2.46],[-6.11,6.32,-7.23,2.41,2.56],
  [-9.88,3.13,-10.37,2.64,2.12],[-11.12,1.76,-14.3,1.72,1.72],[-15.82,-.41,-18.79,.42,.46]],
 [[-4.99,12.1,-1.23,1.92,1.61],[-6.47,7.88,-1.86,2.44,2.04],[-9.83,5.82,-3.36,2.23,2.01],
  [-14.2,3.31,-3.19,2.94,1.43],[-17,2.41,-4.84,2.42,1.86],[-20.8,.82,-8.27,1.31,1.21],
  [-24.63,-.35,-8.62,.61,.74]]
]

function roots({sweep,rand}){
 for(const [i,path] of buttresses.entries()){
  sweep(path,{n:i<6?31:24,steps:path.length*4,root:true,ripple:i===3?.26:i===4?.63:1})
  const tail=path.at(-1),d=hypot(tail[0],tail[2]),dx=tail[0]/d,dz=tail[2]/d
  // Some ridges divide into an arch and two tapering toes, leaving grass
  // between the ridges. Keep the gaps large enough to read at a distance.
  for(const sign of [-1,1]){
   const where=sign<0?3:min(4,path.length-3)
   if(sign===1&&(i%3===1||i===2)||i===4&&sign<0)continue
   const spread=(2.9+4.79*rand())*sign
   const branch=path.slice(where-1,where+3).map(([x,y,z,w,h],k)=>{
    const r=[.43,.88,.56,.37][k]
    const cross=[.038,.41,.73,.94][k]*spread*(i===3 ? .47 : 1)
    const travel=[0,.16,.32,.96][k]
    return [x+cross*dz+travel*dx,[y*.94,.79*y+.06,.47*y+.22,-.49][k],z-cross*dx+travel*dz,r*w*.53,r*h*.91]
   })
   sweep(branch,{n:13,steps:15,root:true,ripple:.64})
  }
  if(i>6)continue
  // A lifted wooden fillet moves with the parent plate and rolls from
  // its crest down one flank. The base and tip both merge into the wood.
  const ridge=path.slice(0,-1).map(([x,y,z,w,h],k,arr)=>{
   const f=k/(arr.length-1),side=w*(.41+.19*cos(i+f*3))
   const tilt=smoothstep(f,0,.63),off=h*(.27+.57*sin(f*PI))
   return [x+dz*side+dx*off*(1-tilt),y+tilt*off-.83*smoothstep(f,.68,1),z-dx*side+dz*off*(1-tilt),
    .27*w,.28*h]
  })
  sweep(ridge,{n:11,steps:22,root:true,heart:.32})
 }
}


// Short cross-grain fractures along the ragged edge. A few roots lie
// almost buried, with just enough of a crown to show between grass tufts.
function fractures({sweep}){
 const lip=(path,n=11,tear=.49)=>sweep(path,{n,steps:12,tear,heart:.36,side:[0,0,1]})
 lip([[-5.88,10.4,-1,1.37,1.33],[-6.42,13.1,.41,.87,.81],[-6.28,16.61,.53,.47,.57],
      [-6.21,17.45,.68,.26,.24]],13,.61)
 lip([[-3.12,10.3,3.43,1.11,1.21],[-2.99,14.6,4.74,.97,.95],[-2.44,14.79,4.74,.59,.61],
      [-2.51,16.08,4.68,.38,.32]],13,.54)
 lip([[1.65,13.8,3.18,1.64,1.17],[2.86,17.23,4.14,1.23,.91],
      [3.03,18.46,4.11,.69,.58],[3.21,19.8,3.7,.46,.44]],12,.57)
 lip([[4.72,11.89,2.11,1.8,.96],[5.34,14.87,2.24,1.46,1.23],[5.41,16.6,1.78,1.04,1.26],
      [6.37,18.81,1.42,.74,.41],[7.09,19.91,1.26,.29,.24]],16,.67)
 lip([[7.43,20.4,-.95,.83,.82],[8.84,21.71,-.41,.68,.71],
      [10.44,22.75,.45,.47,.57],[11.04,22.95,.41,.31,.27]])
 lip([[12.41,16.13,.68,.71,1.08],[14.78,17.23,1.21,.51,.61],[15.32,18.3,1.48,.21,.29]])
 lip([[15.04,17,.18,1.2,.73],[17.25,17.62,.64,.57,.55],[18.07,18.2,1.6,.28,.33]])
 lip([[14.69,15.99,1.13,.8,.71],[16.71,15.89,1.97,.53,.49],[17.37,15.27,2.46,.38,.27]])
 lip([[7.45,13.4,1.44,1.16,.95],[9.53,14.32,1.84,.84,.67],[12.26,15.21,2.39,.31,.27]])
 lip([[3.32,6.32,4.71,1.19,1.03],[2.88,11.15,5.59,1.15,1.34],
      [2.94,15.73,5.84,1.23,1.05],[3.27,18.26,5.12,.79,.73],[3.71,19.76,4.81,.38,.41]],19,.72)
 lip([[-1.28,6.84,4.87,1.32,1.03],[-1.36,10.61,6.14,.92,1.03],[-.76,13.46,6.31,.78,.61],
      [-.51,16.72,6.31,.46,.38]],14,.74)
 const fork=(path,tear=.5,ripple=.72)=>{
  const end=path.at(-1),previous=path.at(-2)
  path.push([end[0]+.37*(end[0]-previous[0]),-.78,end[2]+.37*(end[2]-previous[2]),.33,.33])
  sweep(path,{n:14,steps:16,tear,root:true,heart:.21,ripple})
 }
 fork([[-14.81,2.38,5.46,1.38,.87],[-18.1,2.42,7.87,1.41,1.27],
       [-21.54,1.54,9.18,.84,.92],[-24.62,.78,9.38,.66,.46]],.31)
 fork([[-21.31,1.27,10.8,.82,.68],[-24.82,1.24,10.92,1.22,.61],
       [-25.57,.74,13.13,.84,.64],[-27.22,.68,13.94,.51,.51],[-30.43,-.28,15.29,.42,.48]])
 fork([[-9.47,2.5,11.87,1.94,1.37],[-12.7,1.57,12.4,1.36,.94],
       [-15.24,.81,15.24,1.27,.83],[-17.98,.47,18.32,.73,.65]],.52,.52)
 fork([[-9.98,1.27,14.31,.81,.82],[-11.01,1.11,16.21,.74,.87],
       [-12.1,.71,18.41,.62,.62],[-13.67,-.2,22.22,.23,.36]])
 fork([[1.02,2.49,10.58,.87,.86],[-.74,1.56,13.41,1.09,1.01],
       [-2.27,1.08,15.94,.81,.81],[-3.86,.58,18.43,.57,.64],[-5.74,.21,19.93,.44,.39]],.73)
 fork([[-.74,1.33,15.61,.87,.61],[-1.67,.91,18.79,.82,.62],
       [-3.46,.64,20.71,.69,.52],[-5.21,.12,22.39,.49,.46]])
 fork([[4.12,2.69,8.82,.91,.72],[5.11,1.82,11.24,1.07,1.03],
       [5.28,1.33,14.26,.73,1],[6.44,1.21,16.72,.61,.79],[8.14,.15,18.37,.43,.52]])
 fork([[7.79,1.39,10.71,.78,.81],[9.96,.88,12.99,.79,.84],
       [12.87,.51,15.64,.92,.79],[14.62,.21,16.15,.61,.43]],.36,.38)
 fork([[10.43,4.61,3.72,1.61,1.11],[12.71,3.57,5.09,1.2,1.08],
       [15.65,1.88,6.39,.87,.81],[19.21,.29,9.82,.62,.57]],.72)
}

// The same torn ends and along-grain brushwork in two lighter silhouettes.
function snag({sweep,rand}){
 const a=rand()*1.8-.64,b=.46+rand()*.62,s=.81+.29*rand()
 sweep([[0,-.45,0,2.1*s,2.21*s],[.18,1.8,.04,1.64*s,1.37*s],[.1,4.6,.31,1.22*s,1.23*s],
  [.41*a,6.54,.46,1.05*s,1.04*s],[a,8.89,b,.89*s,.72*s]],
  {n:19,steps:12,tear:1.74,side:[0,0,1]})
 for(let i=0;i<3;i++){
  const phi=i*2.14+rand()*.41,x=cos(phi),z=sin(phi),h=i?8.6+rand()*1.41:10.3
  sweep([[.41*a,4.7,.31,.7,.83],[.63*a+.58*x,6.89,.52+.47*z,.72,.61],
   [a+.67*x,h-.86,b+.66*z,.51,.4],[a+.85*x,h,b+.73*z,.17,.21]],{n:8,steps:6,side:[0,0,1],tear:.74})
 }
 for(let j=0;j<7;j++){
  const phi=j*turn/7+.35*rand(),x=cos(phi),z=sin(phi)
  const tip=3.41+2.5*rand()
  sweep([[.62*x,4.2+rand(),.62*z+.25,.31,.27],[1.38*x,1.87,1.38*z,.71,.56],
   [2.31*x,.82,2.61*z,.66,.61],[tip*x,-.22,tip*z,.17,.23]],{n:8,steps:7,root:true})
 }
}

function log({sweep,rand}){
 const side=[0,0,1]
 sweep([[-7.57,-.43,0,.56,.54],[-4.47,.42,.15,.83,.91],[-2.41,.81,.31,.89,1.17],
  [.51,.99,.21,1.31,1.26],[3.1,1.43,-.16,1.42,1.56],[6.17,1.7,-.06,1.62,1.38]],
  {n:28,steps:22,tear:2.41,side})
 for(let i=0;i<9;i++){
  const a=turn*i/9+.24*rand(),x=cos(a),z=sin(a)
  const h=6.4+1.72*rand()
  sweep([[1.2,1.19+.52*x,.57*z,.43,.36],[3.5,1.49+1.34*x,1.22*z,.45,.55],
   [5.24,1.93+1.56*x,1.49*z,.51,.39],[h,1.85+1.41*x,1.69*z,.49,.42]],{n:10,steps:9,tear:1.21,side})
 }
 sweep([[.03,.86,.31,.63,.6],[1.33,1.42,1.21,.65,.62],[2.47,1.84,1.69,.48,.38],
  [3.05,2.87,2.3,.33,.28]],{n:11,steps:9,tear:.71,side})
 sweep([[1.1,1.2,-.17,.65,.61],[3.24,.63,-1.07,.68,.5],[4.47,.28,-1.91,.51,.4],
  [6.76,-.31,-2.62,.23,.27]],{n:12,steps:9,root:true})
 // Split the low end into grounded strands along the lay of the wood.
 for(const sign of [-1,1]){
  sweep([[-7.3,-.37,sign*.47,.17,.18],[-5.55,.4,sign*.64,.33,.39],
   [-3.61,.76,sign*.81,.29,.34],[-1.68,.75,sign*.77,.24,.31]],{n:10,steps:9,side})
 }
 // Outward chips break the circular section. Keep the bottom tongue
 // tucked under the soil on both slopes, even under the longest end.
 sweep([[2.8,.99,-.11,.81,.56],[5.71,.37,.24,.94,.53],[7.25,.19,.14,.79,.53],
  [8.33,-.24,-.06,.31,.34]],{n:10,steps:9,side,tear:.58})
 for(const a of [.12,.28,.86,1.47,1.86,2.71,4.1,4.51,5.39,5.71]){
  const x=cos(a),z=sin(a),h=6.74+1.38*rand(),r=.11+.13*rand()
  const flare=1.92+.71*rand(),w=.57+.17*rand()
  sweep([[3.63,1.47+1.27*x,1.14*z,.37,.31],[5.32,1.76+1.65*x,1.57*z,.29,.28],
   [h-w,1.85+1.92*x,1.78*z,r,r*.81],[h,1.94+flare*x,flare*z,.061,.069]],
   {n:6,steps:6,side,tear:.29,heart:.31})
 }
}

/** Root collar at (0,0,0). heightAt is in this local, unscaled frame. */
export function rivenStump({seed=4711,variant='hero',heightAt=()=>0,detail=1}={}){
 detail=T.MathUtils.clamp(detail,.38,1)
 const frame=timber(seed,heightAt,detail,variant)
 if(variant==='snag')snag(frame)
 else if(variant==='log')log(frame)
 else {bole(frame,detail);crown(frame);roots(frame);fractures(frame)}
 const root=new T.Group(),wood=new T.Mesh(frame.geometry(),silverWood(variant))
 wood.name=variant==='snag'?'风化残桩':variant==='log'?'劈裂倒木':'断裂巨木'
 wood.userData.solidOccluder=true
 root.add(wood)
 return root
}
