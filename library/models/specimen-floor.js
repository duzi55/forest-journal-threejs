import * as T from 'three'
import {light,lightGLSL} from '../../src/lighting/light.js'

const {cos,sin,PI}=Math
const needles=new Set(['pine','sun-pine','black-pine','windswept-pine','spruce','blue-spruce','fir','mist-fir','redwood','juniper','larch'])
function random(key,seed){
 for(const char of key)seed=Math.imul(seed^char.charCodeAt(0),16777619)
 return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}

// A few legible silhouettes on top of older, broken litter. Lengths and
// coverage are exaggerated for the low viewing angle on a specimen card.
const shapes={
 maple:'M0 -11L2 -6 4 -7 3 -1 8 -5 8 -2 11 -2 6 3 8 5 1 6 0 10 -1 6 -9 5 -6 3 -11 -2 -8 -2 -8 -6 -3 -1 -4 -7 -2 -6Z',
 ginkgo:'M0 10L-1 5Q-3 1 -11 -4Q-9 -9 -5 -9L-2 -10 0 -6 1 -10Q7 -10 11 -5Q3 1 1 5Z',
 birch:'M0 -11L5 -5 5 -3 8 0 7 1 8 3Q5 7 1 7L0 10 -1 7 -7 5 -9 2 -7 1 -8 -1 -5 -5 -4 -4Z',
 oak:'M0 11L-1 8Q-7 8 -4 4Q-10 2 -5 0Q-11 -4 -4 -4Q-7 -9 -3 -7Q0 -14 3 -7Q7 -9 4 -4Q11 -5 5 0Q10 3 4 4Q6 7 1 8Z',
 oval:'M0 10L-1 7Q-13 2 0 -10Q12 1 1 7Z',
 feather:'M0 10Q-6 1 3 -11Q5 2 0 10Z',
 blade:'M-10 1Q-4 -3 2 -2L10 2 2 0Q-4 0 -10 1Z'
}
// sRGB pigments, independent of sun direction. Variants use their parent
// species except for the longer, split leaf of the second high canopy.
const palette={
 maple:[0x8d2422,0xff922c],ginkgo:[0xb65d12,0xffe85a],
 birch:[0x92542a,0xffd347],'silver-birch':[0x9b3f1a,0xffae37],
 oak:[0x692e22,0xe58c42],cherry:[0x8e3631,0xf7a668],
 apple:[0x784226,0xebb844],'honey-crown':[0x8e511e,0xffcc45],
 longleaf:[0x873325,0xf89941],larch:[0x985118,0xffcd47]
}

function drawLitter(g,r,asset,key,needle,shrub,tree,ink,stroke){
 const grass=['tuft','ribbon-grass','sword-rosette'].includes(key)
 const plume=key==='longleaf'&&asset.foliage==='longleaf'
 const kind=key==='silver-birch'?'birch':plume||key==='cherry'?'feather':key
 const leaf=new Path2D(shapes[kind]||shapes.oval),blade=new Path2D(shapes.blade)
 // Use uneven drifts with room for visible soil between them. The finer
 // debris follows the same patch centres, with occasional detached leaves.
 const drift=r()*2*PI
 function centre(i,count){
  const a=drift+(i+.6*r())*2*PI/count,d=64+r()*112
  return [cos(a)*d,sin(a)*d*.88]
 }
 const patches=tree?8:grass?16:11
 for(let i=0;i<patches;i++){
  const [x,y]=centre(i,patches),a=drift+.92*sin(.03*x)+.67*r()
  const width=key==='sword-rosette'?4:grass?2.2:1.6
  for(let j=0;j<8;j++){
   g.save();g.translate(x+33*(r()-.5),y+24*(r()-.5))
   g.rotate(a+(r()-.5)*.89);g.scale(1.8+r()*(grass?2.8:1.55),width*(.5+r()))
   g.fillStyle=ink(69+168*r(),245,158+96*r());g.fill(blade);g.restore()
  }
 }
 if(grass)return
 const piles=tree?9:shrub?7:4
 const pine=key.includes('pine'),short=kind==='birch'||key==='honey-crown'
 for(let i=0;i<piles;i++){
  const [x,y]=centre(i,piles),a=r()*PI
  const size=(tree?1:shrub?.77:.62)*(.74+.46*r())
  const density=(needle?17:tree?8:6)*(.68+.72*r())
  for(let j=0;j<density;j++){
   const span=j===0?96:49
   const u=x+(r()-.5)*span*1.55,v=y+(r()-.5)*span
   const angle=a+(r()-.5)*(needle?2.8:6.28)
   const h=size*(1.12+r()*1.13),value=44+174*r(),amount=158+97*r()
   if(needle){
    const len=h*(pine?12:7),w=1.35+.99*r()
    const n=pine?2:key==='juniper'||key==='redwood'?4:1
    for(let k=0;k<n;k++){
     const b=angle+k*(pine?.19:.47)
     stroke(u+len*cos(b),v+len*sin(b),b,len,w,ink(value,50,amount),1)
    }
    continue
   }
   g.save();g.translate(u,v);g.rotate(angle)
   g.scale(h*(.71+r()*.4)*(short?.8:1),h*(plume?1.41:short?.86:1))
   g.fillStyle=ink(value,57,amount);g.fill(leaf)
   // A bent midrib, with no baked directional highlights or shadows.
   g.fillStyle=ink(Math.min(255,value+44),57,amount)
   g.beginPath();g.moveTo(0,8);g.quadraticCurveTo(-2,0,0,-5)
   g.lineTo(.6,2);g.fill();g.restore()
  }
 }
}

// Red holds stroke value, green distinguishes moss or dry grass on litter,
// and blue encodes how soon individual bits of litter become visible.
// Recolour the same marks as the seasons change, without repainting a canvas.
function brushMap(r,tree,shrub,needle,row,asset,key,seed){
 const c=document.createElement('canvas')
 c.width=row?768:512;c.height=row?320:512
 const g=c.getContext('2d')
 g.translate(c.width/2,c.height/2)
 if(row)g.scale(1.5,.625)
 const ink=(tone,green,litter)=>'rgb('+tone+','+green+','+litter+')'
 function stroke(x,y,a,l,w,pigment,opacity){
  g.save();g.translate(x,y);g.rotate(a)
  g.fillStyle=pigment;g.globalAlpha=opacity
  g.beginPath();g.moveTo(-l,0)
  g.quadraticCurveTo(-.4*l,-w*1.5,l,-.12*w)
  g.lineTo(.45*l,.29*w);g.lineTo(.74*l,.44*w)
  g.quadraticCurveTo(-.28*l,1.46*w,-l,0);g.fill();g.restore()
 }
 const lean=r()-.6
 const spots=[]
 for(let i=0;i<53;i++){
  const a=2*PI*r(),d=188*r()**.73
  const x=row?(r()-.5)*395:d*cos(a),y=row?(r()-.5)*260:d*sin(a)*.88
  const green=(d<61?.16:.38)+r()*.52
  spots.push([x,y,green])
  for(let j=0;j<7;j++){
   stroke(x+45*(r()-.5),y+45*(r()-.5),lean+.72*(r()-.5),29+r()*35,10+21*r(),
    ink(67+95*r(),green*115,0),.17+.32*r())
  }
 }
 for(let i=0;i<1320;i++){
  const [x,y,m]=spots[Math.floor(r()*spots.length)],a=lean+.62*sin(x*.03)+r()*.69
  const h=2+7*r()
  stroke(x+85*(r()-.5),y+64*(r()-.5),a,h*(1.62+r()*2.51),h,
   ink(53+172*r(),m*252,0),.35+.59*r())
 }
 // Short grass fans break the moss into small islands. Needle litter is
 // finer and straighter than the few broad curls under a deciduous crown.
 for(let i=0;i<(tree?92:147);i++){
  const [u,v]=spots[Math.floor(r()*spots.length)]
  const x=u+44*(r()-.5),y=v+45*(r()-.5),a=r()*PI
  for(let j=-2;j<=2;j++){
   const k=a+j*.29,h=5+9*r()
   stroke(x+cos(k)*h,y+sin(k)*h,k,h,1.4+r()*2.2,ink(109+r()*130,224,0),.7)
  }
 }
 const count=needle?225:tree?80:shrub?47:16
 for(let i=0;i<count;i++){
  const [x,y]=spots[Math.floor(r()*spots.length)],a=r()*PI
  const h=needle?5+11*r():3+8*r()
  stroke(x+64*(r()-.5),y+56*(r()-.5),a,h,h*(needle?.09:.32+r()*.3),
   ink(86+155*r(),37,250),.59+.41*r())
 }
 // Isolate this layer from the root-flare random sequence.
 drawLitter(g,random(asset.id,seed),asset,key,needle,shrub,tree,ink,stroke)
 const map=new T.CanvasTexture(c)
 map.anisotropy=4
 return map
}

// Reuse the actual bark shader and palette. Only add a flare where the
// generator has no lateral roots. Its foot stays put as the first ring grows.
function rootFlare(wood,line,base,r){
 const [x,,z,radius]=line[0]
 const {position,color}=wood.geometry.attributes
 const ring=()=>Math.hypot(position.getX(0)-x,position.getZ(0)-z)
 const full=ring()
 if(!full||!radius)return
 const pos=[],ink=[],indices=[]
 const count=5+Math.floor(2*r()),sides=4*count,phase=r()*PI
 const reach=Array.from({length:count},()=>1.45+r()*1.27)
 // A radial ridge runs down each root. The creases between ridges
 // close up into the trunk, and the tips thin to the level of the soil.
 for(const [level,width,spread] of [[1,.68,0],[.57,.97,.09],[.22,1.07,.26],[.09,1.12,.59],[0,1.15,1]]){
  for(let j=0;j<sides;j++){
   const ridge=[1,.34,0,.29][j%4]*reach[Math.floor((j+1)%sides/4)]
   const a=phase+j*2*PI/sides+.11*spread*sin(j)
   const size=width+spread*ridge,k=pos.length/3
   pos.push(size*cos(a),level,size*sin(a))
   ink.push(color.getX(0),.27+.1*r()+.04*level,.26)
   if(k>=sides){
    const next=j===sides-1?k-j:k+1
    indices.push(k-sides,next-sides,k,k,next-sides,next)
   }
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(ink,3))
 g.setAttribute('flex',new T.Float32BufferAttribute(new Float32Array(pos.length/3),1))
 g.setIndex(indices);g.computeVertexNormals()
 const mesh=new T.Mesh(g,wood.material)
 mesh.userData.solidOccluder=true
 mesh.position.set(x,base,z)
 wood.add(mesh)
 return {mesh,update(){
  const w=radius*ring()/full
  mesh.scale.set(w,Math.max(0,line[0][1]-base)+1.24*w,w)
 }}
}

// Drying, green cover, litter cover, and colour of recently fallen leaves.
const seasons={
 spring:[.23,.87,.42,.13],summer:[.05,.97,.29,.08],
 autumn:[.78,.68,.68,1],winter:[1,.29,1,.46]
}
const dead=new T.Vector4(.96,.29,1,.16)
export function specimenFloor(model,asset,dim,near){
 const key=(asset.baseId||asset.id).split('.')[1]
 const tree=asset.category==='tree',needle=needles.has(key)
 const shrub=asset.group==='灌木',row=asset.kind==='hedgerow'
 const seed=model.recipe.params.seed??1,r=random(key,seed)
 const map=brushMap(r,tree,shrub,needle,row,asset,key,seed)
 const weather=new T.Vector4(),target=new T.Vector4(),life=new T.Vector2()
 const [umber,gold]=palette[key]||(needle?[0x773d23,0xe2a451]:[0x875831,0xe5b85c])
 const pigment=hex=>({value:new T.Color(hex).convertLinearToSRGB()})
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{...light,marks:{value:map},weather:{value:weather},life:{value:life},
   umber:pigment(umber),gold:pigment(gold)},
  vertexShader:`
   varying vec2 at;
   varying vec3 world;
   void main(){
    at=uv;world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   uniform sampler2D marks;
   uniform vec4 weather;
   uniform vec3 umber,gold;
   uniform vec2 life;
   varying vec2 at;
   varying vec3 world;
   void main(){
    vec4 m=texture2D(marks,at);
    float d=length(at-.5);
    float edge=d+.07*(.5-m.r);
    float alpha=m.a*(1.-smoothstep(.12+.24*life.x,.27+.23*life.x,edge));
    if(alpha<.006)discard;
    vec3 soil=mix(vec3(.235,.172,.123),vec3(.817,.654,.388),m.r);
    vec3 moss=mix(vec3(.119,.236,.172),vec3(.752,.823,.344),m.r);
    moss=mix(moss,soil,.47*weather.x);
    vec3 straw=mix(vec3(.382,.24,.127),vec3(.983,.833,.492),m.r);
    vec3 leaf=mix(umber,gold,smoothstep(.12,.86,m.r));
    vec3 litter=mix(straw*.84,leaf,weather.w);
    litter=mix(litter,straw,smoothstep(.53,.85,m.g));
    vec3 pigment=mix(soil,moss,smoothstep(.08,.72,m.g)*weather.y);
    float cover=smoothstep(.16,.68,m.b-.66*(1.-weather.z));
    pigment=mix(pigment,litter,cover*min(1.,weather.z*1.7));
    pigment*=.76+.24*smoothstep(0.,.153,d);
    vec3 up=vec3(0.,1.,0.);
    vec3 base=sRGBTransferEOTF(vec4(pigment,1.)).rgb;
    gl_FragColor=vec4(illuminate(base,world,0.,beam.y,up),alpha);
    #include <colorspace_fragment>
   }`
 })
 const size=tree?Math.min(.8*dim.y,1.33*Math.max(dim.x,dim.z)):Math.max(dim.x,dim.z)*(shrub?1.07:1.29)
 const plane=new T.PlaneGeometry(size,row?dim.z*1.22:size*.94)
 plane.rotateX(-PI/2)
 const mesh=new T.Mesh(plane,mat)
 mesh.renderOrder=2
 mesh.position.y=Math.min(.017,size*.004)
 let roots
 if(tree){
  const wood=model.content.children.find(o=>o.userData.treePart==='wood')
  const paths=wood?.userData.branchPaths
  if(paths?.length){
   const stem=paths[0].line,base=-model.content.position.y-wood.position.y
   const point=wood.localToWorld(new T.Vector3(...stem[0]))
   mesh.position.x=point.x;mesh.position.z=point.z
   const low=paths.slice(1).some(({line})=>line.length>1&&line.at(-1)[1]<base+.06*dim.y)
   if(near&&!low)roots=rootFlare(wood,stem,base,r)
  }else if(asset.kind==='windswept')mesh.position.x=-dim.x*.269
 }
 const evergreen=needle&&key!=='larch'
 const usual=evergreen?[.36,.82,.89,.88]:tree?[.59,.86,.96,.95]:[.19,.92,.78,.76]
 function set(age,state='auto'){
  const season=typeof state==='string'?state:state.season
  const {transition,decline=0}=state
  const to=seasons[season]||usual
  weather.fromArray(transition?seasons[transition.from]||usual:to)
  if(transition)weather.lerp(target.fromArray(to),T.MathUtils.smoothstep(transition.progress,0,1))
  // Evergreen needles shed throughout the year. Larch keeps the stronger
  // autumn peak. Dead material stays dry even if the season is changed.
  if(evergreen)weather.z=.52+.48*weather.z
  weather.lerp(dead,decline)
  weather.z*=.31+.69*age
  life.set(age,decline)
  roots?.update()
 }
 set(1)
 return {mesh,set,dispose(){
  mesh.removeFromParent();plane.dispose();map.dispose();mat.dispose()
  if(roots){roots.mesh.removeFromParent();roots.mesh.geometry.dispose()}
 }}
}
