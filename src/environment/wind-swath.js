import * as T from 'three'
import {detailLevel,focalPixels} from '../core/projected-size.js'
import {light} from '../lighting/light.js'
import {scene} from '../materials/batches.js'
import {swathPaint} from '../materials/sward.js'
import {daleSurface} from './dale.js'

const {sin,cos,max,min,sqrt,floor,ceil}=Math
const {smoothstep:s}=T.MathUtils
const stride=12
function hash(i,j,seed){
 let a=(Math.imul(i,809719)^Math.imul(j,15485863)^seed)>>>0
 a=Math.imul(a^(a>>>16),2246822519)
 return ((a^(a>>>13))>>>0)/4294967296
}

// Long clusters follow the lay of the valley. A jittered cell field links
// colour, height and lean without lining tufts up along the planting grid.
function clump(x,z,seed){
 const u=.37*x+.047*z,v=.82*z-.179*x+.33*sin(.581*x+.16*z)
 let best=Infinity,group=0
 for(let i=floor(u)-1;i<=floor(u)+1;i++)for(let j=floor(v)-1;j<=floor(v)+1;j++){
  const p=hash(i,j,seed),q=hash(i,j,seed+19731)
  const d=(i+.09+.82*p-u)**2+(j+.09+.82*q-v)**2
  if(d<best){best=d;group=hash(i+372,j-53,seed+1567)}
 }
 return [group,1-sqrt(best)]
}

// Two shallow, bowed surfaces meet at the foot of each tuft. The second
// projects sideways, so the mass has depth from the bank or from above.
// Every knot of the incoming net is also an endpoint of the outgoing
// net at the handoff. The vertex shader slides only interior knots.
function swathMesh(level){
 const g=new T.InstancedBufferGeometry()
 const pos=[],ids=[]
 const steps=[[0,.42,.73,1],[0,.545,1],[0,1]][level],n=steps.length
 for(let layer=0;layer<2;layer++)for(const t of steps)for(let k=0;k<n;k++){
  const j=pos.length/3
  pos.push(2*k/(n-1)-1,t,layer)
  if(k&&t)ids.push(j-n-1,j-n,j,j-n-1,j,j-1)
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setIndex(ids)
 return g
}
export function fillTiles(ground,params,{bounds,tone,cover,plot,stature,occupied}){
 const [x0,z0,x1,z1]=bounds
 const tiles=[],shadow=[]
 const {heightAt}=ground
 const size=plot?5:6,rows=Math.ceil(size*sqrt(params.sowing)/.486),step=size/rows
 const data=[],v=new T.Vector3(),blend=params.fusion
 for(let i=floor(x0/size);i*size<x1;i++)for(let j=floor(z0/size);j*size<z1;j++){
  const box=new T.Box3()
  let state=(params.seed^Math.imul(i,647389)^Math.imul(j,9671407))>>>0
  const r=(a=0,b=1)=>a+(b-a)*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)
  data.length=0
  for(let k=0;k<rows;k++)for(let l=0;l<rows;l++){
   const x=i*size+step*(k+r()),z=j*size+step*(l+r())
   if(x<x0||z<z0||x>x1||z>z1)continue
   const mask=cover(x,z)
   if(mask<.086||r()>.17+.91*mask)continue
   const y=heightAt(x,z)
   if(y==null)continue
   const dx=((heightAt(x+.29,z)??y)-(heightAt(x-.29,z)??y))/.58
   const dz=((heightAt(x,z+.29)??y)-(heightAt(x,z-.29)??y))/.58
   const steep=s(dx*dx+dz*dz,.104,.593)
   if(steep>.97)continue
   const [key,heart]=clump(x,z,params.seed)
   const wave=sin(z*1.07-x*.413+sin(.62*x))
   const mass=.961+blend*(.853*(key-.5)+.684*(heart-.48)+.215*wave)
   const level=mask*(1-.664*steep)
   const h=params.grassHeight*(stature?.(x,z)??1)*mass*(.51+.667*level)*r(.78,1.27)
   const width=(.41+.348*blend)*r(.69,1.23)*(.41+.59*level)
   const lean=.387+.641*(key-.5)+.281*wave+r(-.226,.238)
   const heading=.29*sin(.68*x)+.167*wave+r(-.59,.73)
   const color=tone(x,z)+.161*(key-.5)+.033*wave+.116*(heart-.48)+r(-.038,.052)
   const crest=s(heart+.42*key+.11*wave,.4,1.06)
   const tile=floor(r(0,16))
   // Consume the tile seed even if a stone occupies this tuft. Nearby
   // roots and the shadow caster then stay stable when a rock moves.
   if(occupied?.(x,z,y,h,width,lean))continue
   data.push(x,y,z,h,width*cos(heading),width*sin(heading),dx,dz,lean,tile,color,crest)
   box.expandByPoint(v.set(x,y,z))
   const u=width*.47
   shadow.push(x-u,y-dx*u,z,x+u,y+dx*u,z,x+lean*h*.83,y+h*.57,z+h*.19)
  }
  if(data.length)tiles.push({box:box.expandByScalar(1.55),data:new Float32Array(data)})
 }
 return {tiles,size,rows,shadow}
}

// Span in pixels of the painted body, not the tip of the tallest blade.
// Like fieldVegetation, bound long-lens requests by an approach radius.
const overlaps=[[26,46,19],[11,19,37]]
function batch(material,level,capacity){
 const geometry=swathMesh(level)
 const mesh=new T.Mesh(geometry,material)
 mesh.name=['风痕草甸','风痕草甸 · 簇面','风痕草甸 · 远笔'][level]
 mesh.frustumCulled=false
 scene.add(mesh)
 const attrs=['root','foot','swath','knot'].map(name=>{
  const width=name==='knot'?1:4
  const a=new T.InstancedBufferAttribute(new Float32Array(capacity*width),width)
  a.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute(name,a)
  return a
 })
 geometry.instanceCount=0
 let count=0
 function add(data,i,blend){
  for(let k=0;k<3;k++){
   const p=i+4*k
   attrs[k].setXYZW(count,data[p],data[p+1],data[p+2],data[p+3])
  }
  attrs[3].setX(count,blend)
  count++
 }
 function flush(){
  if(count>capacity)throw Error('草簇分级超出缓冲区')
  geometry.instanceCount=count
  mesh.visible=count>0
  for(const a of attrs)if(count){
   a.clearUpdateRanges()
   a.addUpdateRange(0,count*a.itemSize)
   a.needsUpdate=true
  }
  count=0
 }
 return {add,flush,geometry}
}

export function windSwath(ground,params,site){
 const plot=!!site.plot
 const {tiles,size,rows,shadow}=fillTiles(ground,params,site)
 const optics=ground.mesh.material.uniforms
 const material=swathPaint(params.seed,plot,optics)
 const maxRange=optics.meadowRange.value.w/.85,minScale=.8
 const capacity=d=>min(tiles.length,(ceil((d+2)/size)*2+2)**2)*rows*rows
 const bins=plot?[batch(material,0,capacity(Infinity))]:
  [0,1,2].map(i=>batch(material,i,capacity(overlaps[i]?.[2]??maxRange/minScale)))
 if(shadow.length){
  const draft=new T.BufferGeometry()
  draft.setAttribute('position',new T.Float32BufferAttribute(shadow,3))
  const caster=new T.Mesh(draft,material)
  caster.visible=false
  caster.name='风痕草甸 · 草丛投影'
  caster.userData.solidOccluder=true
  if(!plot)caster.userData.fineShadow=true
  scene.add(caster)
 }
 const frustum=new T.Frustum(),matrix=new T.Matrix4(),previous=new T.Matrix4()
 let lastFocal=-1
 function update(eye){
  const focal=plot?0:focalPixels(eye,light.canvasHeight.value)
  if(!plot){
   matrix.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)
   if(focal===lastFocal&&previous.equals(matrix))return
   previous.copy(matrix)
   lastFocal=focal
   frustum.setFromProjectionMatrix(matrix)
   // Keep the soil wash and its fine shadow in the same range as the
   // brush. A cropped image and a full frame must agree exactly.
   optics.angleScale.value=T.MathUtils.clamp(1002.4/focal,minScale,1.47)
  }
  const position=eye?.position,reach=maxRange/optics.angleScale.value
  for(const {box,data} of tiles){
   if(!plot&&(box.distanceToPoint(position)>reach||!frustum.intersectsBox(box)))continue
   for(let i=0;i<data.length;i+=stride){
    if(plot){bins[0].add(data,i,0);continue}
    const x=data[i]-position.x,y=data[i+1]-position.y,z=data[i+2]-position.z
    const distance=sqrt(x*x+y*y+z*z),h=data[i+3]
    const d=distance*optics.angleScale.value*(1-.15*s(h,.37,.69))
    if(d>=optics.meadowRange.value.w)continue
    const span=min(.695,.26+.41*h)
    const tier=detailLevel(span*focal/max(.01,distance),overlaps,distance)
    const index=floor(tier)
    bins[index].add(data,i,tier-index)
   }
  }
  for(const bin of bins)bin.flush()
 }
 if(plot)update()
 update.ink=material.uniforms.ink
 return update
}

export function swathSample(params){
 const bounds=[-3,-2.33,3,2.33]
 const floorY=(x,z)=>-.146*z+.092*sin(x+1.7*z)+.046*cos(.64*x-3.1*z)
 const tone=(x,z)=>params.tone+.106*sin(.89*x+2.5*z)+.093*cos(z*3.61-.44*x)
 const margin=(x,z)=>1.94-Math.hypot(x*.75,z)+.118*sin(5*x+2*z)+.097*cos(7*z-x)
 const cover=(x,z)=>s(margin(x,z),.083,.46)
 const ground=daleSurface({bounds,segments:[64,53],floorY,seed:params.seed,tone,margin,cover,plot:true,strokeScale:.51})
 scene.add(ground.mesh)
 windSwath(ground,params,{tone,cover,bounds,plot:true})
}
