// Numeric checks on the same built-in generators as the gallery. Keep
// scene inspection out of the production bundle and out of the live DOM.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {levelPlugin,prepareLevels} from './prepare-levels.mjs'
import {impostorPlugin} from './prepare-impostors.mjs'
import {options} from './options.mjs'

// Follow the cloud objects that the player sees. A change of shear
// without horizontal travel used to pass a simple image difference test.
function inspectWind(sky,eye,wind){
 const banks=sky.scene.children.filter(o=>o.userData.recipe?.id.startsWith('sky.')).map(root=>{
  const body=root.children[0].children[0]
  return {root,body,uniforms:body.material.uniforms}
 })
 if(!banks.length)throw Error('No clouds')
 const before=wind.value
 const snapshot=()=>banks.map(({root,uniforms:u})=>[...root.position,u.cover.value,...u.shear.value,...u.zones.value])
 let fronts=0
 try{
  wind.value=.3
  let previous=snapshot()
  const rates=new Set()
  for(let t=1;t<=1340;t++){
   sky.update(t,eye)
   const next=snapshot()
   for(let i=0;i<next.length;i++){
    const [x,y,z,amount]=next[i],[a,b,c,last]=previous[i]
    if(!next[i].every(Number.isFinite)||y!==b)throw Error('Invalid cloud layer')
    if(x<a){
     if(last||amount)throw Error('Cloud wrapped while visible')
     fronts++
    }else{
     if(!(x>a&&z>c&&x-a<60&&z-c<27))throw Error('Cloud has stopped travelling downwind')
     rates.add(Math.round(x-a))
    }
   }
   if(next.slice(0,3).filter(row=>row[3]>.99).length<2)throw Error('All peaks dissipated together')
   previous=next
  }
  if(fronts<2*banks.length||rates.size<3)throw Error('Missed cloud cycle or differential motion')
  wind.value=0
  sky.update(1390,eye)
  wind.value=.9
  sky.update(1390,eye)
  if(JSON.stringify(previous)!==JSON.stringify(snapshot()))throw Error('Wind slider moved a paused cloud')
  sky.update(1390.1,eye)
  const dx=snapshot()[0][0]-previous[0][0]
  if(dx<=0||dx>18)throw Error('Wind resumed with a jump')
  return {banks:banks.length,fronts,rates:rates.size}
 }finally{wind.value=before}
}

async function inspect({inspectStreets,inspectWind,wind,T,scene,field,startCamera,trail,ground,sown,town,lanes,strandPath,streetDistance,coastDistance,blocked,camera,Raycaster,Vector3}){
 const {animate,sky,prepare}=field(null,()=>{})
 // Resolve exactly the opening shot. Loading a panel after the first
 // draw should not turn a foreground oak into a different tree.
 const opening=camera.clone()
 startCamera(opening)
 await prepare(opening)
 function canopy(){
  const draws=[]
  scene.traverseVisible(o=>{
   if(o.userData.level==='impostor'||/^(tree\.|plant\.hedgerow)/.test(o.name)&&o.name.includes(' / ')){
    const opacity=o.userData.level==='impostor'?o.children[0].material.uniforms.plantOpacity.value:o.children[0].userData.plantOpacity
    draws.push([o.userData.level||o.name,o.position.x,o.position.z,opacity])
   }
  })
  return draws
 }
 const initial=canopy()
 if(!initial.some(([id,,z,w])=>id==='tree.oak / 2'&&z>106&&w===1)||
    !initial.some(([id,,,w])=>id==='impostor'&&w===1))throw Error('Missing opening tiers')
 for(let i=0;i<30;i++)animate(0,opening)
 if(JSON.stringify(canopy())!==JSON.stringify(initial))throw Error('Opening plants changed at rest')
 function frame(x,z,yaw=.08,pitch=-.22){
  camera.rotation.set(pitch,yaw,0,'YXZ')
  camera.position.set(x,ground(x,z)+1.68,z)
  camera.updateMatrixWorld()
  animate(0,camera)
 }
 // Test the actual instance attributes. Identical vertex counts alone
 // would not catch a plant rotating to face the viewer or being re-seeded.
 let maxRootError=0,maxOuterError=0,roadMap,windows,maxReducedPixels=0
 function sample(){
  const hashes=[]
  let ears=0,folds=0,mid=0,far=0,reduced=0,banks=0,beds=0
  scene.traverseVisible(m=>{
   if(!m.isMesh)return
   if(m.name==='手绘地表'){
    roadMap=m.material.uniforms.soilInk.value.image
    windows=m.material.uniforms.trailWindows.value
   }
   const {attributes,instanceCount:n}=m.geometry
   if(m.name==='林下草丛与蕨叶'){
    // Verge blades stream in interleaved batches. The planted
    // retaining walls keep small, separate resident attributes.
    const packed=attributes.anchor.data
    if(packed)banks++
    else beds++
    const columns=packed?[packed]:['anchor','dims','facing','shade','light'].map(k=>attributes[k])
    let h=2166136261
    for(const {array,stride,itemSize} of columns){
     const count=n*(stride??itemSize)
     if(n<1||count>array.length)throw Error('Invalid verge batch '+n)
     for(const v of new Uint32Array(array.buffer,array.byteOffset,count))h=Math.imul(h^v,16777619)
    }
    hashes.push(h)
   }
   if(m.name==='连绵麦丛'){
    const {anchor,plot}=attributes
    const simple=m.geometry.index.count===18
    if(simple)reduced+=n
    const {array,stride}=anchor.data
    let h=2166136261
    for(const v of new Uint32Array(array.buffer,array.byteOffset,stride*n))h=Math.imul(h^v,16777619)
    hashes.push(h)
    for(let i=0;i<n;i++){
     const x=anchor.getX(i),y=anchor.getY(i),z=anchor.getZ(i)
     const d=Math.hypot(x-camera.position.x,y-camera.position.y,z-camera.position.z)
     if(simple){
      const size=Math.sqrt(anchor.getW(i)*Math.hypot(plot.getX(i),plot.getY(i)))
      const px=m.material.uniforms.focal.value*Math.min(size,1.42)/d
      maxReducedPixels=Math.max(maxReducedPixels,px)
     }
     if(d>=16&&d<=40)mid++
     if(d>40)far++
     if(Math.abs(x)>64||Math.abs(z-48)>96){
      maxOuterError=Math.max(maxOuterError,Math.abs(y-sky.outerFloor(x,z)))
     }
    }
   }
   if(!attributes.growth||!attributes.root||!attributes.paint||!n)return
   const root=attributes.root.array,growth=attributes.growth.array
   let hash=2166136261
   for(const a of [root,growth]){
    for(const v of new Uint32Array(a.buffer,a.byteOffset,4*n))hash=Math.imul(hash^v,16777619)
   }
   hashes.push(hash)
   for(let i=0;i<n*4;i+=4){
    const x=root[i],y=root[i+1],z=root[i+2]
    const d=Math.hypot(x-camera.position.x,y-camera.position.y,z-camera.position.z)
    maxRootError=Math.max(maxRootError,Math.abs(y+.042-ground(x,z)))
    if(growth[i+3]>1)folds++
    else if(d<6&&m.name==='有穗麦秆')ears++
   }
  })
  return {key:hashes.sort().join(),ears,folds,mid,far,reduced,banks,beds}
 }
 // Read the actual packed buffers from a distant view. Walk into the
 // same patch, requiring a corresponding fold and a full shoot on every
 // old root. Also compare the loaded height, axis and unloaded bend.
 function inheritance(x,z){
  const wanted=new Map(),eye=new Vector3(x,ground(x,z)+1.68,z)
  const key=(x,z)=>x+','+z
  frame(x,z+46,0,-.03)
  scene.traverseVisible(m=>{
   if(m.name!=='连绵麦丛')return
   const {anchor,plot,stroke}=m.geometry.attributes
   for(let i=0;i<m.geometry.instanceCount;i++){
    const u=anchor.getX(i),v=anchor.getZ(i)
    if(Math.abs(u-x)>.86||v>z-3||v<z-6)continue
    const a=plot.getX(i),b=plot.getY(i),w=Math.hypot(a,b)
    wanted.set(key(u,v),[anchor.getY(i)-.042,anchor.getW(i),a/w,b/w,stroke.getX(i),0])
   }
  })
  camera.position.copy(eye)
  camera.lookAt(x,eye.y-.82,z-4.5)
  camera.updateMatrixWorld()
  animate(0,camera)
  scene.traverseVisible(m=>{
   if(!m.isMesh)return
   const {root,growth}=m.geometry.attributes
   if(!root||!growth)return
   for(let j=0;j<m.geometry.instanceCount;j++){
    const id=key(root.getX(j),root.getZ(j)),parent=wanted.get(id)
    if(!parent)continue
    const exact=[root.getY(j),root.getW(j),growth.getX(j),growth.getY(j),growth.getZ(j)]
    if(!exact.every((n,k)=>Math.abs(n-parent[k])<.00001))throw Error('Moved wheat '+id)
    parent[5]|=growth.getW(j)>1?1:2
   }
  })
  if(wanted.size===0||[...wanted.values()].some(v=>v[5]!==3))throw Error('Unmatched distant sheaf '+x+', '+z+' of '+wanted.size)
  return wanted.size
 }
 const matched=[[-16,87],[-8,75],[11,73],[18,82],[-25,88],[2,70]].map(([x,z])=>inheritance(x,z))
 // A single seek from the hilltop to the first hedge must not enlarge
 // a remote panel across the foreground for the next 20 frames.
 frame(trail(72),72,.12,-.09)
 const landing=canopy().filter(([id])=>/^plant[.]hedgerow \/ [12]$/.test(id))
 const landed=Math.max(0,...landing.map(row=>row[3]))
 if(landed<.99)throw Error('No opaque three-dimensional hedge after lane seek: '+landed)
 const samples=[]
 for(const z of [110,92,77,65,53,48,45,37]){
  const x=trail(z)
  frame(x,z)
  const before=sample()
  frame(x,z)
  const still=sample()
  frame(x,z+.081,.51)
  frame(x,z)
  const returned=sample()
  // Spend more than the cache lifetime across town, then come back.
  for(let j=0;j<14;j++)frame(33,15+j*.33,j*.088)
  frame(x,z)
  const after=sample()
  samples.push({z,ears:after.ears,folds:after.folds,mid:after.mid,far:after.far,reduced:after.reduced,banks:after.banks,beds:after.beds,
   stable:[still,returned,after].every(frame=>frame.key===before.key)})
 }
 // Where the two western drainage cuts meet, no elevated sheet
 // should come to the surface in the open row of individual stems.
 let covered=0,minCover=1
 scene.traverse(o=>{
  if(o.name!=='连片穗层')return
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i)
   if(x< -54||x> -22||z<43||z>78||p.getY(i)-ground(x,z)<.08)continue
   minCover=Math.min(minCover,sown(x-.55,z),sown(x+.55,z),sown(x,z-.55),sown(x,z+.55))
   covered++
  }
 })
 // Independent ray cuts through all four sectors of the expanding
 // outer ring. Test the visible triangles, not the source elevation.
 const fieldMesh=scene.getObjectByName('地平线田畴')
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0))
 let cuts=0
 for(const [x,z] of [[-114.18,83.26],[94.12,49.65],[15.52,179.47],[-10.86,-116.94]]){
  const yaw=Math.atan2(-x,48-z)
  frame(0,48,yaw,0)
  for(let i=0;i<8;i++){
   const u=x+i*1.531,v=z-i*1.827
   ray.ray.origin.set(u,100,v)
   const hit=ray.intersectObject(fieldMesh,false)[0]
   if(!hit)throw Error('Missing ground at '+u+', '+v)
   maxOuterError=Math.max(maxOuterError,Math.abs(hit.point.y-sky.outerFloor(u,v)))
   cuts++
  }
 }
 for(let i=0;i<=5423;i++){
  const z=Math.max(3.55,112-i*.02),x=trail(z),y=ground(x,z)
  if(!Number.isFinite(y)||blocked(x,z,y+1.655))throw Error('Lane obstructed at '+x+', '+z)
 }
 // Check all lane centrelines, then cast through the real doorway
 // triangles. A passable collision box alone can still hide a solid door.
 // Separating axes in the two local frames, allowing for roof overhang.
 for(const [i,q] of town.lots.entries())for(const other of town.lots.slice(i+1)){
  const gap=[q,other].some(({c,s})=>[[c,-s],[s,c]].some(([a,b])=>{
   const span=p=>(p.a+.53)*Math.abs(p.c*a-p.s*b)+(p.b+.53)*Math.abs(p.s*a+p.c*b)
   return Math.abs((q.x-other.x)*a+(q.z-other.z)*b)>span(q)+span(other)
  }))
  if(!gap)throw Error('Overlapping roofs at '+q.x+', '+q.z)
 }
 const rooms=town.lots.filter(q=>q.door)
 const masonry=[]
 // Use the complete structural index. The colour pass has just culled
 // sections behind the eye while looking at the outer field.
 scene.updateMatrixWorld()
 scene.traverse(o=>{
  if(!o.isMesh||!o.userData.fixed||!o.userData.lod)return
  const solid=new T.Mesh(o.userData.draft??o.geometry,o.material)
  solid.matrixWorld.copy(o.matrixWorld)
  solid.name=o.name
  masonry.push(solid)
 })
 if(!masonry.length||rooms.length!==17)throw Error('Missing village meshes or doors')
 const walkways=inspectStreets(scene,masonry,ground)
 for(const lane of lanes){
  for(let i=1;i<lane.length;i++){
   const [a,b]=lane[i-1],[c,d]=lane[i]
   const steps=Math.ceil(Math.hypot(c-a,d-b)/.096)
   for(let j=0;j<=steps;j++){
    const x=a+(c-a)*j/steps,z=b+(d-b)*j/steps,y=ground(x,z)
    if(!Number.isFinite(y)||streetDistance(x,z)>.001||blocked(x,z,y+1.655)||blocked(x,z,y+2.085))
     throw Error('Lane blocked at '+x+', '+z)
   }
  }
 }
 if(Math.abs(coastDistance(...strandPath.at(-1)))>.3)throw Error('Beach path misses tide line')
 for(const q of rooms){
  const [x,z]=q.mouth(1.72)
  if(streetDistance(...q.mouth(.04))>.001)throw Error('Lane misses doorstep')
  for(let j=-15;j<=16;j++){
   const [u,v]=q.mouth(j*.1)
   for(const h of [1.655,2.085])if(blocked(u,v,ground(u,v)+h))throw Error('Door blocked at '+u+', '+v)
  }
  ray.ray.direction.set(-q.s,0,-q.c)
  ray.far=3.2
  for(const h of [1.23,2.085]){
   ray.ray.origin.set(x,q.y+q.door.sill+h,z)
   const hit=ray.intersectObjects(masonry,false)[0]
   if(hit)throw Error('Closed doorway at '+x+', '+z+' by '+hit.object.name+' at '+hit.distance)
  }
  if(!blocked(q.x-q.s*q.b,q.z-q.c*q.b,q.y+1.6))throw Error('Open rear wall')
 }
 // The two pages overlapping at each atlas seam must paint the
 // same patch. Ignore gutters and sub-pixel canvas rounding.
 const ctx=roadMap.getContext('2d'),w=roadMap.width/3,h=roadMap.height/4
 let maxSeam=0
 if(windows.length!==24||w!==h)throw Error('Unexpected trail atlas')
 for(let j=0;j<windows.length/2-1;j++){
  const offset=Math.round((windows[2*j+2]-windows[2*j])*w)
  const count=w-Math.abs(offset)-40
  if(count<24)throw Error('Trail windows do not overlap at '+j)
  const strip=(page,x,y)=>ctx.getImageData((page%3)*w+x+20,(Math.floor(page/3)+y)*h-6,count,12).data
  const a=strip(j,Math.max(0,offset),61/64)
  const b=strip(j+1,Math.max(0,-offset),3/64)
  let diff=0
  for(let i=0;i<a.length;i++)diff+=Math.abs(a[i]-b[i])
  maxSeam=Math.max(maxSeam,diff/a.length)
 }
 // The staircase has the highest-priority near trees. Allow the
 // shared tree module to load and its distance transition to finish.
 let detailed=false
 for(let j=0;j<32&&!detailed;j++){
  frame(5.66,18.89,-.811,.199)
  if(j%4===0)await new Promise(resolve=>setTimeout(resolve,10))
  scene.traverseVisible(m=>{
   if(m.name.startsWith('tree.')&&m.name.endsWith(' / 2'))detailed=true
  })
 }
 // Walk to the same oak, not a different copy of its recipe. A change
 // of view must not insert the simplified tree between card and model.
 const distance=o=>Math.hypot(o.position.x+9.54,o.position.z-16.12)
 const trees=[]
 scene.traverse(o=>{if(o.name==='tree.oak / 0')trees.push(o)})
 const base=trees.sort((a,b)=>distance(a)-distance(b))[0],track=base.parent
 if(distance(base)>.8)throw Error('Missing slope oak')
 const {x,z}=base.position
 function approach(d){
  const pitch=Math.atan2(ground(x,z)+.41-ground(x,z+d),d)
  frame(x,z+d,0,pitch)
 }
 // A fixed strip of pasture remains in the centre of both frusta.
 const plants=new Map()
 function rootCheck(){
  let coarse=0,fine=0
  scene.traverseVisible(o=>{
   if(o.name!=='山坡草丛')return
   const {anchor}=o.geometry.attributes
   const simple=o.geometry.index.count===18
   for(let i=0;i<o.geometry.instanceCount;i++){
    const x=anchor.getX(i),y=anchor.getY(i),z=anchor.getZ(i)
    if(x< -13||x> -7||z<19||z>23)continue
    if(Math.abs(ground(x,z)-y)>.0001)throw Error('Pasture root above the bank')
    const key=x+'/'+z
    if(simple){plants.set(key,anchor.getW(i));coarse++}
    else if(plants.get(key)===anchor.getW(i))fine++
   }
  })
  return {coarse,fine}
 }
 for(let j=0;j<80;j++){
  approach(92)
  if(j%6===0)await new Promise(r=>setTimeout(r,6))
 }
 const distant=rootCheck()
 const overlap=[0,0]
 let last,worst=0,least=1
 function read(d){
  const sizes=[0,0,0,0]
  for(const child of track.children){
   if(!child.visible||!child.position.equals(base.position))continue
   if(child.userData.level==='impostor')sizes[0]=child.children[0].material.uniforms.plantOpacity.value
   else if(child.name.startsWith('tree.oak / '))sizes[1+Number(child.name.at(-1))]=child.children[0].userData.plantOpacity
  }
  if(sizes[1]>.001)throw Error('Unexpected fallback on the approach at '+d)
  if(sizes[0]&&sizes[2])overlap[0]++
  if(sizes[2]&&sizes[3])overlap[1]++
  if(last)worst=Math.max(worst,...sizes.map((v,i)=>Math.abs(last[i]-v)))
  least=Math.min(least,Math.max(...sizes))
  if(base.children.some(m=>m.userData.shadowSource))throw Error('View-dependent shadow shape')
  last=sizes
 }
 read(92)
 if(last[0]<.999)throw Error('No ready multi-view atlas')
 let close
 for(let i=1;i<=440;i++){
  const d=92-i*.2
  approach(d);read(d)
  if(i===400)close=rootCheck()
  if(i%13===0)await new Promise(r=>setTimeout(r,0))
 }
 if(last[3]<.999)throw Error('Full oak missing on arrival')
 for(let i=1;i<=440;i++){
  const d=4+i*.2
  approach(d);read(d)
 }
 if(last[0]<.999)throw Error('No far atlas on return')
 // Reproduce the return walk. Move the eye used for culling, blade
 // counts and shader distances, but keep the projection and wind still.
 // This catches density changes even when every root stays the same height.
 const renderer=new T.WebGLRenderer({antialias:true})
 const width=160,height=112,gl=renderer.getContext()
 renderer.setSize(width,height,false)
 const plot=new T.Scene()
 function strip(name,x,z){
  const lens=new T.PerspectiveCamera(48,width/height,.03,40)
  const y=ground(x,z)
  lens.position.set(x,y+1.42,z-2)
  lens.lookAt(x,y+.36,z)
  lens.updateMatrixWorld()
  lens.matrixWorldAutoUpdate=false
  function readAt(d){
   camera.position.set(x,y+1.42,z-d)
   camera.lookAt(x,y+.36,z)
   camera.updateMatrixWorld()
   animate(0,camera)
   lens.matrixWorld.setPosition(camera.position)
   let count=0
   scene.traverseVisible(o=>{
    if(o.name!==name)return
    const {attributes,index,instanceCount}=o.geometry,root=attributes.root??attributes.anchor
    const ids=[]
    for(let i=0;i<instanceCount;i++){
     if(Math.abs(root.getX(i)-x)<.85&&Math.abs(root.getZ(i)-z)<.5)ids.push(i)
    }
    if(!ids.length)return
    count+=ids.length
    const g=new T.InstancedBufferGeometry()
    g.instanceCount=ids.length
    g.setIndex(index)
    for(const [attr,a] of Object.entries(attributes)){
     if(!a.isInstancedBufferAttribute&&!a.data?.isInstancedInterleavedBuffer){g.setAttribute(attr,a);continue}
     const data=new Float32Array(ids.length*a.itemSize)
     for(const [j,id] of ids.entries())for(let k=0;k<a.itemSize;k++)data[j*a.itemSize+k]=a.getComponent(id,k)
     g.setAttribute(attr,new T.InstancedBufferAttribute(data,a.itemSize))
    }
    const m=new T.Mesh(g,o.material)
    m.frustumCulled=false
    plot.add(m)
   })
   renderer.render(plot,lens)
   const pixels=new Uint8Array(width*height*4)
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   for(const m of plot.children)m.geometry.dispose()
   plot.clear()
   if(count<2||!pixels.some((v,i)=>i%4!==3&&v>20)||gl.getError())throw Error('Empty plant strip: '+name+' '+count)
   return {count,pixels}
  }
  const near=readAt(2),far=readAt(6.6)
  let changes=0
  for(let i=0;i<near.pixels.length;i+=4){
   for(let k=i;k<i+3;k++)if(Math.abs(near.pixels[k]-far.pixels[k])>18){changes++;break}
  }
  if(near.count!==far.count||changes>width*height*.001)
   throw Error('Unstable foreground '+name+' roots '+near.count+'/'+far.count+', pixels '+changes)
  return {name,roots:near.count,changes}
 }
 const strips=[strip('有穗麦秆',-5.5,44.5),strip('山坡草丛',-10,21),strip('连绵草甸',-10,21)]
 // Recheck a high planting with a fixed projection. Moving the clock at
 // full wind must change the leaf silhouette, never the trunk or fruit.
 const orchard=camera.clone()
 orchard.position.set(-12.81,ground(-12.81,20.71)+2.37,20.71)
 orchard.rotation.set(.04,-.26,0,'YXZ')
 orchard.fov=38
 orchard.updateProjectionMatrix()
 orchard.updateMatrixWorld()
 for(let i=0;i<38;i++)animate(0,orchard)
 scene.updateMatrixWorld()
 let apple,panels=0
 scene.traverse(o=>{
  if(!o.isMesh)return
  const id=o.parent?.name??''
  const card=o.parent?.userData.level==='impostor'
  if(!card&&!/^(tree\.|plant\.hedgerow)\S* \/ [012]$/.test(id))return
  const {defines,side}=o.material
  if(!defines.RIGID_BOLE)throw Error('Unanchored plant '+id)
  if(card)panels++
  if(!card&&defines.GRADED_SPRAYS&&(!defines.ROOTED_SPRAYS||side!==T.DoubleSide))
   throw Error('Camera-facing bough '+id)
  if(id==='tree.apple / 2'&&o.parent.visible&&(!apple||o.parent.position.distanceTo(orchard.position)<apple.position.distanceTo(orchard.position)))apple=o.parent
 })
 if(!panels||!apple||apple.position.y<4)throw Error('Missing elevated fruit tree or distant panels')
 function windDelta(part){
  const source=apple.children.find(o=>o.material.defines[part])
  const m=new T.Mesh(source.geometry,source.material)
  m.matrixAutoUpdate=false
  m.matrix.copy(source.matrixWorld)
  m.userData.plantOpacity=1
  m.onBeforeRender=source.onBeforeRender
  m.frustumCulled=false
  plot.add(m)
  const {windPower,seconds}=m.material.uniforms,power=windPower.value,time=seconds.value
  function take(t){
   windPower.value=1;seconds.value=t
   renderer.render(plot,orchard)
   const pixels=new Uint8Array(width*height*4)
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
   return pixels
  }
  const a=take(0),b=take(2)
  windPower.value=power;seconds.value=time
  plot.clear()
  let changes=0,ink=0
  for(let i=0;i<a.length;i+=4){
   if(a[i]+a[i+1]+a[i+2]>15)ink++
   if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>12)changes++
  }
  if(ink<100||gl.getError())throw Error('Invalid orchard probe '+part+' '+ink)
  return changes
 }
 const bole=windDelta('RIDGED_BARK'),leaves=windDelta('GRADED_SPRAYS')
 if(bole||leaves<10)throw Error('Unexpected wind response '+bole+' / '+leaves)
 renderer.dispose()
 return {drift:inspectWind(sky,opening,wind),matched,walkways,bole,leaves,panels,strips,doors:rooms.length,lanes:lanes.length,landed,covered,minCover,opening:initial.length,samples,zoom:windows[1],maxRootError,maxOuterError,cuts,maxSeam,detailed,maxReducedPixels,
  bank:{distant,close,overlap,worst,least}}
}

// Simulate a slow atlas on a cold cache and a second scene taking over.
// Both use the real catalogue and readers, with no production test hooks.
async function delayed({Group,camera,atlases,fieldVegetation,canopies,disposeObject}){
 const id='tree.oak',resume=atlases[id],parent=new Group()
 const row={id,x:0,z:0,scale:3.7/canopies[id].size[1]}
 const plant=notify=>fieldVegetation([row],()=>0,notify,canopies,{impostors:true})
 const eye=camera.clone()
 eye.position.set(0,2,105)
 eye.updateMatrixWorld()
 let deliver,refresh
 const network=new Promise(resolve=>{deliver=resolve})
 const notified=new Promise(resolve=>{refresh=resolve})
 atlases[id]=()=>network.then(resume)
 try{
  const walk=plant(refresh)
  parent.add(walk.root)
  await walk.prepare(eye)
  const tree=walk.root.getObjectByName(id+' / 0')
  if(!tree.visible||tree.children[0].userData.plantOpacity!==1)throw Error('Empty opening while offline')
  deliver()
  if(!await Promise.race([notified.then(()=>true),new Promise(resolve=>setTimeout(resolve,1500))]))throw Error('No late redraw')
  let overlap=0,prior=0
  for(let step=0;step<30;step++){
   walk.update(eye)
   const card=walk.root.children.find(o=>o.userData.level==='impostor')
   const fade=card?.visible?card.children[0].material.uniforms.plantOpacity.value:0
   if(fade&&tree.visible)overlap++
   if(fade<prior||fade-prior>.12||(!tree.visible&&fade<.99))throw Error('Abrupt late handoff')
   prior=fade
  }
  if(overlap<8||prior!==1||tree.visible)throw Error('Missing late atlas')
  // Jump directly from this atlas to its trunk before either detail
  // reader has resolved. The original proxy must cover the first frame.
  eye.position.z=3
  walk.update(eye)
  if(!tree.visible||tree.children[0].userData.plantOpacity!==1||
    walk.root.children.some(o=>o.userData.level==='impostor'&&o.visible))
   throw Error('Magnified atlas after direct seek without nearby geometry')
  eye.position.z=105
  // Cancelling a second opening should never install into a retired root.
  const retired=plant()
  parent.add(retired.root)
  const count=retired.root.children.length
  await retired.prepare(eye,()=>false)
  if(retired.root.children.length!==count)throw Error('Retired scene installed atlas')
  // Walk past a preloaded grove twice. The off-screen instances leave
  // the scene, but the single, now dormant, geometry belongs to the grove.
  const grove=fieldVegetation([row],()=>0,()=>{},canopies,{impostors:true,keepDetails:[id]})
  parent.add(grove.root)
  await grove.prepare(eye)
  let shape,disposed=0
  for(let pass=0;pass<2;pass++){
   eye.position.z=3
   grove.update(eye)
   const mesh=grove.root.getObjectByName(id+' / 2')?.children[0]
   if(!mesh||pass&&shape!==mesh.geometry)throw Error('Tree rebuilt on approach')
   if(!pass){
    shape=mesh.geometry
    shape.addEventListener('dispose',()=>disposed++)
   }
   eye.position.z=105
   for(let i=0;i<3;i++)grove.update(eye)
   if(disposed||grove.root.getObjectByName(id+' / 2'))throw Error('Grove retained the wrong resources')
  }
  disposeObject(grove.root)
  if(disposed!==1)throw Error('Dormant tree was not released exactly once')
  // A planted hedge is not the stock showcase hedge. Every sparse
  // mark has to be present on its actual branch in both closer tiers.
  const hedge=fieldVegetation([{id:'plant.hedgerow',x:0,z:0,yaw:.54,
   params:{seed:771,bushHeight:1.4,hedgeLength:4.1,density:.88}}],()=>0,
   ()=>{},canopies,{impostors:true,rooted:true})
  parent.add(hedge.root)
  await hedge.prepare(eye)
  if(hedge.root.children.some(o=>o.userData.level==='impostor'))throw Error('Unrelated hedge atlas')
  eye.position.z=3
  for(let i=0;i<4;i++)hedge.update(eye)
  const anchors=[0,1,2].map(level=>{
   const group=hedge.root.getObjectByName('plant.hedgerow / '+level)
   const spray=group.children.find(o=>o.material.defines.ROOTED_SPRAYS)
   const {anchor,direction,shape,ink}=spray.geometry.attributes,keys=new Set()
   for(let i=0;i<anchor.count;i++){
    const key=[anchor,direction,ink].flatMap(a=>[a.getX(i),a.getY(i),a.getZ(i)])
    keys.add([...key,shape.getZ(i),shape.getW(i)].join('/'))
   }
   return keys
  })
  for(const l of [0,1]){
   if(anchors[l].size>=anchors[l+1].size||anchors[l].size<10)throw Error('Bad hedge reduction')
   for(const key of anchors[l])if(!anchors[l+1].has(key))throw Error('Bough moved on approach '+key)
  }
  return {overlap,hedge:anchors.map(s=>s.size)}
 }finally{
  atlases[id]=resume
  disposeObject(parent)
 }
}

const species=['tree.oak','tree.apple','tree.juniper']
const {file}=await prepareLevels()
const saved=JSON.parse(readFileSync('src/scenes/golden-field/canopies.json','utf8'))
// The two width bytes can change as the interior wash recedes. Preserve
// every anchor, normal, pigment, orientation and stamp, including repeats.
function sprays(tree){
 const raw=Buffer.from(tree.leaves,'base64').toString('latin1')
 const counts=new Map()
 for(let i=0;i<raw.length;i+=16){
  const key=raw.slice(i,i+3)+raw.slice(i+5,i+16)
  counts.set(key,(counts.get(key)||0)+1)
 }
 return counts
}
let inherited=0
for(const id of species){
 const far=JSON.parse(readFileSync(file(id,'far'),'utf8'))
 const middle=JSON.parse(readFileSync(file(id,'middle'),'utf8'))
 assert.deepEqual(saved[id],far,id+' startup canopy out of date')
 assert(far.rooted&&far.wood[0][0][4]&&far.wood.filter(path=>path[0][4]).length>1,id+' lost its trunk or forks')
 assert.deepEqual(far.wood,middle.wood.slice(0,far.wood.length),id+' trunk changed on approach')
 const next=sprays(middle)
 for(const [key,count] of sprays(far)){
  assert(next.get(key)>=count,id+' crown shifted on approach')
  inherited+=count
 }
 if(id==='tree.apple'){
  assert(far.fruit.length>0)
  assert.deepEqual(far.fruit,middle.fruit)
 }
}
console.log('Orchard sprays shared by both levels',inherited)
const plugins=[await levelPlugin({only:species}),await impostorPlugin({only:[...species,'plant.hedgerow']})]
const bundle=await build({...options,plugins,stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {inspectStreets} from './scripts/golden-streets.mjs'
 import {wind} from './src/environment/wind.js'
 import {Group,PerspectiveCamera,Raycaster,Vector3} from 'three'
 import {atlases} from './library/levels/impostors/prepared.js'
 import {disposeObject} from './src/core/resources.js'
 import {fieldVegetation} from './src/environment/vegetation.js'
 import canopies from './src/scenes/golden-field/canopies.json'
 import {scene} from './src/materials/batches.js'
 import {town,lanes,strandPath,streetDistance} from './src/scenes/golden-field/village.js'
 import {sown,coastDistance} from './src/scenes/golden-field/landscape.js'
 import {build as field,startCamera,trail,floorY as ground,view} from './src/scenes/golden-field/index.js'
 const camera=new PerspectiveCamera(62,804/485,.03,view.far)
 window.inspectDelay=()=> (${delayed})({Group,camera,atlases,fieldVegetation,canopies,disposeObject})
 window.inspectField=()=> (${inspect})({inspectStreets,inspectWind:${inspectWind},wind,T,scene,field,startCamera,trail,ground,sown,town,lanes,strandPath,streetDistance,coastDistance,blocked:view.flight.blocked,camera,Raycaster,Vector3})
`}})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({viewport:{width:804,height:485},offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 console.log('Late atlas overlap and cancelled start passed',await page.evaluate(()=>window.inspectDelay()))
 const result=await page.evaluate(()=>window.inspectField())
 console.log('Distant roots retained through both refinements',result.matched)
 console.log('Moving cloud fronts, pause and wind changes',result.drift)
 console.table(result.strips)
 console.log('Anchored panels, wood and leaf pixel changes',result.panels,result.bole,result.leaves)
 console.log('Walkable lanes, shore and open doors',result.lanes,result.doors,result.walkways)
 console.log('Raised wheat underpainting at the swale',result.covered,result.minCover)
 assert(result.covered>200&&result.minCover>.4)
 console.log('Direct seek to first hedge',result.landed)
 console.log('Stable opening plant tiers',result.opening)
 console.table(result.samples)
 assert.deepEqual(errors,[])
 // The farm now reserves its forecourts. Seven crop stations must
 // contain heads nearby, the junction inside the yard must be clear.
 assert(result.samples.every(s=>s.stable&&s.banks>0&&s.banks<=4&&s.beds>0&&s.beds<=4))
 assert(result.samples.filter(s=>s.z>=45).every(s=>s.ears>20&&s.folds>50&&s.mid>0&&s.far>0))
 assert.equal(result.samples.find(s=>s.z===37).ears,0)
 assert(result.maxRootError<.0001)
 assert(result.maxReducedPixels>0&&result.maxReducedPixels<13)
 assert(result.cuts===32&&result.maxOuterError<.0001)
 console.log('Trail sampling scale',result.zoom,'max seam error',result.maxSeam)
 assert(result.zoom>1.5&&result.maxSeam<.5)
 assert(result.detailed)
 console.log('Hill round trip',result.bank)
 const {distant,close,overlap,worst,least}=result.bank
 assert(distant.coarse>20&&close.fine===distant.coarse)
 assert(overlap.every(n=>n>5)&&worst<.12&&least>.78)
 console.log('Largest projected tuft on reduced mesh',result.maxReducedPixels,'px')
 console.log('Stable wheat, terrain, open route, path joins and full trees passed',result.maxRootError,result.maxOuterError,result.maxSeam)
}finally{await browser.close()}
