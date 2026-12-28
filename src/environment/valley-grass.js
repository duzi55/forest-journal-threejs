import * as T from 'three'
import {scene,air} from '../materials/batches.js'
import {breeze,clock,wind,gust} from './wind.js'
import {light,shadowGLSL,washGLSL} from '../lighting/light.js'
import {valleyLight} from '../materials/valley.js'
import {daleSurface} from './dale.js'
import {recipe} from '../../library/catalog.js'

const {sin,cos,floor,ceil,abs,max,sqrt}=Math
const {smoothstep:s}=T.MathUtils
function random(seed){
 return (a=0,b=1)=>a+(b-a)*((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
const mottling=(x,z)=>.066*sin(2.16*x+.79*z)+.047*cos(3.24*z-.41*x)+.03*sin(7*x+1.5*z)
const uniforms=()=>({...light,air,seconds:clock,windPower:wind,gustPoint:gust})
// Long, overlapping strokes are the body of the grass. Nearby, finer
// curved filaments come into focus between them. Width carries the blend,
// never height, seed, tilt or the position of a root.
function fan(count,thin,plot,reach){
 const g=new T.InstancedBufferGeometry()
 const tips=[],profiles=[],indices=[],r=random(716)
 for(let i=0;i<count;i++){
  const a=i*2.4+.71,rad=sqrt((i+.66)/count)
  const bend=r(-.75,.75),len=r(.6,1.24),tint=r(-.14,.19)
  const w=(thin?r(.017,.048):r(.069,.161))*(i===0?1.38:1)
  for(const [t,side] of [[-.07,-.76],[-.07,.76],[.52,-1],[.52,1],[.84,-.457],[.84,.457],[1.02,0]]){
   tips.push(cos(a)*rad,sin(a)*rad,bend+.228*t)
   profiles.push(t,w*side,len,tint)
  }
  const k=7*i
  indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4,k+4,k+3,k+5,k+4,k+5,k+6)
 }
 g.setIndex(indices)
 g.setAttribute('position',new T.Float32BufferAttribute(tips,3))
 g.setAttribute('profile',new T.Float32BufferAttribute(profiles,4))
 const m=new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:{...uniforms(),reach:{value:reach},samplePlot:{value:plot}},
  vertexShader:`
   ${breeze}
   ${shadowGLSL}
   uniform vec3 beam,sky;
   ${washGLSL}
   ${valleyLight}
   attribute vec4 profile;
   attribute vec3 anchor;
   attribute vec4 pen;
   attribute vec2 grade;
   uniform bool samplePlot;
   uniform float reach;
   varying vec3 ink;
   void main(){
    float turn=pen.y, t=profile.x;
    vec2 spread=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*position.xy;
    float len=pen.x*profile.z;
    vec2 offset=spread*pen.x*${thin?'.47':'.64'};
    vec3 root=anchor+vec3(offset.x,dot(offset,grade),offset.y);
    vec3 at=(modelMatrix*vec4(root,1.)).xyz;
    float distanceToEye=distance(cameraPosition,at);
    float stroke=samplePlot?1.:1.-smoothstep(reach*(.48+.22*fract(turn*7.13)),reach,distanceToEye);
    float wave=windPower*(currentAt(at)+puff(at));
    float lean=pen.z+.47*spread.x+wave*.59+.16*position.z;
    float sway=t*(.52+.48*t)*lean;
    vec2 drift=vec2(sway,.28*sway+spread.y*.557*t);
    float crest=t*(.985-clamp(abs(sway)*.327,0.,.44));
    vec2 across=normalize(vec2(1.+spread.y*.4,.83*spread.x+1.42*position.z));
    vec2 blade=len*(drift+across*profile.y*stroke);
    vec3 world=(modelMatrix*vec4(root+vec3(blade.x,len*crest,blade.y),1.)).xyz;
    vec3 n=normalize(vec3(-grade.x,1.,-grade.y)+vec3(-lean,.28,spread.y)*(.16+.28*t));
    n=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
    float face=dot(n,beam);
    float level=pen.w+profile.w+.215*t-.142+.11*wave*t;
    vec3 paint=meadowInk(level)*(.738+.363*t);
    float shade=shadowAt(world+.025*n);
    ink=meadowLight(paint,face,samplePlot?1.:opening(world),shade);
    if(!samplePlot)ink=valleyAir(ink,world);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   varying vec3 ink;
   void main(){gl_FragColor=vec4(ink,1.);}
  `
 })
 const mesh=new T.Mesh(g,m)
 mesh.name=thin?'溪谷风草 · 细叶':'溪谷风草 · 叠笔'
 scene.add(mesh)
 return mesh
}

// Keep the instance data in world tiles. Cull tiles outside the frustum
// before uploading. Off-camera silhouettes stay in the sun pass.
function planting(ground,params,site,thin){
 const {heightAt}=ground,{tone,cover,plot=false,bounds}=site
 const [west,north,east,south]=bounds
 const step=(thin?.199:.265)/sqrt(params.sowing)
 const reach=thin?10.6:38
 const mesh=fan(thin?8:6,thin,plot,reach),g=mesh.geometry
 const size=plot?8:4,tiles=[],shadow=[]
 const rows=ceil(size/step),spacing=size/rows
 const offset=thin?173:0
 const width=params.grassHeight
 const data=[]
 for(let i=floor(west/size);i*size<east;i++)for(let j=floor(north/size);j*size<south;j++){
  const r=random(params.seed+offset^Math.imul(i,6972473)^Math.imul(j,423493))
  const box=new T.Box3()
  let low=Infinity,high=-Infinity
  data.length=0
  for(let a=0;a<rows;a++)for(let b=0;b<rows;b++){
   const x=i*size+(a+r())*spacing,z=j*size+(b+r())*spacing
   if(x<west||x>east||z<north||z>south)continue
   const mask=cover(x,z)
   if(r()>mask||!mask)continue
   const y=heightAt(x,z)
   if(y==null)continue
   const slopeX=(heightAt(x+.081,z)-heightAt(x-.081,z))/.162
   const slopeZ=(heightAt(x,z+.081)-heightAt(x,z-.081))/.162
   if(abs(slopeX)+abs(slopeZ)>1.57)continue
   const draught=sin(.711*x-.361*z+1.56*sin(.87*z))
   const bloom=mottling(x,z)
   const h=width*r(.63,1.18)*(.87+.156*draught+.28*bloom)*(.56+.44*mask)*(thin?1.16:1.)
   const lean=.523+.21*sin(1.11*z+.472*x)+.26*draught+r(-.24,.18)
   const ink=tone(x,z)+bloom+r(-.102,.093)
   data.push(x,y-.008,z,h,r(-3.14,3.14),lean,ink,slopeX,slopeZ)
   low=Math.min(low,y);high=max(high,y)
   if(!thin&&(plot||r()<.29)){
    const dx=h*.44,dz=h*.13
    shadow.push(x-dx,y-.01,z-dz,x+dx,y-.01,z+dz,x+lean*h,y+.77*h,z+dz)
   }
  }
  if(!data.length)continue
  box.min.set(i*size,low,j*size)
  box.max.set((i+1)*size,high,(j+1)*size)
  tiles.push({box:box.expandByScalar(1),rows:new Float32Array(data)})
 }
 if(shadow.length){
  const proxy=new T.BufferGeometry()
  proxy.setAttribute('position',new T.Float32BufferAttribute(shadow,3))
  const caster=new T.Mesh(proxy,mesh.material)
  caster.name='溪谷风草 · 固定投影'
  caster.visible=false
  caster.userData.solidOccluder=true
  scene.add(caster)
 }
 const capacity=plot?tiles.reduce((n,t)=>n+t.rows.length/9,0):Math.min(tiles.length,(ceil((reach+2)/size)*2+2)**2)*rows*rows
 const build=(key,n)=>{
  const attr=new T.InstancedBufferAttribute(new Float32Array(capacity*n),n)
  attr.setUsage(T.DynamicDrawUsage)
  g.setAttribute(key,attr)
  return attr
 }
 const anchor=build('anchor',3),pen=build('pen',4),grade=build('grade',2)
 const clip=new T.Frustum(),vp=new T.Matrix4()
 mesh.frustumCulled=false
 function update(eye){
  if(!plot)clip.setFromProjectionMatrix(vp.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
  let count=0,dirty=false
  for(const tile of tiles){
   const on=plot||(tile.box.distanceToPoint(eye.position)<=reach&&clip.intersectsBox(tile.box))
   if(tile.on!==on)dirty=true
   tile.on=on
   if(!on)continue
   const data=tile.rows
   if(!dirty){count+=data.length/9;continue}
   for(let k=0;k<data.length;k+=9,count++){
    anchor.setXYZ(count,data[k],data[k+1],data[k+2])
    pen.setXYZW(count,data[k+3],data[k+4],data[k+5],data[k+6])
    grade.setXY(count,data[k+7],data[k+8])
   }
  }
  if(dirty){
   g.instanceCount=count
   if(count)for(const attr of [anchor,pen,grade]){
    attr.clearUpdateRanges();attr.addUpdateRange(0,count*attr.itemSize);attr.needsUpdate=true
   }
  }
 }
 if(plot)update()
 else g.instanceCount=0
 return update
}
export function valleyGrass(ground,options,site){
 const params=recipe('plant.valley-grass',options).params
 const base=planting(ground,params,site,false),fine=planting(ground,params,site,true)
 return eye=>{base(eye);fine(eye)}
}

export function valleySample(params){
 const bounds=[-2,-1.8,2,1.8]
 const floorY=(x,z)=>.09*cos(2.5*x+.72*z)+.052*sin(4.1*z+.26*x)-.085*z
 const tone=(x,z)=>params.tone+.125*cos(1.95*z+.64*x)+.065*sin(3.24*x+z)
 const margin=(x,z)=>1.62-Math.hypot(x*.88,z)+.11*sin(8*x+4*z)+.046*cos(12*z-3*x)
 const cover=(x,z)=>s(margin(x,z),-.08,.34)
 const ground=daleSurface({bounds,segments:[68,62],floorY,seed:params.seed,tone,margin,cover,plot:true,strokeScale:.34})
 scene.add(ground.mesh)
 valleyGrass(ground,params,{tone,cover,bounds:[-1.91,-1.71,1.91,1.71],plot:true})
}
