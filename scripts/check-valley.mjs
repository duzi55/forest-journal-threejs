// The gallery, terrain study and player all use these generators.
// Exercise the real buffers and a WebGL 2 readback without a public site.
import {build} from 'esbuild'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {valleyPlugins} from './valley-plugins.mjs'
import {options} from './options.mjs'

async function inspect({T,scene,plan,valleyProbes,resetSeed,light,setNorth,setHour,setSunDirection,clock,wind,
 miniature,treeShadows,clearScene,facetedRock,riverPebble,writeRock,valleyOverhang,land,checkHeadwaters},bench){
 function require(ok,msg){if(!ok)throw Error(msg)}
 // A cut has one shared boundary. Every edge has a neighbour and every
 // triangle winds outward, including the bevels of water-worn stones.
 for(const worn of [true,false])for(let seed=0;seed<256;seed++){
  const place=(x,y,z)=>new T.Vector3(3*x+.13*y,y-.27*x,z)
  const faces=worn?riverPebble(seed,place,seed%2===0):facetedRock(seed,place)
  const vertices=new Map(),edges=new Map(),index=[],points=[]
  const id=v=>{
   if(!vertices.has(v))vertices.set(v,vertices.size)
   return vertices.get(v)
  }
  for(const f of faces){
   let a=id(f.corners.at(-1))
   for(const p of f.corners){
    const b=id(p),k=Math.min(a,b)*65536+Math.max(a,b)
    edges.set(k,(edges.get(k)||0)+1)
    a=b
   }
  }
  require(vertices.size-edges.size+faces.length===2&&[...edges.values()].every(n=>n===2),'Open cut '+seed)
  if(worn){
   const local=[...vertices.keys()].map(q=>q.local)
   const reach=pts=>Math.max(...pts.map(p=>Math.hypot(p.x,p.z)))
   const belt=reach(local.filter(p=>p.y>.36&&p.y<.53))
   require(belt>.9&&reach(local.filter(p=>p.y>.90))<.8*belt,'Flat cobble crown '+seed)
   require(reach(local.filter(p=>p.y<.16))<.9*belt,'Vertical cobble heel '+seed)
   for(const f of faces)for(const n of f.normals)
    require(n.dot(f.normal)>0,'Inverted cobble normal '+seed)
  }
  writeRock(faces,index,({p},normal)=>points.push({p,normal})-1)
  for(let i=0;i<index.length;i+=3){
   const {p:a,normal}=points[index[i]],b=points[index[i+1]].p,c=points[index[i+2]].p
   require(b.clone().sub(a).cross(c.clone().sub(a)).dot(normal)>0,'Inverted rock face '+seed)
  }
 }
 const width=448,height=252
 const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(width,height,false)
 renderer.info.autoReset=false
 const gl=renderer.getContext(),shadow=treeShadows(renderer),lens=miniature(renderer)
 const camera=new T.PerspectiveCamera(44,width/height,.04,plan.view.far)
 resetSeed()
 setNorth(plan.view.north)
 setHour(9)
 clock.value=wind.value=0
 light.enabledForest.value=1
 light.canvasHeight.value=height
 const t0=performance.now(),model=plan.build()
 shadow.attach(scene,plan.view.shadowSpan,plan.view.shadowFrame)
 plan.startCamera(camera)
 await model.prepare(camera)
 const buildMs=Math.round(performance.now()-t0)
 let maxRise=0,minEye=Infinity,prev,steps=0
 for(let i=0;i<=Math.round(-plan.endZ*60);i++){
  const z=-i/60,x=plan.trail(z),y=plan.eyeY(z)
  require(!plan.view.flight.blocked(x,z,y),'Obstructed at '+z)
  minEye=Math.min(minEye,y-plan.floorY(x,z))
  maxRise=Math.max(maxRise,Math.abs(y-(prev??y)))
  prev=y
  steps++
 }
 require(maxRise<.03&&minEye>1.25,'Camera jumps or clips the route')
 const water=scene.getObjectByName('银溪 · 碎光与回水')
 require(water.material.transparent,'Lost submerged rock pass')
 const {position,section}=water.geometry.attributes
 const widthOfRow=position.count/561
 require(widthOfRow%2===1,'Missing midstream station')
 let reaches=0,wet=false
 for(let i=0;i<position.count;i+=widthOfRow){
  const mid=section.getW(i+(widthOfRow-1)/2)
  require(section.getW(i)<0&&section.getW(i+widthOfRow-1)<0,'Water leaks across bank at '+position.getZ(i))
  if(mid>0&&!wet)reaches++
  wet=mid>0
  if(!wet)for(let j=0;j<widthOfRow;j++)require(section.getW(i+j)<=0,'Detached puddle')
 }
 require(reaches===1&&!wet,'Broken or unbounded creek')
 // Keep the story scale tied to the reference frame, including the
 // exact stage height. Bounding boxes in world axes overestimate a cape.
 plan.startCamera(camera)
 const travellers=scene.getObjectByName('临溪旅人')
 const point=new T.Vector3()
 const silhouettes=travellers.children.filter(o=>o.userData.solidOccluder).map(person=>{
  const bounds=new T.Box2(),pos=person.geometry.attributes.position
  const pixel=new T.Vector2()
  for(let i=0;i<pos.count;i++){
   point.fromBufferAttribute(pos,i).applyMatrix4(person.matrixWorld).project(camera)
   bounds.expandByPoint(pixel.set((1+point.x)*720,(1-point.y)*405))
  }
  const {min,max}=bounds
  return [min.x,min.y,max.x,max.y].map(x=>+x.toFixed(1))
 })
 for(const [i,expected] of [[0,[495,505,526,568]],[1,[535,533,564,571]]]){
  require(silhouettes[i].every((value,k)=>Math.abs(value-expected[k])<4),'Lookout scale changed '+silhouettes[i])
 }
 const grades=scene.getObjectByName('风痕草甸').children.filter(o=>o.geometry.isInstancedBufferGeometry)
 const tufts=grades[0]
 require(grades.length===3&&grades.map(o=>o.geometry.index.count/3).join()==='36,16,4','Missing graded grass')
 const soil=scene.getObjectByName('青岚坡地')
 for(const key of ['meadowRange','angleScale'])require(
  tufts.material.uniforms[key]===soil.material.uniforms[key],'Detached grass and ground '+key)
 const fine=scene.getObjectByName('风痕草甸 · 草丛投影')
 const solids=light.solidDepthMap.value
 require(fine.userData.fineShadow&&solids&&solids.image.width===plan.view.shadowFrame.resolution
  &&solids.image.height===solids.image.width,'Missing solid depth behind fine casters')
 function sample(z){
  camera.position.set(plan.trail(z),plan.eyeY(z),z)
  plan.compose(camera)
  model.animate(0,camera)
  const counts=[]
  let hash=2166136261,total=0
  for(const {geometry:grass} of grades){
   const count=grass.instanceCount
   counts.push(count);total+=count
   require(count>=0&&count<=grass.attributes.root.count,'Bad visible grass count')
   for(const attr of ['root','foot','swath','knot']){
    const a=grass.attributes[attr]
    for(const v of new Uint32Array(a.array.buffer,a.array.byteOffset,count*a.itemSize))hash=Math.imul(hash^v,16777619)
   }
  }
  require(total>0,'No grass in visible range')
  const {index,drawRange}=stands.geometry
  for(let i=0;i<drawRange.count;i+=3)hash=Math.imul(hash^index.getX(i),16777619)
  return counts.join('/')+'@'+hash
 }
 const stands=scene.getObjectByName('远坡草带')
 const headwaters=checkHeadwaters(T,scene,model,require)
 const path=[0,-10,-19,-25,-29,-33,-38,-46,plan.endZ]
 const outward=path.map(sample)
 const reverse=path.slice().reverse().map(sample).reverse()
 require(outward.every((h,i)=>h===reverse[i]),'Plant positions changed on the return walk')
 plan.startCamera(camera)
 await model.prepare(camera)
 // The tree/hedge loaders and the fitted timber reducer finish after the
 // sun has first traversed the valley. Relighting must include those meshes.
 const {sunlight:sun,sky}=model
 const timber=scene.getObjectByName('断木与倒木')
 const plants=scene.getObjectByName('松林与溪岸灌丛')
 const slabs=scene.getObjectByName('青黛岩台')
 require(timber.children.length===25,'Missing planted timber')
 for(const group of timber.children){
  const [near,middle,far]=group.children.filter(o=>o.material.uniforms.plantOpacity)
  require(near&&middle&&far&&near.userData.solidOccluder&&!middle.userData.solidOccluder&&!far.userData.solidOccluder,
   'Fitted wood must have three render levels and a single caster')
  for(const tier of [middle,far])require(tier.material===near.material&&tier.matrix.equals(near.matrix),
   'Wood floated between levels '+near.name)
 }
 let blends=0
 function verifyLight(){
  // Check actual fitted geometry, including a moving view where the two
  // opacity values used to punch matching holes through the fallen trunk.
  for(const group of timber.children){
   const shown=group.children.filter(o=>o.visible&&o.material.uniforms.plantOpacity)
   if(shown.length>1)blends++
   require(shown.length<=2&&(!shown.length||shown.some(o=>o.userData.plantOpacity===1)),
    'Both solid timber levels are perforated '+group.name)
  }
  let receivers=0
  for(const root of [timber,plants,slabs,travellers,soil,scene.getObjectByName('银蓝山溪'),...grades]){
   root.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material,u=m.uniforms
    for(const key of ['beam','sky','crownMap','sunFilterMap','sunU','sunV','sunAmbient','sunKey','sunControl']){
     require(u[key]=== (light[key]??sun[key]),'Split '+key+' on '+(o.name||root.name))
    }
    require(m.defines.SUN_FILTER,'No cloud projection on '+o.name)
    if(root===plants)require(m.defines.RIGID_BOLE,'Plant root moves with wind '+o.name)
    receivers++
   })
  }
  return receivers
 }
 // Check the loaded buffers, including the permanent collision proxies.
 const habitats=plants.userData.habitats
 for(const k of ['bank','shade','edge','root','fern','sorrel','turf'])require(habitats[k]>0,'Missing habitat '+k)
 require(habitats.bank+habitats.shade+habitats.edge+habitats.root===habitats.fern+habitats.sorrel+habitats.turf,
  'Understory counted twice')
 plants.updateWorldMatrix(true,true)
 slabs.updateWorldMatrix(true,false)
 const pine=[0,1,2].map(i=>plants.getObjectByName(valleyOverhang.id+' / '+i))
 require(pine.every(level=>level&&level.matrixWorld.equals(pine[0].matrixWorld)),
  'Cliff pine moved or lost a level')
 const nearBark=pine[2].children.find(o=>o.material.uniforms.paintAtlas)
 require(nearBark&&!nearBark.material.defines.RIDGED_BARK,'Generic bark obscures the root brush')
 // The hanging spur should still end in wood when the crown is rebuilt.
 // Check both prongs, including the one that crosses the distant rock.
 const needles=pine[2].children.find(o=>o.geometry.attributes.anchor)
 const nearTip=new T.Vector3()
 function nearest(buffer,tip,quad){
  let gap=Infinity
  for(let i=0;i<buffer.count;i++){
   // A short needle spray on the neighbouring lower limb can be close
   // to a tip without reaching it. Bound each card by its half diagonal.
   const reach=quad ? .5*Math.hypot(quad.getX(i),quad.getY(i)) : 0
   gap=Math.min(gap,nearTip.fromBufferAttribute(buffer,i).distanceTo(tip)-reach)
  }
  return gap
 }
 for(const tip of [new T.Vector3(5.46,3.38,-.16),new T.Vector3(4.95,3.16,-.06)]){
  require(nearest(nearBark.geometry.attributes.position,tip)<.025,'Lost dry pine fork')
  require(nearest(needles.geometry.attributes.anchor,tip,needles.geometry.attributes.shape)>.03,'Dry pine fork covered by a needle cluster')
 }
 const down=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
 const fullSlope=new T.Mesh(soil.userData.full,soil.material)
 require(soil.userData.draft.index.count<soil.userData.full.index.count,
  'Slope caster still uses the complete survey')
 const rootDepths=[],axes=new Set(),probe=new T.Vector3()
 function depth(p){
  down.ray.origin.copy(p).y+=10
  return down.intersectObjects([fullSlope,slabs],false)[0]?.point.y-p.y
 }
 for(const group of plants.children)for(const mesh of group.children){
  const paths=mesh.userData.rootPaths
  if(!paths)continue
  axes.add(paths)
  const pos=mesh.geometry.attributes.position
  for(const path of paths){
   const {seat:tip,r}=path.at(-1)
   if(mesh.userData.treePart==='wood'){
    const gap=depth(tip)
    require(gap>.025&&gap<.3,'Root is detached or buried '+gap+' '+group.name)
    rootDepths.push(+gap.toFixed(3))
    for(const node of path.slice(2,-1)){
     const mid=depth(node.seat)
     require(mid>=-node.r&&mid<node.r+.26,'Root misses surface along slope '+mid+' '+group.name)
    }
   }
   let closest=Infinity
   for(let i=0;i<pos.count;i++){
    probe.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
    closest=Math.min(closest,probe.distanceTo(tip))
   }
   require(closest<r+.08,'Wood misses seated root '+closest+' '+group.name+' '+tip.toArray())
  }
 }
 const cliffPaths=nearBark.userData.rootPaths
 const forks=cliffPaths.filter(line=>line[0].fork)
 require(forks.length===3&&forks.every(([start])=>cliffPaths.some(parent=>
  !parent[0].fork&&parent.some(node=>node.r>start.r&&node.seat.distanceTo(start.seat)<.04))),
  'Broken pine root fork')
 require(rootDepths.length===21&&axes.size===4&&nearBark.userData.rootPaths===pine[0].children.find(o=>o.userData.rootPaths).userData.rootPaths,
  'Lost root plan across levels')
 // At the low readback resolution these small plants have already
 // faded out. Stream the real batches at the reference camera scale.
 function rockAnchors(z){
  sample(z)
  const roots=new Map()
  scene.traverse(o=>{
   if(!o.visible||o.name!=='林下草丛与蕨叶')return
   const {attributes,instanceCount}=o.geometry
   for(let i=0;i<instanceCount;i++){
    const p=new T.Vector3().fromBufferAttribute(attributes.anchor,i)
    if(p.y<valleyOverhang.y-1||Math.hypot(p.x-valleyOverhang.x,p.z-valleyOverhang.z)>3.5)continue
    roots.set(p.toArray().join(','),p)
   }
  })
  return roots
 }
 light.canvasHeight.value=810
 const anchored=rockAnchors(0),shelfRoots=anchored.size
 require(shelfRoots>30,'Empty cliff pine shelf '+shelfRoots)
 for(const p of anchored.values()){
  down.ray.origin.copy(p).y+=10
  const depth=down.intersectObject(slabs,false)[0]?.point.y-p.y
  require(depth>.005&&depth<.09,'Floating or buried cliff plant '+p.toArray()+' depth '+depth)
 }
 require(!rockAnchors(plan.endZ).size,'Cliff plants retained outside the view')
 const returned=rockAnchors(0)
 require(returned.size===shelfRoots&&[...anchored.keys()].every(k=>returned.has(k)),
  'Cliff plants changed on return')
 light.canvasHeight.value=height
 sample(0)
 const receivers=verifyLight()
 const meshes=[]
 for(const root of [scene,model.sky.scene])root.traverse(o=>{if(o.isMesh)meshes.push([o,o.geometry,o.material])})
 // A preceding camera or resolution probe may leave the wood halfway
 // through an LOD transition. Settle the levels before varying only light.
 await model.prepare(camera)
 const directions={dawn:null,left:[-1,.72,.05],right:[1,.72,.05],front:[0,.72,1],back:[0,.72,-1],top:[0,1,0],restore:null}
 // Draw the fitted timber alone against transparent black. A change in
 // the sunlit grass between the branches must not pass a wood test.
 const woodTarget=new T.WebGLRenderTarget(width,height)
 function readWood(){
  const data=new Uint8Array(width*height*4)
  const previous=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
  renderer.setRenderTarget(woodTarget)
  renderer.setClearAlpha(0)
  renderer.clear()
  renderer.render(timber,camera)
  renderer.readRenderTargetPixels(woodTarget,0,0,width,height,data)
  renderer.setRenderTarget(previous)
  renderer.setClearAlpha(alpha)
  return data
 }
 function woodDelta(a,b,box){
  const [l,t,r,bottom]=box
  let n=0,delta=0
  for(let y=t*height|0;y<bottom*height;y++)for(let x=l*width|0;x<r*width;x++){
   const i=4*((height-1-y)*width+x)
   if(a[i+3]<250||b[i+3]<250)continue
   for(let k=i;k<i+3;k++)delta+=Math.abs(a[k]-b[k])
   n++
  }
  require(n>60,'Too few wood samples '+n+' at '+box)
  return +(delta/(3*n)).toFixed(3)
 }
 const rightLog=[.755,.543,.999,.677]
 const passes=[],frames=[],woodFrames=[]
 // Look through the left saddle from the reference camera. The fog can
 // move, but the geometry behind it must step back at least twice.
 const survey=new T.Raycaster()
 const ridge=scene.getObjectByName('苍岭与高坡')
 function trace(obj,x,y){
  survey.setFromCamera({x:x/720-1,y:1-y/405},camera)
  const hit=survey.intersectObject(obj,false)[0]
  require(hit,'No terrain at '+x+','+y)
  return hit
 }
 // Leave the back range visible between the pine branches. A local
 // spike on the nearer wall used to fill this gap in the canopy.
 for(const x of [180,200,215]){
  const far=trace(ridge,x,130).distance,near=trace(ridge,x,160).distance
  require(far-near>85,'Western summit isolated above the ridge at '+x+' ('+near+', '+far+')')
 }
 const ranges=[247,203,170].map(y=>trace(ridge,449,y).distance)
 require(ranges[1]-ranges[0]>80&&ranges[2]-ranges[1]>140,'Western pass collapsed '+ranges)
 // A second silhouette used to bisect the western rock face.
 // Sample both sides of that edge and the ledge below the fog.
 const gaps=[135,175,215].map(x=>{
  const crest=trace(ridge,x,179).distance
  // A legacy foreground wall at 435 m hid the surveyed ridge. With
  // both missing the next visible crest is over 600 m away.
  require(crest>450&&crest<500,'Western divide missing or occluded at '+x+' ('+crest+' m)')
  return Math.abs(crest-trace(ridge,x,190).distance)
 })
 require(Math.max(...gaps)<30,'Double silhouette across the west face '+gaps)
 const normalY=[283,296,311].map(y=>trace(ridge,206,y).normal.y)
 require(normalY[0]>.75&&normalY[1]<.7&&normalY[2]>.8,'Lost shoulder, scarp or foot '+normalY)
 // A continuous normal across every joint turns the outcrops round
 // again. Test the two sides of exposed joints, excluding buried ends.
 const rockFaces=new Map(),terrain=ridge.geometry.attributes
 const geology=terrain.geology
 require(geology?.count===terrain.position.count,'Missing deposition field')
 let creases=0,benches=0,fans=0,highJoints=0,sharedSlopes=0
 const broadAxis=new T.Vector3(),oppositeAxis=new T.Vector3()
 // Count the headwall at the reference view. The index tail contains stale cells.
 const ridgeTriangles=ridge.geometry.index.count/3
 require(ridgeTriangles<=235000,'Horizon triangle budget '+ridgeTriangles)
 const cliffVertex=i=>terrain.ridge.getX(i)>2&&terrain.ridge.getZ(i)===0&&terrain.ridge.getW(i)===0
 let cliffTriangles=0,cliffVertices=0
 const indices=ridge.geometry.index,ridgeCount=Math.min(indices.count,ridge.geometry.drawRange.count)
 for(let i=0;i<ridgeCount;i+=3)if(cliffVertex(indices.getX(i)))cliffTriangles++
 const rockPoint=new T.Vector3(),rockAxis=new T.Vector3()
 for(let i=0;i<geology.count;i++){
  if(cliffVertex(i)){
   cliffVertices++
   require(Math.abs(rockAxis.fromBufferAttribute(terrain.normal,i).lengthSq()-1)<.001,'Invalid cliff normal')
  }
  rockPoint.fromBufferAttribute(terrain.position,i)
  if(rockPoint.y<6||rockPoint.x>0||rockPoint.z> -120||rockPoint.z< -470)continue
  rockAxis.fromBufferAttribute(terrain.normal,i)
  const key=rockPoint.toArray().join(',')
  const other=rockFaces.get(key)
  if(other&&rockAxis.dot(other.axis)<.82){
   creases++
   if(rockPoint.y>44&&rockPoint.z< -370&&rockPoint.x< -94){
    highJoints++
    // A split in the stone should not restart the broad daylight gradient.
    broadAxis.fromBufferAttribute(terrain.slopeAxis,i)
    if(broadAxis.dot(oppositeAxis.fromBufferAttribute(terrain.slopeAxis,other.index))>.98)sharedSlopes++
   }
  }
  else if(!other)rockFaces.set(key,{axis:rockAxis.clone(),index:i})
  // At equal gentle slopes, a turf bench and a debris fan carry
  // different cover. Relighting must leave both in place.
  if(rockAxis.y>.83&&rockAxis.y<.98){
   if(geology.getY(i)>.55)fans++
   if(geology.getZ(i)>.52&&geology.getY(i)<.2)benches++
  }
 }
 // Lower ledges alone used to satisfy this test after the white
 // study was flattened to a single height and normal per sample.
 require(cliffTriangles>0&&cliffTriangles<=5500,'Headwall triangle budget '+cliffTriangles)
 require(cliffVertices<cliffTriangles*1.25,'Excessive normal splits '+cliffVertices)
 require(highJoints>50,'Lost independent normals on the western headwall '+highJoints)
 require(sharedSlopes>.95*highJoints,'Disconnected distant slope lighting '+sharedSlopes+'/'+highJoints)
 require(creases>12&&benches>15&&fans>15,'Lost joints or sediment zones '+[creases,benches,fans])
 // A continuous steep shoulder selects bare rock across the right bend.
 // Keep some exposed cuts, with gentler ground between them.
 let verge=0
 for(let x=948;x<1090;x+=10){
  if(trace(soil,x,636+.147*(x-975)).normal.y>.81)verge++
 }
 require(verge>=6,'Unbroken rock along the meadow bank '+verge)
 let withoutFine
 const info=renderer.info.render
 for(const [name,dir] of Object.entries(directions)){
  const begin=performance.now()
  setSunDirection(dir?new T.Vector3(...dir):null)
  const a=sample(0)
  require(a===outward[0]&&meshes.every(([o,g,m])=>o.geometry===g&&o.material===m),'Relighting rebuilt the scene')
  renderer.info.reset()
  shadow.update()
  const calls=info.calls,faces=info.triangles
  shadow.update()
  require(calls>0&&calls===info.calls,'Solar depth was stale or redrawn while stationary')
  lens.render(scene,camera,0,model.sky)
  const pixels=new Uint8Array(width*height*4)
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
  require(!gl.getError()&&!gl.isContextLost(),'WebGL readback failed')
  frames.push(pixels)
  passes.push({name,calls:info.calls-calls,faces:info.triangles-faces,shadowCalls:calls,shadowFaces:faces,
   ms:Math.round(performance.now()-begin)})
  if(name==='back'){
   // Only omit the small caster. Test the difference against the same
   // backlit view on the far and near slopes independently.
   fine.userData.shadowSource=false
   shadow.update()
   lens.render(scene,camera,0,model.sky)
   withoutFine=new Uint8Array(pixels.length)
   gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,withoutFine)
   delete fine.userData.shadowSource
  }
  woodFrames.push(readWood())
 }
 function difference(a,b,x0,y0,x1,y1){
  let sum=0,n=0
  for(let y=Math.floor(y0*height);y<y1*height;y++)for(let x=Math.floor(x0*width);x<x1*width;x++){
   const k=((height-1-y)*width+x)*4
   for(let j=0;j<3;j++){sum+=Math.abs(a[k+j]-b[k+j]);n++}
  }
  return sum/n
 }
 const farShadow=difference(frames[4],withoutFine,.49,.548,.641,.57)
 const nearShadow=difference(frames[4],withoutFine,.706,.716,.893,.795)
 require(farShadow<2.5&&nearShadow>.01,'Lost shadow transition '+JSON.stringify({farShadow,nearShadow}))
 // The slab return and the field wedge have no vein coordinates.
 // Invalid anisotropic samples once turned these two faces almost black.
 function blackSpecks(data,x0,y0,x1,y1){
  let n=0
  for(let y=y0*height|0;y<y1*height;y++)for(let x=x0*width|0;x<x1*width;x++){
   const i=((height-1-y)*width+x)*4
   if(Math.max(data[i],data[i+1],data[i+2])<=4)n++
  }
  return n
 }
 const specks=blackSpecks(frames[0],.022,.824,.32,.997)+blackSpecks(frames[0],.89,.659,.986,.74)
 require(specks<4,'Non-finite slate pigment '+specks)
 const change={}
 for(const [key,box] of Object.entries({
  highRock:[.113,.217,.166,.265],foothill:[.124,.36,.216,.402],
  clearing:[.464,.521,.756,.569],cliff:[.02,.51,.16,.76],wood:[.61,.25,.73,.47],meadow:[.71,.69,.86,.78],
  slab:[.105,.807,.252,.867],pine:[.085,.035,.224,.089],hedge:[.552,.59,.611,.615],
  leftLog:[.27,.51,.343,.543],rightLog:[.863,.584,.96,.629],
  brook:[.474,.8,.552,.832],sky:[.36,.043,.51,.15],traveller:[.348,.644,.36,.688]
 })){
  const v=difference(frames[1],frames[2],...box)
  require(v>.35,key+' did not react to the sun')
  change[key]=+v.toFixed(2)
 }
 for(let i=1;i<=5;i++)for(let j=0;j<i;j++)require(difference(frames[i],frames[j],0,0,1,1)>.3,'Repeated lighting')
 require(difference(frames[0],frames.at(-1),0,0,1,1)<.025,'Default light did not return')
 const [woodDawn,...turns]=woodFrames
 const woodSunResponse={}
 for(const [name,box] of Object.entries({hero:[.584,.194,.735,.481],left:[.236,.475,.37,.545],right:rightLog})){
  const changes=turns.slice(0,-1).map(frame=>woodDelta(woodDawn,frame,box))
  require(Math.min(...changes)>.35,'Unlit timber at '+name+' '+changes)
  woodSunResponse[name]=changes
 }
 require(turns.at(-1).every((v,i)=>v===woodDawn[i]),'Fitted wood did not return after turning the sun')
 // Compare the light map with the cloud itself. In still air at full
 // cover the coordinates are undeformed, so an independent fine CPU
 // integration can check the oblique GPU trace at actual texel centres.
 const {target,sunU,sunV}=sun,side=target.width
 const low=sky.banks.find(({cloud})=>cloud.root.name==='溪谷低云')
 require(low&&target.texture.format===T.RedFormat&&!target.depthBuffer,'Missing R8 sunlight pass')
 const [bank,shoulder,clearing]=valleyProbes
 const probes=[bank,[-6,5.6,-11.2],clearing,shoulder,[-12,2.2,-43.6],
  [12.4,2.1,-26.7],[8.1,1.5,-25],[6.3,2.1,-29.8],
  // The blade tips in front of the travellers' ledge, in the gap
  // between the two lower lobes. Ignore the separate cliff shadow.
  [-.5,plan.floorY(-.5,-20.2)+.16,-20.2]]
 function pixel(p){
  const v=new T.Vector4(...p,1)
  return [sunU,sunV].map(u=>Math.floor(side*v.dot(u.value)))
 }
 function map(){
  sun.update(renderer)
  const frame=new Uint8Array(side*side*4)
  renderer.setRenderTarget(target)
  gl.readPixels(0,0,side,side,gl.RGBA,gl.UNSIGNED_BYTE,frame)
  renderer.setRenderTarget(null)
  require(!gl.getError(),'Sunlight readback failed')
  return probes.map(p=>{
   const [x,y]=pixel(p)
   return frame[4*(x+y*side)]
  })
 }
 function integral(p){
  const start=new T.Vector3(...p),dir=light.beam.value.clone()
  for(const [i,u] of [sunU,sunV].entries()){
   const axis=new T.Vector3().copy(u.value)
   const target=(pixel(p)[i]+.5)/side
   start.addScaledVector(axis,(target-u.value.w-axis.dot(start))/axis.lengthSq())
  }
  const inverse=low.brush.matrixWorld.clone().invert()
  const ray=new T.Ray(start.applyMatrix4(inverse),dir.transformDirection(inverse))
  const {origin,invSize,volume,thickness}=low.brush.material.uniforms
  const {data,width:w,height:h,depth:d}=volume.value.image
  const cell=new T.Vector3(w,h,d).multiply(invSize.value)
  const at=ray.intersectBox(low.bounds,new T.Vector3()),stride=.015
  if(!at)return 255
  // Start half a step inside. Rounding an intersection to the outside
  // of an AABB face would otherwise skip the entire column.
  at.addScaledVector(ray.direction,.5*stride)
  const q=new T.Vector3()
  let depth=0
  // Independent trilinear read from the RG8 texture uploaded by the brush.
  for(let i=0;i<4000&&low.bounds.containsPoint(at);i++){
   q.copy(at).sub(origin.value).multiply(cell).addScalar(-.5)
   const x=Math.floor(q.x),y=Math.floor(q.y),z=Math.floor(q.z)
   if(x>=0&&x<w-1&&y>=0&&y<h-1&&z>=0&&z<d-1){
    const u=q.x-x,v=q.y-y,r=q.z-z
    for(let a=0;a<2;a++)for(let b=0;b<2;b++)for(let c=0;c<2;c++){
     depth+=data[2*(x+a+w*(y+b+h*(z+c)))]*(a?u:1-u)*(b?v:1-v)*(c?r:1-r)
    }
   }
   at.addScaledVector(ray.direction,stride)
  }
  return Math.round(255*Math.exp(-1.43*thickness.value*depth*stride/255))
 }
 const first=map(),cpu=probes.map(integral),count=sun.updates
 require(first[0]<125&&first[1]<80&&first[2]>230&&first[3]>220,'No cloud shadow at dawn '+first)
 require(first.every((v,i)=>Math.abs(v-cpu[i])<13),'Sunlight not following cloud density '+first+' CPU '+cpu)
 for(const obj of [tufts,soil,scene.getObjectByName('银溪 · 碎光与回水'),scene.getObjectByName('断裂巨木')]){
  require(obj.material.uniforms.sunFilterMap===sun.sunFilterMap,'Split light map for '+obj.name)
 }
 function capture(){
  lens.render(scene,camera,0,sky)
  const data=new Uint8Array(width*height*4)
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
  require(!gl.getError()&&!gl.isContextLost(),'Failed to read the valley')
  return data
 }
 // A camera turn cannot remove the shadow of an off-camera bank.
 camera.position.set(2,5,-41)
 camera.lookAt(50,5,-41)
 camera.updateMatrixWorld()
 model.animate(7,camera)
 const turned=map()
 require(!low.cloud.content.visible&&sun.updates===count&&String(first)===String(turned),'View-dependent sunlight')
 plan.startCamera(camera)
 model.animate(0,camera)
 renderer.info.reset()
 const timings=[]
 wind.value=.3
 for(let i=1;i<=10;i++){
  low.update(i*3)
  const t=performance.now()
  sun.update(renderer)
  renderer.setRenderTarget(target)
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
  renderer.setRenderTarget(null)
  timings.push(performance.now()-t)
 }
 const drift=map(),cloudCalls=info.calls
 shadow.update()
 require(cloudCalls===info.calls&&sun.updates===count+10,'Cloud motion redrew the geometry shadows')
 require(drift[0]>first[0]+120&&drift[3]<first[3]-140,'Cloud drift did not cross the bank '+drift)
 require(first.at(-1)>first[1]+40&&drift.at(-1)<first.at(-1)-40,
  'The little break over the foreground grass must move with the bank '+first+' to '+drift)
 // Only the cloud has moved. Hold every plant and the stream clock still.
 wind.value=0
 const swept=capture()
 const logCloudResponse=woodDelta(woodDawn,readWood(),rightLog)
 require(logCloudResponse>1,'Moving clouds only changed grass beside the log '+logCloudResponse)
 const logDrift=difference(frames[0],swept,.863,.584,.96,.629)
 require(logDrift>1,'The right-hand log ignored the low bank '+logDrift)
 wind.value=.3
 low.update(0)
 wind.value=0
 const cleared=capture()
 require(difference(frames[0],cleared,0,0,1,1)<.025,'Cloud return changed the landscape')
 require(stands?.material.uniforms.sunFilterMap===sun.sunFilterMap&&stands.geometry.drawRange.count>0,'Missing sunlit meadow stands')
 for(const key of ['ink','meadowRange','angleScale'])require(
  stands.material.uniforms[key]===tufts.material.uniforms[key],'Detached far meadow '+key)
 stands.visible=false
 const bareSlopes=capture()
 const meadowDelta=difference(cleared,bareSlopes,.434,.515,.781,.58)
 const hillsideDelta=difference(cleared,bareSlopes,.092,.338,.252,.391)
 require(hillsideDelta>.02,'Grass missing on visible western shelves '+hillsideDelta)
 stands.visible=true
 const upland=stands.geometry.attributes.upland
 const roots=stands.geometry.attributes.position
 // Measure the unbent brush from its root to its tip at the reference
 // resolution. The clump may cover more ground, but must not grow taller.
 const loads=stands.geometry.attributes.load
 const tip=new T.Vector3(),foot=new T.Vector3()
 let highTufts=0,peakGrassPx=0
 for(let i=0;i<upland.count;i+=6)if(upland.getX(i)&&roots.getZ(i)< -164&&roots.getX(i)<0){
  highTufts++
  const height=loads.getZ(i+3)-loads.getZ(i+2)
  require(height>.4&&height<.9,'Outsize mountain grass '+height)
  foot.fromBufferAttribute(roots,i+2)
  tip.copy(foot).y+=loads.getZ(i+3)
  foot.project(camera)
  if(Math.abs(foot.x)<1&&Math.abs(foot.y)<1)
   peakGrassPx=Math.max(peakGrassPx,405*(tip.project(camera).y-foot.y))
 }
 require(peakGrassPx>2&&peakGrassPx<4.5,'Mountain grass projection at 810p '+peakGrassPx)
 require(highTufts>250,'Missing western mountain grass '+highTufts)
 require(meadowDelta>.2,'Grass stands invisible below the roots '+meadowDelta)
 wind.value=.3
 low.cloud.root.visible=false
 const full=map()
 require(full.every(v=>v===255),'Hidden cloud cast a shadow '+full)
 // At grazing incidence the visible mountain bank intercepts the sun.
 setSunDirection(new T.Vector3(0,.19,-1))
 const distant=map()
 require(distant[2]<230,'Missing distant bank')
 // Adding fine casters can only reduce the direct light at a point.
 // In particular, fading a clump cannot reveal sunlight under a trunk.
 function grazing(hideTufts){
  if(hideTufts)fine.userData.shadowSource=false
  else delete fine.userData.shadowSource
  shadow.update()
  lens.render(scene,camera,0,model.sky)
  const data=new Uint8Array(width*height*4)
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data
 }
 const layered=grazing(false),solidOnly=grazing(true)
 delete fine.userData.shadowSource
 let leaks=0,dimmed=0
 for(let y=height*.52|0;y<height*.80;y++)for(let x=width*.38|0;x<width*.80;x++){
  const i=((height-1-y)*width+x)*4+1
  const delta=layered[i]-solidOnly[i]
  if(delta>2)leaks++
  if(delta< -2)dimmed++
 }
 require(!leaks&&dimmed>10,'Grazing shadow error '+JSON.stringify({leaks,dimmed}))
 // At low sun, animate the *visible* far front alone. Verify the
 // projected and painted banks move together, including the wind brake.
 const high=sky.banks.filter(b=>b!==low)
 require(high.length>=4&&high.every(b=>b.update),'Missing distant weather')
 const mass=high[0].cloud.root,origin=mass.position.clone()
 function skyOnly(t){
  sky.update(t,camera,0)
  renderer.render(sky.scene,sky.camera)
  const data=new Uint8Array(width*height*4)
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data
 }
 // Isolate the mist from the high sky. A moving cloud above a
 // stationary valley must not be able to satisfy both checks.
 const fog=scene.getObjectByName('谷腰薄雾')
 const fogEye=camera.clone(),originalMask=fog.layers.mask
 fog.layers.set(29)
 fogEye.layers.set(29)
 function mistOnly(t){
  sky.update(t,camera,0)
  renderer.clear()
  renderer.render(scene,fogEye)
  const data=new Uint8Array(width*height*4)
  gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data)
  return data
 }
 // At 448 px, track the left bank across a short interval before
 // individual wisps dissipate. A stationary pulsating mask fails here.
 const startFog=mistOnly(0),advected=mistOnly(6),movedFog=mistOnly(18)
 let fogShift=0,bestError=Infinity
 for(let dx=-9;dx<=9;dx++){
  let error=0
  for(let row=52;row<94;row++)for(let col=76;col<206;col++){
   const i=4*((height-1-row)*width+col)+1
   error+=Math.abs(startFog[i]-advected[i+4*dx])
  }
  if(error<bestError){bestError=error;fogShift=dx}
 }
 require(fogShift>=1&&fogShift<9,'No downwind mist motion '+fogShift)
 const mistDelta=difference(startFog,movedFog,.19,.24,.44,.36)
 require(mistDelta>2,'Static mountain mist '+mistDelta)
 wind.value=0
 require(difference(movedFog,mistOnly(42),0,0,1,1)<.01,'Mist drifted in still air')
 sky.update(18,camera,0)
 wind.value=.3
 require(difference(startFog,mistOnly(0),0,0,1,1)<.01,'Mist failed to return')
 fog.layers.mask=originalMask
 const stillSky=skyOnly(0),laterSky=skyOnly(30),farDrift=map()
 const shift=mass.position.distanceTo(origin)
 const skyDelta=difference(stillSky,laterSky,.31,.02,.90,.26)
 require(shift>200&&skyDelta>2&&Math.abs(farDrift[3]-distant[3])>20,
  'Static distant sky '+JSON.stringify({shift,skyDelta,distant,farDrift}))
 const held=sun.updates,heldAt=mass.position.clone()
 wind.value=0
 const paused=skyOnly(46)
 require(difference(paused,laterSky,0,0,1,1)<.01&&mass.position.equals(heldAt)
  &&String(map())===String(farDrift)&&held===sun.updates,'Distant weather changed in still air')
 sky.update(30,camera,0)
 wind.value=.3
 // Seek across multiple handoffs. Neither the brush nor the projected
 // field may teleport while it still has any water. Reuse GPU assets.
 let handoffs=0
 for(let i=0;i<high.length;i+=2){
  const fronts=high.slice(i,i+2)
  const previous=fronts.map(()=>new T.Vector3()),cover=[0,0]
  for(let t=0;t<=1100;t++){
   for(const [j,b] of fronts.entries()){
    b.update(t)
    const now=b.brush.material.uniforms.cover.value,pos=b.cloud.root.position
    if(t){
     require(Math.abs(now-cover[j])<.03,'Jump in weather coverage')
     if(now>0&&cover[j]>0)require(pos.distanceTo(previous[j])<25,'Visible cloud teleported')
     if(now>0&&cover[j]===0)handoffs++
    }
    cover[j]=now
    previous[j].copy(pos)
   }
   require(Math.max(...cover)>.55,'Gap during weather change')
  }
 }
 require(handoffs>=12,'Not enough weather transitions')
 const overlapSky=skyOnly(120),overlapLight=map()
 require(high.slice(0,2).every(b=>b.brush.visible&&b.cloud.content.visible)
  &&difference(overlapSky,laterSky,.31,.02,.90,.26)>2
  &&Math.abs(overlapLight[3]-farDrift[3])>20,'Invisible successor during handoff')
 const resetSky=skyOnly(0)
 require(difference(resetSky,stillSky,0,0,1,1)<.025&&String(map())===String(distant),'Distant bank reset failed')
 low.cloud.root.visible=true
 low.update(0)
 wind.value=0
 setSunDirection(null)
 const again=map()
 require(again.every((v,i)=>v===first[i]),'Cloud return changed transmission')
 low.brush.material.uniforms.cover.value=0
 require(map().every(v=>v===255),'Evaporated cloud cast a shadow')
 low.update(0)
 require(map().every((v,i)=>v===first[i]),'Weather reset failed')
 const still=sun.updates
 for(let i=0;i<20;i++)sun.update(renderer)
 require(still===sun.updates,'Static sunlight was recomputed')
 require(meshes.every(([o,g,m])=>o.geometry===g&&o.material===m),'Weather rebuilt geometry')
 // Verify both the transition colours and the settled day/night levels.
 const cycle=[]
 for(const hour of [6.5,12,17.5,23,9]){
  setHour(hour)
  shadow.update()
  const data=capture()
  const luma=(x0,y0,x1,y1)=>+difference(data,new Uint8Array(data.length),x0,y0,x1,y1).toFixed(2)
  cycle.push([hour,luma(.31,.02,.9,.26),luma(.61,.26,.73,.47),luma(.71,.69,.86,.78)])
  if(hour===9)require(difference(data,frames[0],0,0,1,1)<.025,'Daylight reset failed')
 }
 for(const k of [1,2,3])require(cycle[1][k]>cycle[3][k]+15,'Unresponsive time of day '+cycle)
 // Check the visible timber and its brush tips before lighting. All
 // three geometry tiers share the fitted material within each group.
 const paints=new Set()
 timber.traverse(o=>{if(o.isMesh)paints.add(o.material)})
 for(const m of paints){
  m.defines.INSPECT_ALBEDO=1
  m.needsUpdate=true
 }
 const raw=readWood()
 require(woodDelta(woodDawn,raw,rightLog)>2,'Wood albedo inspection inactive')
 function samePigment(){
  const now=readWood()
  require(now.every((v,i)=>v===raw[i]),'Light or weather changed a wood pigment')
 }
 for(const dir of Object.values(directions).filter(Boolean)){
  setSunDirection(new T.Vector3(...dir))
  shadow.update()
  sun.update(renderer)
  samePigment()
 }
 setSunDirection(null)
 shadow.update()
 const pos=low.cloud.root.position.clone()
 low.cloud.root.position.x+=8
 sun.update(renderer)
 samePigment()
 low.cloud.root.position.copy(pos)
 sun.update(renderer)
 for(const m of paints){
  delete m.defines.INSPECT_ALBEDO
  m.needsUpdate=true
 }
 const woodReturn=readWood()
 require(woodReturn.every((v,i)=>v===woodDawn[i]),'Wood did not reset under the original light')
 // Stand beside the fork, walk back to the lookout, then revisit the
 // same cut. The flight camera uses a different floor from the gallery.
 const hero=timber.children.find(group=>group.userData.recipe.id==='nature.riven-stump')
 const solid=hero.children.find(o=>o.userData.solidOccluder)
 const sight=new T.Raycaster()
 async function atFork(){
  const eye=camera.position.copy(hero.position).add(new T.Vector3(-8.53,0,23.29))
  eye.y=plan.floorY(eye.x,eye.z)+1.62
  require(!plan.view.flight.blocked(eye.x,eye.z,eye.y),'Root blocked the approach')
  plan.view.flight.frame(camera,camera.aspect,eye)
  camera.lookAt(hero.position.clone().add(new T.Vector3(-5.13,1.66,17.81)))
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  model.animate(0,camera)
  await model.prepare(camera)
  sight.setFromCamera(new T.Vector2(),camera)
  const hit=sight.intersectObject(solid,false)[0]
  require(solid.visible&&hit&&hit.distance>1&&hit.distance<9,'Missing close root or obstructed eye')
  return readWood()
 }
 const forkView=await atFork()
 // Test the actual earth bank. The foot is seated in deformed terrain,
 // not merely surrounded by a ring of differently coloured grass.
 const {position:rootBank,pigments}=soil.geometry.attributes
 let heave=0
 for(let i=0;i<rootBank.count;i++){
  if(pigments.getZ(i)>=0)continue
  heave=Math.max(heave,rootBank.getY(i)-land(rootBank.getX(i),rootBank.getZ(i)))
 }
 require(heave>.08&&heave<.6,'Missing or excessive root heave '+heave)
 // Change just the ground sampled by the wood. Direct light, root
 // pigment, camera and shadows stay fixed throughout both readbacks.
 const groundSamples=[]
 hero.traverse(o=>{
  if(!o.isMesh)return
  for(const key of ['soilA','soilB']){
   const a=o.geometry.attributes[key]
   require(a?.array.every(Number.isFinite),'Invalid ground sample '+key)
   groundSamples.push([a,a.array.slice()])
   for(let i=0;i<a.count;i++)a.setW(i,-.46)
   a.needsUpdate=true
  }
 })
 const rootBounce=woodDelta(forkView,readWood(),[.11,.49,.52,.79])
 require(rootBounce>.5,'Ground pigments do not reach the root '+rootBounce)
 for(const [a,values] of groundSamples){
  a.array.set(values)
  a.needsUpdate=true
 }
 for(const z of [-53,-32,-15,0]){
  sample(z)
  await model.prepare(camera)
  verifyLight()
 }
 require(blends>0,'No intermediate timber level sampled')
 const forkReturn=await atFork()
 require(forkReturn.every((v,i)=>v===forkView[i]),'Wood or brush tips shifted at the fork on return')
 woodTarget.dispose()
 // Optional timing of the actual floor, bank, timber tiers and sky. Keep
 // the grass and cloud clock still so only the indicated input changes.
 const runs=[]
 if(bench){
  const next=()=>new Promise(requestAnimationFrame)
  const pixel=new Uint8Array(4),beam=new T.Vector3()
  const ext=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  function paint(mode,t){
   if(mode==='sun'){
    const a=t*2*Math.PI
    setSunDirection(beam.set(Math.cos(a),.72,Math.sin(a)))
   }else{
    const z=plan.endZ*t
    camera.position.set(plan.trail(z),plan.eyeY(z),z)
    plan.compose(camera)
   }
   model.animate(0,camera)
   renderer.info.reset()
   shadow.update()
   lens.render(scene,camera,0,model.sky)
   gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  }
  for(const mode of ['walk','sun']){
   plan.startCamera(camera)
   await model.prepare(camera)
   let last=await next(),start=last
   while(last-start<5000){
    paint(mode,(last-start)/5000)
    last=await next()
   }
   for(let round=1;round<=3;round++){
    const times=[]
    let calls=0,triangles=0
    start=last=await next()
    while(last-start<30000){
     paint(mode,(last-start)/30000)
     calls=Math.max(calls,info.calls)
     triangles=Math.max(triangles,info.triangles)
     const now=await next()
     times.push(now-last)
     last=now
    }
    require(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,'Failed valley motion readback')
    const first=times[0]
    times.sort((a,b)=>a-b)
    const n=times.length
    runs.push({gpu,mode,round,n,fps:1000*n/(last-start),first,p50:times[Math.ceil(n*.5)-1],
     p95:times[Math.ceil(n*.95)-1],max:times.at(-1),calls,triangles})
   }
  }
  setSunDirection(null)
 }
 const clouds={side,leaks,dimmed,shift,handoffs,skyDelta,fogShift,mistDelta,meadowDelta,hillsideDelta,highTufts,peakGrassPx,farDrift,overlapLight,first,cpu,drift,distant,cloudCalls,medianMs:+timings.sort((a,b)=>a-b)[5].toFixed(2)}
 shadow.dispose()
 clearScene(scene)
 clearScene(model.sky.scene)
 const memory={...renderer.info.memory}
 renderer.dispose()
 require(memory.geometries===0&&memory.textures<=1,'Resources left after unloading '+JSON.stringify(memory))
 return {runs,heave,rootBounce,buildMs,terrain:{headwaters,ranges,gaps,normalY,verge,creases,highJoints,sharedSlopes,ridgeTriangles,cliffTriangles,cliffVertices,benches,fans},steps,minEye,maxRise,silhouettes,habitats,rootDepths,shelfRoots,blends,farShadow,nearShadow,change,passes,memory,clouds,receivers,specks,logDrift,woodSunResponse,logCloudResponse,cycle}
}

const bundle=await build({...options,plugins:await valleyPlugins(),stdin:{resolveDir:process.cwd(),contents:`
 import * as T from 'three'
 import {checkHeadwaters} from './scripts/check-headwaters.js'
 import * as plan from './src/scenes/stump-valley/index.js'
 import {land} from './src/scenes/stump-valley/land.js'
 import {valleyProbes} from './scripts/valley-probes.js'
 import {valleyOverhang} from './library/scenes.js'
 import {scene,resetSeed} from './src/materials/batches.js'
 import {light,setNorth,setHour,setSunDirection} from './src/lighting/light.js'
 import {treeShadows} from './src/lighting/shadows.js'
 import {miniature} from './src/core/lens.js'
 import {clearScene} from './src/core/resources.js'
 import {wind,clock} from './src/environment/wind.js'
 import {facetedRock,riverPebble,writeRock} from './src/environment/valley-facets.js'
 window.runValley=bench=> (${inspect})({T,scene,plan,valleyProbes,resetSeed,light,setNorth,setHour,setSunDirection,
  clock,wind,miniature,treeShadows,clearScene,facetedRock,riverPebble,writeRock,valleyOverhang,land,checkHeadwaters},bench)
`}})
const browser=await chromium.launch({
 executablePath:process.env.CHROME_BIN||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
 args:process.argv.includes('--system-gl')?[]:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']
})
try{
 const page=await browser.newPage({offline:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,512))})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const {passes,runs,...results}=await page.evaluate(bench=>window.runValley(bench),process.argv.includes('--bench'))
 console.table(passes)
 if(runs.length)console.log('Valley motion',JSON.stringify(runs))
 console.log('Valley topology, banks, route, lighting and release',results)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
