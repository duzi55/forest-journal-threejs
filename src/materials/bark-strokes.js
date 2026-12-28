import * as T from 'three'
import {canopyAtlas} from './brush.js'
import {dryStroke} from './dry-stroke.js'

const {cos,sin,abs,min,sqrt,floor}=Math
const V=(...args)=>new T.Vector3(...args)
function random(seed){
 return (a=0,b=1)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// The alpha silhouette is shared by the broad colour strokes and the
// raised tips. Each mark carries a single colour, even at close range.
let source
export function brushes(){
 if(source)return source.clone()
 const r=random(44209)
 const paper=document.createElement('canvas')
 paper.width=paper.height=768
 const c=paper.getContext('2d'),leaves=canopyAtlas()
 const flat=dryStroke(c,0,0,1,2,r)
 for(let i=0;i<16;i++){
  c.save()
  c.translate(96+192*(i%4),96+192*floor(i/4))
  c.beginPath();c.rect(-94,-94,188,188);c.clip()
  if(i<12){
   const a=r(-.17,.17),w=r(135,174),breadth=r(68,123)
   flat(0,0,w,breadth,a,'white',1)
   const side=i%2?-1:1
   flat(r(-24,32),side*breadth*.358,r(61,143),r(15,41),a+r(-.29,.19),'white',1)
   if(i%3>0)flat(r(-21,32),-side*breadth*.43,r(42,107),r(6,22),a+r(-.2,.21),'white',1)
   if(i%3===0){
    c.globalCompositeOperation='destination-out'
    flat(-65,side*18,61,9,a-.06,'white',1)
   }
  }else{
   const k=(i-12)*4+i%4
   c.drawImage(leaves.image,192*(k%4),192*floor(k/4),192,192,-90,-90,180,180)
   flat(3,3,136,101,.27,'white',1)
  }
  c.restore()
 }
 leaves.dispose()
 source=new T.CanvasTexture(paper)
 return source.clone()
}
// A dry stroke leaves both pigment (R) and a change in fibre slope
// across / along the grain (GB). No light direction enters this sheet.
// Replay clusters that cross an edge with the same seed on both sides.
let sheet
export function rivenStrokes(){
 if(sheet)return sheet.clone()
 const paper=document.createElement('canvas'),size=1024
 paper.width=paper.height=size
 const c=paper.getContext('2d'),pick=random(2863)
 c.fillStyle='rgb(128,128,128)'
 c.fillRect(0,0,size,size)
 const ink=(p,s,t)=>'rgb('+[p,s,t].map(x=>Math.round(128+127*x)).join(',')+')'
 function cluster(seed){
  const r=random(seed),stroke=dryStroke(c,0,0,1,3,r)
  c.rotate(Math.PI*.5+r(-.21,.21))
  const len=r(82,215),w=r(.124,.32)*len,hand=r()<.5?1:-1
  const pigment=r(-.62,.52),slope=r(-.81,.81),tilt=r(-.54,.54)
  stroke(0,0,len,w,0,ink(pigment,slope,tilt),.84)
  stroke(.19*len,hand*w*.42,.68*len,.31*w,r(-.24,.24),ink(.47*pigment,-slope,tilt),.91)
  // Backstroke at the short end of the load. Keep open wood between groups.
  for(let j=0;j<3;j++){
   stroke(r(-.54,-.18)*len,hand*r(-.67,.23)*w,r(.11,.38)*len,r(.09,.38)*w,
    hand*r(.03,.57),ink(pigment+r(-.29,.21),slope*.68,r(-.89,.89)),r(.66,1))
  }
  if(r()>.28)return
  // Recessed check with two turned lips and a tapering split.
  c.translate(.12*len,-.32*hand*w)
  c.scale(len*r(.36,.92),hand*r(3.4,8.3))
  const facet=(tint,points)=>{
   c.fillStyle=tint
   c.beginPath()
   for(const [x,y] of points)c.lineTo(x,y)
   c.closePath();c.fill()
  }
  facet(ink(-.47,.98*hand,.28),[[-.68,.1],[-.3,-1.1],[-.22,-.9],[.37,.14],[-.11,.17]])
  facet(ink(.54,-.83*hand,-.17),[[-.43,.13],[-.08,.22],[.52,-.69],[.11,.48],[-.18,1.21]])
  facet(ink(-.98,.31*hand,.14),[[-.61,-.09],[-.25,-.54],[-.08,.01],[.48,-.56],[-.14,.64],[-.31,.16]])
  facet(ink(-.79,.81*hand,.19),[[-.23,.32],[-.15,.44],[.04,1.47]])
 }
 for(let i=0;i<117;i++){
  const x=pick(0,size),y=pick(0,size)
  for(const u of [x,x<size/2?x+size:x-size])for(const v of [y,y<size/2?y+size:y-size]){
   if(u< -192||u>size+192||v< -288||v>size+288)continue
   c.save();c.translate(u,v);cluster(i*173+5821);c.restore()
  }
 }
 sheet=new T.CanvasTexture(paper)
 sheet.wrapS=sheet.wrapT=T.RepeatWrapping
 sheet.anisotropy=4
 return sheet.clone()
}
// Staggered centres in the physical volume of the tree. Each tip is
// evaluated in the fibre frame at the point of contact. Absolute size
// never depends on the number or spacing of rings in the bark.
export const barkPaintGLSL=`
 uniform sampler2D ink;
 varying vec3 drag,sideways;
 vec3 variation(vec3 q){
  vec3 a=fract(q*vec3(.1031,.1073,.0973));
  a+=dot(a,a.yxz+33.33);
  return fract((a.xxy+a.yxx)*a.zyx);
 }
 void daub(inout vec4 under,vec3 q,vec3 stem,vec3 side,vec3 back,float freq,float width,float grit){
  vec3 cell=floor(q),v=fract(q)-.5;
  vec3 r=variation(cell+53.2),k=variation(cell-17.4);
  vec3 d=v-.19*(k-.5);
  float angle=(r.y-.5)*grit;
  vec2 x=vec2(dot(d,stem),dot(d,side));
  vec2 toe=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*x;
  toe*=vec2(.914+.47*r.z,2.39+1.19*k.x)/width;
  vec2 tile=vec2(floor(4.*k.y),3.-floor((grit>1.4?4.:3.)*k.z));
  vec2 uv=(tile+clamp(toe+.5,.006,.994))*.25;
  vec4 swatch=textureLod(ink,uv,freq);

  float edge=max(abs(v.x),max(abs(v.y),abs(v.z)));
  float depth=abs(dot(d,back));
  float shape=1.-smoothstep(.456,.5,edge);
  shape*=(1.-smoothstep(.261,.462,depth))*(1.-smoothstep(.432,.494,max(abs(toe.x),abs(toe.y))));
  shape*=smoothstep(.28,.638,swatch.a);
  vec3 dye=vec3((r.x-.5)*1.91,r.z-.5,r.y-.5);
  under=mix(under,vec4(dye,1.),shape);
 }
 vec4 bristles(vec3 coord,vec3 stem,vec3 side,vec3 back,float width,float grit,float pixel){
  float freq=log2(max(.002,pixel*float(textureSize(ink,0).x)*.334));
  vec4 paint=vec4(0.);
  daub(paint,coord,stem,side,back,freq,width,grit);
  daub(paint,coord+vec3(3.54,1.48,2.06),stem,side,back,freq,width,grit);
  daub(paint,coord+vec3(31.53,42.,11.5),stem,side,back,freq,width,grit);
  daub(paint,coord+vec3(12.04,18.47,91.55),stem,side,back,freq,width,grit);
  return paint;
 }
`

// Raised brush tips use the same fixed three-dimensional anchors as the
// camp's leaf clusters. The two sides of every ridge carry different
// normals. A few bristles extend past the silhouette, not the whole card.
export function edgeStrokes(geometry,seed,quality){
 const {position,flow,growth,wood,uv,normal}=geometry.attributes
 const ids=geometry.index.array,r=random(seed^11791)
 const centres=[],along=[],across=[],swatches=[],age=[],mass=[],tangent=[],gradient=[]
 const a=V(),b=V(),c=V(),face=V(),o=V(),axis=V(),d=V(),p=V(),s=V(),f=V()
 const pick=(attr,vector,i,j,k,u,v)=>{
  vector.fromBufferAttribute(attr,i).multiplyScalar(1-u-v)
   .addScaledVector(p.fromBufferAttribute(attr,j),u).addScaledVector(p.fromBufferAttribute(attr,k),v)
 }
 for(let t=0;t<ids.length;t+=3){
  const i=ids[t],j=ids[t+1],k=ids[t+2]
  const h=(wood.getX(i)+wood.getX(j)+wood.getX(k))/3
  if(h<.16)continue
  a.fromBufferAttribute(position,i)
  b.fromBufferAttribute(position,j).sub(a)
  c.fromBufferAttribute(position,k).sub(a)
  face.crossVectors(b,c)
  const area=face.length()*.5
  if(area<.0008)continue
  face.normalize()
  if(face.dot(p.fromBufferAttribute(growth,i))<0)face.negate()
  if(h<5&&face.y<-.28)continue
  // Spend the smaller strokes near the roots, favouring the cuts.
  const turn=1-abs(face.dot(p.fromBufferAttribute(normal,i)))
  const density=h<3.6?.844+1.18*turn:.089
  const count=floor(area*density*quality*quality+r())
  for(let slot=0;slot<count;slot++){
   const w=sqrt(r()),u=w*r(),v=w-u
   o.copy(a).addScaledVector(b,u).addScaledVector(c,v)
   pick(flow,d,i,j,k,u,v)
   s.crossVectors(face,d)
   if(s.lengthSq()<.0001)continue
   s.normalize()
   const scatter=h<1.46&&face.y>.36&&r()<.17
   const length=min(.137+1.08*sqrt(area),h<4.6?r(.28,.78):r(.655,1.42))
   const roll=scatter?r(-.91,.91):r(-.28,.28)
   d.crossVectors(s,face).applyAxisAngle(face,roll)
   s.crossVectors(face,d)
   const tilt=r(-.148,.182)
   const width=length*(scatter?r(.27,.49):r(.145,.375))
   f.copy(d).addScaledVector(face,r(-.036,.036)).multiplyScalar(length)
   s.addScaledVector(face,tilt).normalize().multiplyScalar(width)
   const above=wood.getX(i)*(1-u-v)+wood.getX(j)*u+wood.getX(k)*v
   if(above<.09+.5*(abs(f.y)+abs(s.y)))continue
   o.addScaledVector(face,r(.002,.008)*length)
   centres.push(o.x,o.y,o.z)
   along.push(f.x,f.y,f.z)
   across.push(s.x,s.y,s.z)
   pick(wood,axis,i,j,k,u,v);age.push(axis.x,axis.y,axis.z)
   pick(flow,axis,i,j,k,u,v);tangent.push(axis.x,axis.y,axis.z)
   pick(growth,axis,i,j,k,u,v);axis.normalize();mass.push(axis.x,axis.y,axis.z)
   pick(normal,axis,i,j,k,u,v);axis.normalize().lerp(face,.32);gradient.push(axis.x,axis.y,axis.z)
   const value=q=>q.call(uv,i)*(1-u-v)+q.call(uv,j)*u+q.call(uv,k)*v
   swatches.push(value(uv.getX),value(uv.getY),floor(scatter?r(12,16):r(0,12)),r(-1,1))
  }
 }
 const g=new T.InstancedBufferGeometry(),plane=new T.PlaneGeometry(1,1)
 g.setIndex(plane.index)
 for(const a of ['position','uv'])g.setAttribute(a,plane.attributes[a])
 for(const [name,arr,n] of [['origin',centres,3],['normal',gradient,3],['wood',age,3],['flow',tangent,3],['growth',mass,3],['U',along,3],['V',across,3],['splash',swatches,4]])
  g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(arr),n))
 g.instanceCount=centres.length/3
 // Include tilted tips in the bounds, even if the anchor is off screen.
 const box=g.boundingBox=new T.Box3()
 for(let i=0;i<centres.length;i+=3){
  o.fromArray(centres,i)
  s.set(.5*(abs(along[i])+abs(across[i])),
        .5*(abs(along[i+1])+abs(across[i+1])),
        .5*(abs(along[i+2])+abs(across[i+2])))
  box.expandByPoint(a.copy(o).sub(s))
  box.expandByPoint(a.copy(o).add(s))
 }
 g.boundingSphere=g.boundingBox.getBoundingSphere(new T.Sphere())
 return g
}
