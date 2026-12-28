import * as T from 'three'
import {scene} from '../../materials/batches.js'
import {light,washGLSL} from '../../lighting/light.js'
import {valleyLight} from '../../materials/valley.js'
import {daleGLSL} from '../../materials/gouache.js'
import {dabGLSL} from '../../materials/grain.js'
import {wind} from '../../environment/wind.js'
import {skyCamera} from '../../camera/sky.js'
import {highClouds} from './high-clouds.js'
import {overhead} from './sunbreaks.js'
import {visibleIndices} from '../../core/visible-indices.js'

const {sin,cos}=Math
const {smoothstep:smooth,lerp}=T.MathUtils

// A continuous spherical wash carries the sky behind the moving banks.
// Projecting the mountain brush onto three planes avoids a longitude seam.
function firmament(stain){
 const mat=new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,
  uniforms:{sky:light.sky,beam:light.beam,stain},
  vertexShader:`
   varying vec3 ray;
   void main(){
    ray=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
   }`,
  fragmentShader:`
   ${dabGLSL}
   varying vec3 ray;
   uniform vec3 beam,sky;
   uniform sampler2D stain;
   void main(){
    vec3 d=normalize(ray),p=d*vec3(.49,.89,.49);
    float streak=dot(d*d,vec3(texture2D(stain,p.zy).g,texture2D(stain,p.xz).g,texture2D(stain,p.xy).g))-.46;
    float gust=dab(vec2(d.x+.33*d.z,d.y-.31*d.x)*vec2(6.,12.))-.5;
    float a=d.y+.054*gust+.072*streak;
    float facing=clamp(dot(d,beam),0.,1.);
    float halo=facing*facing;
    vec3 blue=mix(vec3(.836,.891,.959),vec3(.607,.739,.88),smoothstep(-.04,.35,a));
    blue=mix(blue,vec3(.232,.422,.634),smoothstep(.26,.91,a));
    blue+=.178*streak+.044*gust+vec3(.24,.164,.073)*halo;
    vec3 peach=mix(vec3(.988,.705,.507),vec3(.423,.422,.601),smoothstep(.024,.53,a));
    vec3 day=mix(blue,peach+vec3(.188,.103,.042)*halo,.86*sky.y);
    // The solar disc belongs behind the weather. Even a narrow curl
    // can hide the disc itself while the adjacent sky still glows.
    float aureole=exp(-13.*(1.-facing))*.22+exp(-180.*(1.-facing))*.43;
    float disc=1.-smoothstep(.0034,.0057,length(d-beam));
    day+=vec3(1.,.88,.62)*aureole;
    day=mix(day,vec3(1.,.993,.948),disc);
    vec3 night=mix(vec3(.168,.247,.35),vec3(.049,.093,.19),smoothstep(-.045,.45,a));
    gl_FragColor=vec4(mix(night+.074*streak,day,sky.x),1.);
   }`
 })
 const dome=new T.Mesh(new T.SphereGeometry(61500,40,20),mat)
 dome.name='山隙天光'
 dome.renderOrder=-1
 return dome
}

function scuddingClouds(world){
 const banks=highClouds(world)
 const frustum=new T.Frustum(),local=new T.Matrix4(),clip=new T.Matrix4()
 let last=0,travel=0
 const low=overhead(world)
 banks.push(low)
 // Cull the visible brushwork independently of the illuminated column.
 // The cloud behind the observer may still filter the light in front.
 function update(seconds,eye,lowTime){
  travel+=(seconds-last)*wind.value/.3
  last=seconds
  clip.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
  for(const bank of banks){
   const {cloud,brush,bounds}=bank
   bank.update(bank===low?lowTime:travel)
   frustum.setFromProjectionMatrix(local.multiplyMatrices(clip,brush.matrixWorld))
   // Avoid using root.visible or brush.visible for camera culling.
   // The cloud projectors read those as physical weather switches.
   cloud.content.visible=brush.visible&&frustum.intersectsBox(bounds)
  }
 }
 return {banks,update}
}

// A tile of blunt gouache marks. Reuse the same broken edges from the
// sky wash down to the gullies, independent of the walkable ground paint.
// The channels carry pigment and brush pressure, never baked lighting.
function mountainBrush(){
 const size=512
 let seed=5379
 const rand=(a,b)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
 const sheet=document.createElement('canvas')
 sheet.width=sheet.height=size
 const c=sheet.getContext('2d')
 c.fillStyle='#777777';c.fillRect(0,0,size,size)
 for(const [count,span,weight] of [[304,115,.87],[622,58,.7],[1032,21,.58]]){
  for(let i=0;i<count;i++){
   const x=rand(0,size),y=rand(0,size),w=span*rand(.51,1.39),h=w*rand(.21,.54)
   const angle=rand(-.63,.61)+.29*sin(.11*x+.065*y),skew=rand(-.21,.24)
   const path=new Path2D()
   for(const side of [1,-1])for(let j=0;j<=8;j++){
    const t=side*(j/4-1)
    const v=skew*t+side*(.2+.28*(1.-t*t)+rand(-.14,.14))
    path.lineTo(w*(t*.5+rand(-.09,.09)),v*h)
   }
   path.closePath()
   const load=rand(0,1)
   c.fillStyle='rgb('+Math.round(rand(16,232))+','+Math.round(16+207*load)+',128)'
   c.globalAlpha=weight*rand(.55,1)
   // Wrap the entire impression, including the two split hairs at its lip.
   const lip=h*rand(-.54,.54)
   for(const X of [x,x<size/2?x+size:x-size])for(const Y of [y,y<size/2?y+size:y-size]){
    if(X< -w||Y< -w||X>size+w||Y>size+w)continue
    c.save();c.translate(X,Y);c.rotate(angle);c.fill(path)
    c.fillRect(-.47*w,lip,.81*w,.064*h);c.fillRect(-.31*w,lip+.093*h,.91*w,.046*h)
    c.restore()
   }
  }
 }
 const map=new T.CanvasTexture(sheet)
 map.wrapS=map.wrapT=T.RepeatWrapping
 return {value:map}
}

// Ridge heights are tangent slopes above the pass. Offsetting alternate
// crests lets one flank hide behind the next as the player turns or climbs.
const shoulders=[
 [
  [-.7242,.0671],[-.6015,.0482],[-.5437,.0241],[-.4944,.0101],[-.4452,.0006],[-.4071,-.0112],
  [-.3698,-.0169],[-.3384,-.0181],[-.307,-.0135],[-.2723,-.0156],[-.236,-.0128],[-.1858,-.0208],
  [-.1382,-.015],[-.0892,-.0102],[-.0625,-.0072],[-.0288,-.0102],[.0149,-.0033],[.0555,-.0043],
  [.091,.0006],[.1117,-.0033],[.217,-.011],[.2899,-.0212],[.3757,-.0123],[.3954,-.014],
  [.4275,-.0048],[.4886,.0023],[.5294,.0031],[.5452,.009],[.5942,.0111],[.619,.0206],
  [.7344,.0383]
 ],
 [
  [-.7215,.1063],[-.5863,.1003],[-.4868,.1014],[-.4417,.0967],[-.4132,.0794],[-.3734,.069],
  [-.3548,.0612],[-.3328,.0424],[-.307,.0418],[-.2776,.0252],[-.2424,.0274],[-.2314,.0217],
  [-.1699,.0074],[-.1506,.0006],[-.093,.0016],[-.0595,-.0043],[-.0387,-.0043],[-.0109,.0056],
  [.0089,.0095],[.0535,.0075],[.1675,-.0238],[.2992,-.0259],[.3531,-.0124],[.3756,-.0104],
  [.3997,.0042],[.4433,.0077],[.4543,.013],[.4764,.0137],[.5357,.0225],[.5868,.0324],
  [.6025,.0313],[.6178,.0405],[.7296,.0841]
 ],
 [
  [-.7166,.1761],[-.5856,.1687],[-.515,.161],[-.468,.160],[-.439,.156],
  [-.406,.148],[-.353,.144],[-.326,.136],[-.302,.136],[-.298,.129],[-.276,.129],
  [-.269,.122],[-.244,.12],[-.232,.11],[-.182,.106],[-.149,.094],[-.128,.093],
  [-.099,.082],[-.084,.082],[-.068,.074],[-.066,.067],[-.045,.061],
  [-.008,.051],[.023,.038],[.0533,.033],[.0997,.0153],[.1884,-.0081],[.3543,-.0189],[.4109,.0168],
  [.4449,.0254],[.471,.0286],[.4922,.0386],[.5179,.0381],[.5396,.046],[.5631,.047],
  [.5935,.0582],[.6191,.0619],[.7457,.097]
 ],
 [
  [-.7303,.1346],[-.456,.1305],[-.3373,.1146],[-.2734,.1067],[-.19,.1041],[-.1136,.0803],
  [-.0207,.0546],[.0996,.0251],[.1571,.0172],[.2719,-.0013],[.3498,.0089],[.3805,.0189],
  [.4196,.0275],[.4368,.0433],[.4505,.0439],[.476,.0537],[.5043,.0546],[.5287,.0723],
  [.5483,.0698],[.5671,.0747],[.583,.074],[.6048,.0816],[.6153,.081],[.7482,.1052]
 ],
 [
  [-.7335,.1349],[-.4325,.1224],[-.3065,.1404],[-.2662,.1375],[-.2218,.1072],[-.1513,.0799],
  [-.0503,.0545],[.0287,.034],[.1232,.0133],[.2343,.0159],[.2948,-.0022],[.3577,.0301],
  [.4064,.0457],[.4483,.0562],[.4666,.0713],[.4959,.072],[.5244,.0842],[.5361,.0961],
  [.5602,.098],[.5671,.1121],[.6014,.1159],[.6127,.1236],[.7503,.1481]
 ]
]
function slope(angle,layer){
 const profile=shoulders[layer],last=profile.length-1
 const a=T.MathUtils.clamp(angle,profile[0][0],profile[last][0])
 let i=1
 while(i<last&&a>profile[i][0])i++
 const [x0,y0]=profile[i-1],[x1,y1]=profile[i]
 const face=lerp(y0,y1,(a-x0)/(x1-x0))
 const back=.073+.033*layer+.062*sin(angle*3-2*layer)+.045*cos(angle*7+layer)+.013*sin(angle*19+layer*5)
 return lerp(face,back,smooth(Math.abs(angle),.64,1.25))
}

const radii=[245,325,462,656,902]
function ridgeForm(a,k){
 const radius=radii[k]*(1+.07*sin(a*5+k*4)+.041*cos(a*13+k*7))
 const lip=.00071*sin(189*a+3*k)+.00045*cos(374*a-9*k)+.00056*sin(613*a-4*k)
 const foothill=k===0?.002*cos(31*a)+.0016*sin(21*a+1.13):0
 const hollow=k>2?-.031*(1-smooth(a,-.17,.28)):0
 const peak=slope(a,k)
 // The long step of a broken ridge survives the aerial wash. Fine
 // chips decrease in amplitude on successive mountain chains.
 const notch=(.0052*Math.abs(sin(53*a+2*k))-.0035*Math.abs(cos(112*a-k))+
  .0025*sin(24*a-1.7*k))*(k===0?.4:k>2?.68:1)
 const bluff=smooth(a,-.68,-.48)*(1-smooth(a,-.061,.12))
 const chips=1-.77*bluff
 const height=10+radius*(peak+(lip+notch)*chips+foothill+hollow)
 // The scree at the toe averages the narrow cracks in the summit.
 // Keep the cuts sharp at the skyline without dragging them down the wall.
 let broad=peak
 for(const d of [.014,.026,.039])broad+=slope(a-d,k)+slope(a+d,k)
 const base=10+radius*(broad/7+foothill+hollow)
 return {radius,height:Math.max(-3,height),base:Math.max(-3,base)}
}

// Three ledges cut into each face at different levels. Their widths and
// elevation vary with the faults, giving the crests and gullies real depth.
function strata(u,fault){
 const cut=(a,b)=>T.MathUtils.clamp((u-a)/(b-a),0,1)
 return .19*cut(.22,.62)+(.16+fault)*cut(.518,.579)+.114*cut(.589,.811)+
  (.22-fault*.46)*cut(.749,.792)+.069*cut(.79,.924)+(.247-fault*.54)*cut(.928,.976)
}
// The ridges run into the meadow in oblique spurs, each defined by
// stations along its crest [z,x,elevation,left run,right run]. Let their
// sides sink into the actual triangle surface, outside the flight bounds.
function foothills(points,bands,ids,heightAt){
 function spur(stations,phase){
  const across=23
  let row=0
  for(let i=1;i<stations.length;i++){
   const a=stations[i-1],b=stations[i]
   const count=Math.ceil((b[0]-a[0])/1.96)
   for(let j=i===1?0:1;j<=count;j++,row++){
    const t=j/count
    const [z,center,crest,left,right]=a.map((value,k)=>lerp(value,b[k],t))
    const meander=1.12*sin(.239*z+phase)+.68*cos(.443*z-phase)+.21*sin(1.31*z)
    for(let s=0;s<across;s++){
     const u=2*s/(across-1)-1,dist=Math.abs(u)
     const x=center+meander+u*(u<0?left:right)
     const ratio=Math.min(1,164/-z,96/Math.abs(x))
     const edge=heightAt(T.MathUtils.clamp(x*ratio,-96,96),Math.max(-164,z*ratio))
     const r=Math.hypot(x,z),rim=r*ratio,summit=ridgeForm(Math.atan2(x,-z),0)
     const outer=T.MathUtils.clamp((r-rim)/(summit.radius-rim),0,1)
     const join=lerp(edge,summit.base,outer)
     const ground=lerp(edge,-9,smooth(-z,164,217))-.64-9*smooth(r-rim,0,25)*smooth(dist,.73,1)
     const glide=.48+.14*cos(.089*z+phase)
     const cut=smooth(dist,glide,glide+.17)
     const taper=1-.52*dist-.21*cut-.27*dist*dist
     const chip=.27*sin(.41*x+.11*z)+.18*cos(.22*x-.73*z)+.27*sin(.61*x+.17*z)+.13*cos(1.08*x+.83*z)
     const y=lerp(ground,crest+chip,taper)
     const p=points.length/3
     points.push(x,y,z)
     const raised=smooth(y-join,0,1.47+outer*3.8)
     bands.push(outer,.52+.103*chip,1,raised)
     if(s&&row)ids.push(p-across-1,p-1,p-across,p-1,p,p-across)
    }
   }
  }
 }
 spur([[-254,-157,-12,57,63],[-228,-134,18,53,72],[-193,-99,15.7,49,67],
  [-172,-84,12.8,43,51],[-148,-63,9.3,32,42],[-136,-49,6.1,28,30],
  [-125,-46,5.31,22,24],[-116,-41,3.51,19,18],[-112,-37,.79,16,15]],2.6)
 spur([[-234,-89,-12,42,72],[-207,-76,11.5,41,56],[-173,-56,10.6,34,41],
  [-156,-42,8.34,23,31],[-141,-32,6.72,17,23],[-132,-22,4.83,16,16],
  [-120,-19,1.1,12,13]],7.4)
 spur([[-252,155,-12,58,66],[-220,143,18,53,52],[-183,117,14.3,47,45],
  [-156,101,11.6,51,41],[-141,93,9.1,38,42],[-134,86,7.31,32,31],
  [-124,79,4.28,25,34],[-114,73,1.22,22,28]],4.1)
 spur([[-227,117,-12,71,46],[-188,105,12,54,42],[-171,85,9.1,53,38],
  [-154,78,8.8,37,37],[-136,65,6.36,31,26],[-126,57,3.74,18,24],
  [-118,50,1.13,13,15]],9)
}

function uplands({mesh,heightAt},stain){
 const land=mesh.geometry,{widthSegments:w,heightSegments:h}=land.parameters
 const {position:p,pigments,normal}=land.attributes,rim=[],points=[],bands=[],ids=[]
 for(let i=0;i<w;i++)rim.push(i)
 for(let j=0;j<h;j++)rim.push(j*(w+1)+w)
 for(let i=w;i>0;i--)rim.push(h*(w+1)+i)
 for(let j=h;j>0;j--)rim.push(j*(w+1))
 const columns=[]
 for(const [slot,at] of rim.entries()){
  const x=p.getX(at),z=p.getZ(at),y=p.getY(at)
  points.push(x,y,z);bands.push(0,pigments.getX(at),pigments.getZ(at),0)
  // Keep every exact ground vertex in the seam, spacing the far folds
  // at a coarser interval without deleting any corner of the first ring.
  const step=slot<w?2:3
  if(slot%step===0||slot===w||slot===w+h||slot===w*2+h)columns.push({x,y,z,slot})
 }
 const n=rim.length
 // The main skyline includes cuts a few metres across. Split long
 // intervals without adding any T-junctions at the ground perimeter.
 const samples=[]
 for(const [i,a] of columns.entries()){
  const b=columns[(i+1)%columns.length]
  const turn=Math.abs(Math.atan2(a.x*b.z-a.z*b.x,a.x*b.x+a.z*b.z))
  const count=Math.ceil(turn/(a.z< -93?.0034:.023))
  samples.push(a)
  for(let j=1;j<count;j++){
   const t=j/count,slot=Math.min(n-1,Math.round(lerp(a.slot,b.slot||n,t)))
   samples.push({x:lerp(a.x,b.x,t),z:lerp(a.z,b.z,t),y:lerp(a.y,b.y,t),slot})
  }
 }
 // Carry each edge exactly to the next patch. A pebble on the edge must
 // not extend radially for hundreds of metres, so progressively average
 // the starting contour as the distance from the playable area increases.
 function shoulder(slot,radius){
  let sum=0
  for(let i=-radius;i<=radius;i++)sum+=p.getY(rim[(slot+i+n)%n])*(radius+1-Math.abs(i))
  return sum/((radius+1)**2)
 }
 // Walk outward through the near plateau, the two western escarpments
 // and the cooler walls on the opposite side of the valley.
 const rows=[.018,.042,.083,.128,.192,.267,.361,.472,.587,.705,.782,.835,.873,.898,.928,.969,1]
 for(let k=1;k<=4;k++)for(const t of [.153,.326,.518,.579,.671,.749,.792,.928,.976,1])rows.push(k+t)
 rows.push(5.28)
 for(const [index,{x,y,z,slot}] of samples.entries()){
  const next=samples[index+1]?.slot??n
  const base=n+index*rows.length,beyond=n+((index+1)%samples.length)*rows.length
  for(let i=slot;i<next;i++)ids.push(i,(i+1)%n,base)
  ids.push(next%n,beyond,base)
  const rad=Math.hypot(x,z),a=Math.atan2(x,-z)
  const near=shoulder(slot,9),mid=shoulder(slot,25),broad=shoulder(slot,63)
  const forms=radii.map((_,k)=>ridgeForm(a,k))
  forms.unshift({radius:rad,height:y,base:y})
  forms.push({radius:1265,height:-34,base:-34})
  for(const [i,ring] of rows.entries()){
   const level=Math.floor(ring),u=ring-level,v=forms[level],b=forms[level+1]
   const r=lerp(v.radius,b.radius,u)
   const lower=lerp(v.height,v.base,smooth(u,0,.241))
   const upper=lerp(b.base,b.height,smooth(u,.754,1))
   const hollow=level?Math.min(v.base,b.base)*.38+7:1
   const length=r*.015
   const skew=(.047*sin(8*a+2.44*level)-.028*cos(4*a-1.8*level)+.011*sin(21*a+level))*sin(u*Math.PI)*smooth(ring,0,1.9)
   const x1=r*sin(a+skew),z1=-r*cos(a+skew)
   const wrinkle=.33*sin(.15*x1+.096*z1)+.24*sin(.27*z1-.133*x1)+.21*cos(.57*x1+.07*z1)
   const fold=.76*cos(47*a+7.31*ring)+.37*sin(19*a+5.83*ring)+.23*cos(68*a-6.12*ring)
   const reach=r-rad
   const edge=lerp(lerp(y,near,smooth(reach,0,6)),mid,smooth(reach,3,13))
   const baseY=level?lower:lerp(edge,broad,smooth(reach,11,37))
   const roll=1.71*sin(.067*x1+.090*z1)*cos(.083*z1)+.83*sin(.109*x1-.068*z1)+.36*sin(.121*z1+.16*x1)
   const ramp=lerp(baseY,upper,u)-hollow*sin(u*Math.PI)
   const bottom=Math.max(-7,Math.min(v.base,b.base)*.48-5)
   const toe=lerp(lower,bottom,Math.min(1,u/.326))
   const fault=.083*sin(18*a+level*3.13)+.047*cos(83*a+level*5.3)
   const cliff=lerp(toe,upper,strata(u,fault))
   const wall=level>0&&level<5?.62:0
   const crest=1-smooth(u,.8,.992)
   const escarpment=level===2?smooth(a,-.69,-.48)*(1-smooth(a,-.04,.095)):0
   const rock=(.19*wrinkle+fold*(.12+.69*sin(u*Math.PI)))*(.13+.87*crest)*(1-.6*escarpment)
   let height=lerp(ramp,cliff,wall)+roll*smooth(reach,0,15)*(1-smooth(ring,.5,1))+
    length*rock*smooth(ring,0,1.7)*Math.min(1,(1-u)*17.4,u*17.4)
   if(escarpment){
    // On the western face a sloping turf shelf overhangs a broad
    // fracture. Vary the height and setback of each buttress independently.
    const cap=b.height-1.05-1.26*Math.abs(sin(16*a))-.27*wrinkle
    const base=lerp(v.height,b.height,.34)-7
    const split=Math.abs(sin(29*a+.49))+Math.abs(cos(54*a+.72))
    const face=lerp(base,cap,smooth(u,.51,.959))+(split-.83)*3.1+.31*wrinkle
    const shelf=lerp(cap,b.height,smooth(u,.928,1))
    const lip=lerp(face,shelf,smooth(u,.792,.922))
    height=lerp(height,lip,escarpment*smooth(u,.29,.64))
   }
   if(!level){
    // The exposed foot of the escarpment dips under an eroded turf lip.
    const width=1.-smooth(Math.abs(a),.57,1.04)
    const shelf=.72+.37*cos(16*a)+.24*sin(51*a)
    const drop=.37*(1-u)+shelf*(1-smooth(u,.84,.96))
    height=lerp(height,upper-drop*(3.77+.071*upper)+.36*wrinkle,width*smooth(u,.55,.83))
   }
   points.push(x1,height,z1)
   const fade=smooth(reach,0,7)
   bands.push(ring,lerp(pigments.getX(rim[slot]),.48,fade),lerp(pigments.getZ(rim[slot]),.94,fade),0)
   if(i>0)ids.push(base+i-1,beyond+i-1,base+i,beyond+i-1,beyond+i,base+i)
  }
 }
 foothills(points,bands,ids,heightAt)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('ridge',new T.Float32BufferAttribute(bands,4))
 g.setIndex(ids)
 g.computeVertexNormals()
 for(const [i,j] of rim.entries())g.attributes.normal.copyAt(i,normal,j)
 const material=new T.ShaderMaterial({
  uniforms:{sky:light.sky,beam:light.beam,brush:stain,
   sod:mesh.material.uniforms.brush,strokeScale:mesh.material.uniforms.strokeScale},
  vertexShader:`
   attribute vec4 ridge;
   varying vec3 world,normalAt;
   varying float band,pigment,soilCover,apron;
   void main(){
    world=position;normalAt=normal;band=ridge.x;pigment=ridge.y;soilCover=ridge.z;apron=ridge.w;
    gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   ${dabGLSL}
   uniform vec3 beam,sky;
   ${washGLSL}
   ${valleyLight}
   uniform sampler2D brush,sod;
   uniform float strokeScale;
   ${daleGLSL}
   varying vec3 world,normalAt;
   varying float band,pigment,soilCover,apron;
   void main(){
    vec3 plane=normalize(cross(dFdx(world),dFdy(world)));
    vec3 n=normalize(mix(normalAt,plane,.26*smoothstep(.78,1.95,band)));
    float face=dot(n,beam),sun=smoothstep(-.21,1.,face);
    float dist=length(world-cameraPosition);
    float high=smoothstep(.11,.655,band);
    // A horizontal stroke lays out the pastures. Longer broken loads
    // follow the change in grade where the stone comes through.
    vec2 p=world.xz;
    vec2 angle=normalize(p);
    float relief=.29*(1.-smoothstep(.72,1.6,band));
    vec2 front=vec2(p.x,world.y-.2*abs(p.x)+relief*(abs(p.y)-245.));
    vec2 side=vec2(p.y,world.y-.17*abs(p.y)+relief*(abs(p.x)-245.));
    float mixAxis=angle.x*angle.x;
    vec2 block=mix(texture2D(brush,front*.0053).rg,texture2D(brush,side*.0053).rg,mixAxis)-.47;
    vec2 split=mix(texture2D(brush,front*.0115).rg,texture2D(brush,side*.0115).rg,mixAxis)-.47;
    float laid=1.-smoothstep(.16,.97,band);
    block=mix(block,texture2D(brush,p*.0115).rg-.47,laid);
    split=mix(split,texture2D(brush,p*.029).rg-.47,laid);
    float drag=block.x,dry=block.y,tooth=split.x;
    float fold=dab(.019*p+.23*tooth);
    float edge=clamp(.86*fold+.77*dry+.65*drag+.41*tooth,.0,1.);
    vec2 flatMark=texture2D(brush,p*.067).rg-.47;
    float earth=flatMark.y;
    vec2 stipple=mix(texture2D(brush,front*.051).rg,texture2D(brush,side*.051).rg,mixAxis)-.47;
    stipple=mix(stipple,flatMark,laid);
    float field=pigment+.17*earth+.138*stipple.y+.164*stipple.x+.108*dry;
    vec3 turf=meadowInk(field);
    float facing=face;
    // Carry the dale's pasture and vertical slate marks over the join.
    // Neither the stream bed nor its shoreline reaches the outer rim.
    if(band<.41||apron>0.){
     float contact=max(apron,1.-smoothstep(.039,.41,band));
     float bank,chip;
     vec3 load=slopeInk(sod,world/strokeScale,n,vec3(pigment,3.,soilCover),0.,bank,chip);
     turf=mix(turf,load,contact);
     facing=mix(face,brokenPlane(face+.071*chip),.48*contact);
    }
    vec3 grass=valleyAir(meadowLight(turf,facing,opening(world),0.),world);
    // Follow the inclined rock bedding in world space. Weathered faces
    // share a broad orientation, broken locally by the mesh and pigment.
    vec2 hi=vec2(dot(p,vec2(.84,.52)),world.y+.23*p.x-.061*p.y);
    vec2 plates=texture2D(brush,hi*vec2(.0087,.026)+.096*block).rg-.46;
    float terrace=smoothstep(.27,.86,.42*n.y+.59*dry+.39*plates.g+.42*tooth+.11*fold);
    float bedding=smoothstep(.13,.71,.318+.45*plates.g+.21*dry+.09*fold);
    vec3 plate=normalize(vec3(-angle.x+.83*plates.x,.31+.57*bedding,-angle.y+.72*plates.y));
    float bluff=smoothstep(2.37,2.82,band)*(1.-smoothstep(3.01,3.22,band));
    float wall=smoothstep(-.27,.93,dot(beam,normalize(mix(plate,n,.53+.34*bluff))));
    // Broad stepped cuts, then smaller marks within the same plane.
    float rift=smoothstep(.32,.58,.46*wall+.22*face+.18*bedding+.26*dry);
    float cut=mix(wall,rift,.36);
    vec3 rock=mix(vec3(.196,.302,.423),vec3(.485,.587,.625),.76*cut+.24*edge);
    rock=mix(rock,vec3(.439,.561,.505),terrace*.32*wall);
    rock+=.117*drag+.133*tooth+.063*dry+.069*plates.x+.039*(fold-.5)+.081*stipple.x*(1.-smoothstep(.77,2.26,band));
    vec3 shade=mix(vec3(.466,.606,.682),vec3(.715,.796,.899),smoothstep(1.46,4.91,band));
    float opposed=smoothstep(-.22,.43,-dot(angle,beam.xz));
    shade=mix(shade,vec3(.669,.769,.921),.62*opposed);
    float haze=.28+.642*smoothstep(180.,775.,dist)+.091*opposed;
    haze+=.067*(1.-smoothstep(6.,68.,world.y));
    // Mist at the watershed softens the edges of the successive cols.
    float crown=smoothstep(.71,1.,cos(6.2832*band)+.22*drag);
    float veil=smoothstep(2.27,2.97,band)*crown;
    shade=mix(shade,vec3(.698,.775,.854),veil*.325);
    haze+=.109*veil;
    vec3 stone=mix(rock,shade,clamp(haze,.1,.91));
    // A broken grassy lip sits above the darker scarp, picked out
    // only where incident light reaches an upward shelf.
    float lip=smoothstep(.72,.95,n.y+.24*dry+.12*drag);
    float ledges=smoothstep(.45,.78,edge+.23*tooth+.19*fold);
    stone+=vec3(.133,.119,.056)*lip*ledges*sun*(1.-haze)*(1.-smoothstep(2.2,3.8,band));
    // Broken vertical strokes group the cliff planes. The lip takes
    // the same daylight as the meadow, with a cold veil at this range.
    vec2 grain=texture2D(brush,front*vec2(.018,.005)+.075*block).rg-.47;
    float cleft=smoothstep(.30,.64,.44+.48*grain.x+.73*dry+.44*drag);
    vec3 cliff=mix(vec3(.21,.312,.412),vec3(.505,.615,.696),.56*wall+.44*cleft);
    float cap=smoothstep(.916,.946,fract(band)+.025*dry+.017*grain.y);
    cap*=smoothstep(.53,.81,n.y+.18*grain.x);
    vec3 top=mix(vec3(.345,.471,.458),vec3(.729,.772,.441),sun);
    cliff=mix(cliff,top,cap*(.47+.51*cleft));
    stone=mix(stone,mix(cliff,shade,.81*haze),bluff*.87);
    float crack=.46+.67*split.y+.38*block.y;
    float shelf=smoothstep(.62,.83,crack+.48*drag-.37*tooth)*wall*(1.-smoothstep(1.95,3.91,band));
    stone+=vec3(.071,.065,.038)*shelf*terrace;
    float outcrop=smoothstep(.872,.968,band+.041*dry+.033*tooth)*(1.-smoothstep(1.04,1.135,band));
    float sodLight=smoothstep(-.09,.89,dot(n,beam));
    float edgeGrass=smoothstep(.27,.79,.65+.51*drag+.38*plates.y+.23*fold-.16*(1.-n.y));
    vec3 verge=mix(vec3(.317,.427,.414),vec3(.737,.723,.421),sodLight*edgeGrass);
    float knoll=smoothstep(.28,.79,.24+.42*cos(19.*angle.x+2.)+.15*fold+.24*dry+.19*drag);
    stone=mix(stone,verge,.62*outcrop*knoll*(1.-.46*opposed));
    if(apron>0.){
     float grit=texture2D(brush,hi*vec2(.049,.115)+.07*plates).r-.47;
     float shoulder=1.-smoothstep(4.,10.,world.y);
     float ledge=smoothstep(.52,.98,n.y*.51+.43*drag+.41*dry+.64*plates.g+.7*tooth+.25*grit+.17*shoulder);
     float glint=smoothstep(.65,.927,ledge*.68+.44*fold+.32*stipple.y-.38*dry);
     vec3 moss=mix(vec3(.247,.369,.296),vec3(.479,.547,.343),sun);
     moss+=glint*sun*vec3(.213,.186,.088);
     vec3 closeRock=mix(vec3(.201,.298,.378),vec3(.344,.446,.487),sun)+.113*drag+.073*tooth+.086*grit;
     float air=.38+.32*smoothstep(105.,256.,dist)+.18*opposed;
     stone=mix(stone,mix(mix(closeRock,moss,ledge),shade,air),apron);
     // A high viewpoint sees a shorter path through the cold valley air.
     float overhead=smoothstep(.069,.34,(cameraPosition.y-world.y)/dist);
     float veil=smoothstep(35.,131.,dist)*(1.-.88*overhead);
     high=mix(high,veil,apron);
    }
    // Read the high pastures as a broken swathe along the contour.
    // Keep the intervening cuts and the steep sides of the cliffs blue.
    float fell=smoothstep(.32,.66,band)*(1.-smoothstep(1.32,2.19,band));
    vec2 stem=texture2D(sod,p*vec2(.009,.046)+.065*block).rg-.48;
    float terraceY=world.y-.058*p.x+.85*tooth+1.72*dry;
    float crownGrass=smoothstep(.36,.85,.53+.41*cos(.66*terraceY)+.45*stem.y+.27*drag);
    float growth=smoothstep(.67,.968,n.y+.17*stem.x+.08*stipple.x);
    float gaps=smoothstep(.1,.67,fold+.42*stem.x+.21*dry);
    float pasture=fell*growth*gaps*(.18+.82*crownGrass);
    vec3 green=mix(vec3(.269,.385,.302),vec3(.774,.789,.413),sodLight);
    green+=.094*stem.x+.083*tooth;
    stone=mix(stone,mix(green,shade,haze),.94*pasture);
    gl_FragColor=vec4(mix(grass,wash(stone,wall,0.),high),1.);
   }`
 })
 const outer=new T.Mesh(g,material)
 outer.name='苍岭与高坡'
 scene.add(outer)
 const slices=visibleIndices()
 slices.add(outer,47)
 return slices
}
// Whorls of torn cloud sit in different ravines. Marks fill ellipsoids in
// world space so a nearby shoulder can hide only part of a bank at a time.
function passMist(stain){
 const points=[],ids=[],coords=[],tufts=[],tone=[]
 let state=7419
 const r=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
 function roll(angle,distance,y,width,height,body,count){
  const phase=6.28*r(),turn=(r()-.46)*.33
  for(let i=0;i<count;i++){
   const radius=Math.sqrt(r()),a=6.28*r()
   const u=radius*cos(a),v=radius*sin(a),weight=.35+.65*(1-radius*radius)
   const depth=distance+(r()-.5)*width*.49
   const center=angle+u*width*.545/distance
   const lift=.47*v+.088*sin(7*u+phase)+turn*u
   const size=.24+.29*r()**1.41
   const span=width*size*1.13,thick=height*(size*.72+.23*r())+.042*span
   const tilt=.52*turn+(r()-.5)*.34,seed=r()*13
   const k=points.length/3
   for(const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    points.push(depth*sin(center),y+height*lift,-depth*cos(center))
    coords.push(x,z,span,thick)
    tufts.push(tilt,seed,phase,body*weight)
    tone.push(u*.72,v,.36)
   }
   ids.push(k,k+1,k+2,k+2,k+3,k)
  }
 }
 // Azimuth, range, elevation and span in metres, thickness, water, dabs.
 for(const bank of [
  [-0.4453,246,22.77,28.72,3.19,.4,35],
  [-0.4004,279,23.53,30.35,8.07,.49,48],
  [-0.3476,294,22.94,18.49,4.69,.52,28],
  [-0.3241,301,25.7,39.6,20.7,.81,100],
  [-0.2973,313,27.88,24.67,14.67,.63,47],
  [-0.2717,312,22.72,32.2,13.66,.7,57],
  [-.344,254,19.2,52,10.4,.51,70],[-.228,281,19.83,49,8,.51,68],
  [-0.2401,332,25.4,18.89,8.28,.53,39],
  [-0.2247,311,22.8,33.15,16.39,.78,62],
  [-0.1684,385,24.05,28.43,8.84,.52,49],
  [-0.1397,310,15.33,18.87,8.97,.44,46],
  [-0.1036,342,17.17,26.31,12.99,.69,55],
  [-0.0426,292,9.62,45.46,5.83,.45,45],
  [-0.4236,160,8.66,16.45,2.55,.37,40],
  [-0.1915,164,6.75,23.24,2.46,.43,42],
  [-0.0683,170,10.1,14.59,2.54,.39,37],
  [0.3667,470,19.35,42.68,9.85,.42,35],
  [0.4186,402,30.8,64.17,17.34,.64,73],
  [0.4793,555,49.32,71.49,18.57,.65,68],
  [0.566,623,53.55,110.05,19.27,.43,59],
  [0.6278,728,74.14,98.08,25.43,.62,63],
  [0.3942,324,8.41,26.84,7.11,.49,34],
  [0.4516,271,10.41,16.23,7.03,.37,30],
  [0.5268,489,22.32,76.13,9.27,.53,45],
  [0.621,412,22.73,42.35,8.63,.62,51],
  [0.5037,232,4.9,34.04,4.17,.36,35],
  [0.5913,178,8.49,25.94,3.02,.42,42],
  [.461,1418,231,257,84,.55,102],[.411,1389,214,160,71,.38,56],
  [.333,1369,169,172,58,.33,42],[.546,1421,259,213,92,.44,58],
  [-1.45,301,36,82,19,.58,63],[-1.32,343,42,54,23,.7,44],
  [1.63,289,32,65,24,.6,58],[1.86,345,27,89,15,.5,42],
  [2.87,329,37,98,16,.65,61],[3.18,294,31,64,22,.49,54],
  [3.39,335,28,97,13,.58,39]
 ])roll(...bank)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(points,3))
 g.setAttribute('coords',new T.Float32BufferAttribute(coords,4))
 g.setAttribute('tuft',new T.Float32BufferAttribute(tufts,4))
 g.setAttribute('tone',new T.Float32BufferAttribute(tone,3))
 g.setIndex(ids)
 const t={value:0}
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{sky:light.sky,beam:light.beam,stain,t},
  vertexShader:`
   attribute vec4 coords,tuft;
   attribute vec3 tone;
   uniform vec3 sky,beam;
   uniform float t;
   ${washGLSL}
   varying vec4 at;
   varying vec3 ink;
   void main(){
    vec3 center=position;
    // Each ravine supplies short-lived wisps to the same prevailing
    // wind. Three overlapping ages let a ribbon cross a fixed spur
    // without exposing a wrap or leaving its source empty.
    float cohort=mod(floor(tuft.y*2.),3.)-1.;
    float phase=.5+.304*cohort+.116*(fract(tuft.y*2.)-.5);
    float speed=.0127+.0025*sin(tuft.z);
    float age=fract(phase+t*speed);
    float life=smoothstep(.01,.27,age)*(1.-smoothstep(.69,.992,age));
    float drift=(age-.5)*(54.+12.*cos(tuft.z));
    float eddy=.09*t+tuft.z;
    center.xz+=vec2(.91,.41)*drift;
    center.y+=.105*coords.w*cos(.8*eddy+tuft.y)+1.4*sin(.12*drift+tuft.z);
    vec4 p=viewMatrix*vec4(center,1.);
    float a=tuft.x+.051*sin(eddy+tuft.y);
    p.xy+=mat2(cos(a),sin(a),-sin(a),cos(a))*coords.xy*coords.zw*.5;
    gl_Position=projectionMatrix*p;
    at=vec4(coords.xy,tuft.y,tuft.w*life);
    vec3 n=normalize(tone);
    float lit=clamp(.38+.29*beam.y+.34*dot(n,beam)+.13*n.y+.043*sin(tuft.y),.0,1.);
    vec3 color=mix(vec3(.594,.701,.815),vec3(.783,.855,.94),lit);
    ink=wash(color,lit,0.);
   }`,
  fragmentShader:`
   ${dabGLSL}
   varying vec4 at;
   varying vec3 ink;
   uniform sampler2D stain;
   void main(){
    vec2 uv=at.xy;
    vec2 pigment=texture2D(stain,uv*.114+at.z).rg-.467;
    uv.y+=.16*(uv.x*uv.x-.36);
    float drag=.76*pigment.r+.62*pigment.g+.35*(dab(uv*vec2(3.,6.)+at.z)-.5);
    float edge=length(uv)+drag;
    float mask=(1.-smoothstep(.49,.793,edge))*(1.-smoothstep(.83,1.,max(abs(uv.x),abs(at.y))));
    gl_FragColor=vec4(ink+.149*pigment.g,mask*at.w*.352);
   }`
 })
 const cloud=new T.Mesh(g,mat)
 cloud.name='谷腰薄雾'
 scene.add(cloud)
 let last=0
 return seconds=>{
  t.value+=(seconds-last)*wind.value/.3
  last=seconds
 }
}
export function horizon(ground){
 const sky=new T.Scene(),eye=new T.PerspectiveCamera()
 const stain=mountainBrush()
 sky.add(firmament(stain))
 const clouds=scuddingClouds(sky),hills=uplands(ground,stain),mist=passMist(stain)
 return {scene:sky,camera:eye,opaque:true,banks:clouds.banks,update(seconds,camera,lowTime=seconds){
  skyCamera(camera,eye)
  // The low bank is tens of metres overhead. Keep it in the same
  // sky pass as the distant cumulus without clipping its underside.
  eye.near=4
  eye.updateProjectionMatrix()
  clouds.update(seconds,eye,lowTime)
  mist(seconds)
  hills.update(camera)
 }}
}
