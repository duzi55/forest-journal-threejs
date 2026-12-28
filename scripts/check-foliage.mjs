// Run with node scripts/check-foliage.mjs. Inspect the actual canopy
// buffers, so changing a label, seed or palette alone cannot pass as a new
// leaf. check-levels.mjs separately tests light, silhouettes and shadows.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {options} from './options.mjs'

const source=`
 import {Box3,Group} from 'three'
 import {assets,byId} from './library/catalog.js'
 import {createAsset,disposeObject} from './library/create.js'
 import {leafBrush} from './library/models/leaf-brushes.js'
 import {dressLeaves} from './library/models/tree-foliage.js'
 import {grove,planting,sceneById,treeRow} from './library/scenes.js'
 import {build,roam,identify,floorY} from './src/scenes/forest/index.js'
 import {deposits} from './src/scenes/forest/forest-floor.js'
 import {fallPaint,kinds,larchNeedle,strawStart} from './src/scenes/forest/species.js'
 import {capture,scene,V} from './src/materials/batches.js'
 import {light,paletteRow} from './src/lighting/light.js'
 import {forestTrees} from './presets/风格化的树/forest.js'
 import {barks} from './presets/风格化的树/trees.js'
 function check(value,message){
  if(!value)throw Error(message)
 }
 function read(asset){
  const crown=asset.content.children.find(o=>o.userData.treePart==='crown')
  const {anchor,shape,leafNormal}=crown.geometry.attributes
  const atlas=crown.material.uniforms.brush.value
  return {crown,atlas,anchor,shape,leafNormal}
 }
 // The trunk and its smallest twigs share a batch. Verify the pigment
 // on the actual triangles, including deferred forks in the mixed grove.
 function checkBark(root,keys){
  const wood=root.children.find(o=>o.userData.treePart==='wood')
  const {color,flex,position}=wood.geometry.attributes
  check(position.array.every(Number.isFinite),'invalid branch positions')
  const expected=keys.map(key=>{
   check(barks[key],'no bark for '+key)
   return paletteRow(barks[key])
  })
  const seen=new Set()
  for(let i=0;i<color.count;i+=3){
   const owner=flex.getX(i)
   if(color.getX(i)===expected[owner])seen.add(owner)
   else check(keys[owner]==='birch','wrong bark on tree '+owner+' / '+keys[owner])
  }
  check(seen.size===keys.length,'missing trunk or branches')
  return position.array
 }
 // Sample horizontal sections of the actual wood, independently of the
 // number and spacing of the bark rings. Above the first fork the same
 // measurement includes the spreading limbs.
 function checkStem(asset,wood,key){
  const {id,params:{height}}=asset.recipe
  function slice(t){
   const y=t*height,box=new Box3(),a=V(),b=V()
   for(let i=0;i<wood.length;i+=9)for(let e=0;e<3;e++){
    a.fromArray(wood,i+3*e)
    b.fromArray(wood,i+3*((e+1)%3))
    if((a.y>y)!==(b.y>y))box.expandByPoint(a.lerp(b,(y-a.y)/(b.y-a.y)))
   }
   check(!box.isEmpty(),id+' missing lower stem')
   return {center:box.getCenter(V()),width:box.getSize(V()).length()}
  }
  const base=slice(.004),lower=slice(.075),mid=slice(.12),upper=slice(.19)
  check(base.width>1.6*lower.width,id+' lost its root flare')
  check(upper.width<(key==='ginkgo'?.96:.92)*lower.width,id+' lost its taper')
  // Stop below the first fork. Compare successive slope vectors so a
  // sharp bend back towards the foot cannot cancel out an earlier lean.
  // The oak's buttress roots still cross the 7.5% slice. Use that
  // slice to check the taper, then measure lean above the buttresses.
  const sections=key==='oak'?[mid,upper]:[lower,mid,upper],fork=slice(.32)
  if(key!=='cherry')sections.push(key==='ginkgo'?fork:slice(.24))
  const limit={ginkgo:.09,birch:.12,maple:.15,cherry:.2,oak:.14,'black-pine':.21}[key]
  let previous
  for(let i=1;i<sections.length;i++){
   const step=sections[i].center.clone().sub(sections[i-1].center)
   const slope=V(step.x/step.y,0,step.z/step.y)
   check(slope.length()<limit,id+' excessive lower stem lean')
   if(previous)check(slope.distanceTo(previous)<.1,id+' abrupt change of stem direction')
   previous=slope
  }
  if(key==='maple')check(lower.width>.08*height&&fork.width<1.2*lower.width,id+' lost stout trunk')
  if(key==='cherry')check(fork.width>1.2*lower.width,id+' lost low fork')
  if(key==='birch')check(lower.width<.067*height,id+' lost slender leader')
  if(key==='ginkgo')check(fork.width<lower.width,id+' lost high fork')
  return sections.map(section=>section.center)
 }
 // A wider solitary crown extends its boughs without pulling the lower
 // trunk sideways. Stand competition is tested separately below.
 async function checkCrownWidth(asset,wood,key){
  const {id,params}=asset.recipe
  const centers=checkStem(asset,wood,key)
  const wide=await createAsset(id,{...params,radius:params.radius*1.35})
  try{
   check(wide.recipe.params.radius>params.radius,id+' did not widen')
   const next=checkStem(wide,checkBark(wide.content,[key]),key)
   check(centers.every((p,i)=>p.distanceTo(next[i])<1e-5),id+' crown width bent its stem')
  }finally{wide.dispose()}
 }
 // Put the seeded specimen second. The maple has no deferred geometry,
 // so late passes such as juniper shoots use the same seed as in isolation.
 function checkMixedTree(asset){
  const {id,params}=asset.recipe
  const rows=[treeRow({id:'tree.maple-ink',seed:89,x:-6}),treeRow({id,...params})]
  const content=new Group()
  const crown=capture(content,()=>forestTrees(()=>0,rows))
  dressLeaves(crown,rows.map(row=>row[5].foliage))
  check(!crown.material.defines.ROOTED_SPRAYS,id+' uses fixed sprays in grove')
  const wood=root=>root.children.find(o=>o.userData.treePart==='wood').geometry.attributes
  const {flex,position}=wood(content)
  const single=wood(asset.content).position
  let n=0
  for(let i=0;i<flex.count;i++)if(flex.getX(i)===1){
   for(let j=0;j<3;j++)check(position.array[3*i+j]===single.array[n++],id+' shifted branch in grove')
  }
  check(n===single.array.length,id+' missing wood in grove')
  // Brush roll and tile vary with batch order. Compare the actual leaf
  // centres, allowing a small fraction of a dab for the tip offset.
  const {anchor,leafNormal}=read({content})
  const one=read(asset),p=V(),q=V()
  n=0
  for(let i=0;i<anchor.count;i++)if(leafNormal.getW(i)===1){
   const distance=p.fromBufferAttribute(anchor,i).distanceTo(q.fromBufferAttribute(one.anchor,n))
   check(distance<.05*one.shape.getX(n),id+' shifted leaf cluster in grove')
   n++
  }
  check(n===one.anchor.count,id+' missing leaf clusters in grove')
  disposeObject(content)
 }
 // A tight pair of birches leans apart. Moving a distant neighbour
 // has no effect on the seeded specimen or its brush scale.
 function checkBirchStand(){
  function sample(x){
   const content=new Group()
   const birch={id:'tree.birch-ink',height:3.6,radius:.74,seed:60}
   const rows=[treeRow(birch),treeRow({...birch,x,seed:85})]
   const crown=capture(content,()=>forestTrees(()=>0,rows))
   dressLeaves(crown,['birch','birch'])
   const {anchor,shape,leafNormal}=crown.geometry.attributes
   let total=0,n=0
   for(let i=0;i<anchor.count;i++)if(leafNormal.getW(i)===0){
    check(shape.getX(i)<birch.radius*.45,'oversized small birch brush')
    if(anchor.getY(i)>birch.height*.7){total+=anchor.getX(i);n++}
   }
   disposeObject(content)
   return total/n
  }
  const open=sample(4)
  check(open===sample(-4),'distant trees changed the birch')
  check(sample(1)<open-.1&&sample(-1)>open+.1,'adjacent birches should grow apart')
 }
 function mask(brush,tile=48){
  const side=4*tile
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=side
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingQuality='high'
  ctx.drawImage(brush.image,0,0,side,side)
  const {data}=ctx.getImageData(0,0,side,side)
  return Uint8Array.from({length:side*side},(_,i)=>Number(data[i*4+3]>=107))
 }
 function similarity(a,b){
  let both=0,either=0
  for(let i=0;i<a.length;i++){both+=a[i]&b[i];either+=a[i]|b[i]}
  return both/either
 }
 window.inspectWoodland=()=>{
  document.body.innerHTML='<div id="joystick"><span></span></div>'
  const wolf=roam(document.createElement('canvas'),()=>{})
  const built=build()
  const wood=checkBark(scene,grove.map(row=>row[5].foliage))
  const parts=scene.children.filter(o=>['wood','crown'].includes(o.userData.treePart))
  check(parts.length===2,'lost shared trunk or crown batch')
  const {crown,atlas,anchor,shape,leafNormal}=read({content:scene})
  const species=crown.userData.species
  const [cols,rows]=atlas.userData.grid
  const depth=crown.customDepthMaterial
  check(depth?.uniforms.brush?.value===atlas,'canopy shadow lost the woodland atlas')
  const grid=depth.uniforms.grid?.value
  check(grid?.x===cols&&grid.y===rows,'canopy shadow uses a different tile grid')
  check(parts.some(o=>o.userData.treePart==='wood'&&o.material.defines.WOODLAND_BARK),'missing bark receiver')
  check(scene.children.some(o=>o.material?.defines?.WOODLAND_GROUND),'missing ground receiver')
  const tiles=grove.map(()=>new Set())
  check(grove.length===light.transmission.value.length,'wolf and grove indices differ')
  check(species.length===new Set(planting.map(p=>p.id)).size,'shared leaf family')
  check(crown.material.defines.WOODLAND_AIR,'canopy must share haze with trunks')
  for(let i=0;i<shape.count;i++){
   const slot=shape.getW(i),owner=leafNormal.getW(i)
   const block=(rows/4-1-Math.floor(slot/(cols*4)))*cols/4+Math.floor((slot%cols)/4)
   check(species[block]===grove[owner][5].foliage,'leaf on wrong tree')
   tiles[owner].add(slot)
  }
  for(const [i,{id}] of planting.entries()){
   check(sceneById.forest.refs.includes(id)&&byId[id].foliage===grove[i][5].foliage,'lost recipe '+id)
   check(tiles[i].size===16,'unused grove tiles '+i)
  }
  const litter=scene.children.find(obj=>obj.isInstancedMesh&&obj.material.uniforms.brush?.value===atlas)
  check(litter?.count>42,'missing fallen leaves')
  built.animate(.13)
  const before=litter.instanceMatrix.array.slice()
  built.animate(.35)
  check(before.every((v,i)=>i<42*16||v===litter.instanceMatrix.array[i]),'litter moved')
  check(before.some((v,i)=>v!==litter.instanceMatrix.array[i]),'no leaves flutter')
  const year=built.seasonPaint,{flush}=crown.geometry.attributes
  check(crown.material.uniforms.woodlandYear===depth.uniforms.woodlandYear,'season differs in shadow')
  const roots=scene.getObjectByName('林下表根与根颈土')
  check(roots?.userData.solidOccluder&&roots.geometry.attributes.position.array.every(Number.isFinite),'root contact')
  check(new Set(roots.geometry.attributes.flex.array).size===grove.length,'missing rooted owner')
  const keeps=new Set(['spruce','blue-spruce','black-pine','juniper','fir'])
  let held=0
  for(let i=0;i<flush.count;i++){
   const key=grove[leafNormal.getW(i)][5].foliage,release=flush.getW(i)
   check(keeps.has(key)===(release<0),'wrong winter foliage '+key)
   if(release>=0)check(crown.geometry.attributes.ink.getX(i)===paletteRow(fallPaint[key]),'autumn crown '+key)
   if(release>1){held++;check(key==='oak','winter leaves on '+key)}
  }
  check(held>0,'no retained oak leaves')
  const {tracked,airborne,drifts}=litter.userData
  const dab=litter.geometry.attributes.dab,families=new Set()
  check(cols===16&&rows===12,'litter expanded the woodland atlas')
  const deposited=new Set()
  const {arrival}=litter.geometry.attributes
  for(let i=0;i<dab.count;i++){
   const x=dab.getX(i),y=dab.getY(i),slot=x-12+4*y
   const block=(rows/4-1-Math.floor(y/4))*cols/4+Math.floor(x/4)
   if(block===species.length&&slot>=strawStart)continue
   const key=species[block]??(slot===larchNeedle?'larch':kinds[slot])
   check(dab.getZ(i)===paletteRow(fallPaint[key]),'wrong pigment on fallen '+key)
   if(i>=dab.count-drifts)deposited.add(key)
   if(i>=tracked+airborne&&!keeps.has(key))check(arrival.getX(i)>0&&arrival.getX(i)<1,'unrelated static drop time')
  }
  check(deposited.size===species.length,'missing species in litter layer')
  const rootsXZ=new Set()
  for(const {geometry} of scene.children){
   const {anchor,facing}=geometry?.attributes??{}
   if(!anchor||!facing)continue
   for(let i=0;i<anchor.count;i++)if(facing.getW(i)<6)rootsXZ.add(anchor.getX(i)+','+anchor.getZ(i))
  }
  let straw=0,sx=0,sz=0
  for(let i=dab.count-drifts;i<dab.count;i++){
   check(dab.getX(i)>=12&&dab.getY(i)<4,'ground atlas overlaps the canopy')
   const layer=Math.floor(dab.getW(i))
   families.add(layer)
   if(layer!==3)continue
   const m=i*16
   check(rootsXZ.has(before[m+12]+','+before[m+14]),'unrooted dry grass')
   const angle=2*Math.atan2(before[m+2],before[m])
   sx+=Math.cos(angle);sz+=Math.sin(angle);straw++
  }
  check(straw>200&&Math.hypot(sx,sz)/straw<.15,'parallel dry grass')
  check(families.size===3,'missing deciduous, needle or dry grass layer')
  // Overlapping crowns contribute independently. No fallback leaf from a
  // remote tree when the ground lies outside both projected crowns.
  const seeds=Array.from({length:24},(_,i)=>({owner:i%2,x:0,z:0,level:.5,release:.2}))
  const nearby=deposits(seeds,[],()=>0,()=>true,()=>1)
  const mixed=new Set(Array.from({length:64},(_,i)=>nearby(.2,0,i/64)?.owner))
  check(mixed.has(0)&&mixed.has(1)&&!nearby(8,0,0),'wrong crown footprint')
  const turf=scene.children.find(o=>o.material?.defines?.WOODLAND_GROUND&&o.geometry.attributes.growthMask)
  const marks=turf.geometry.attributes
  let xx=0,zz=0,lay=0
  for(let i=0;i<marks.shape.count;i++){
   if(!marks.growthMask.getX(i)||marks.direction.getW(i)>=0)continue
   const angle=2*marks.shape.getZ(i)
   xx+=Math.cos(angle);zz+=Math.sin(angle);lay++
  }
  const bias=Math.hypot(xx,zz)/lay
  check(lay>20000&&bias<.15,'parallel ground strokes')
  const matrices=()=>litter.instanceMatrix.array.slice(airborne*16,(airborne+tracked)*16)
  function sample(p){
   year.seek(p);built.animate(.35)
   const data=matrices()
   let falling=0,landed=0
   for(let i=0;i<data.length;i+=16){
    if(Math.hypot(data[i],data[i+1],data[i+2])===0)continue
    const above=data[i+13]-floorY(data[i+12],data[i+14])
    check(above>=.02,'leaf passed through soil')
    if(above>.05)falling++
    else landed++
   }
   return {falling,landed,data,density:litter.material.uniforms.layers.value.toArray()}
  }
  const summer=sample(1),autumn=sample(2.52),winter=sample(3),spring=sample(3.8)
  check(winter.density.every((v,i)=>v>autumn.density[i]&&autumn.density[i]>summer.density[i]),'no winter buildup')
  check(summer.density[1]>summer.density[0]&&spring.density[0]<winter.density[0],'duff turnover')
  check(litter.instanceMatrix.updateRanges[0].count===(tracked+airborne)*16,'uploaded static drifts')
  check(!summer.falling&&!summer.landed,'premature leaf fall')
  check(autumn.falling&&autumn.landed&&autumn.falling+autumn.landed<tracked,'no staggered release')
  check(winter.landed===tracked&&!winter.falling,'missing winter litter')
  check(!spring.falling&&!spring.landed,'leaves flew back from floor')
  check(sample(2.52).data.every((v,i)=>v===autumn.data[i]),'scrub changed leaf pose')
  const capture=year.capture()
  capture.sample({from:'winter',to:'spring',mix:.8})
  capture.restore()
  check(matrices().every((v,i)=>v===autumn.data[i]),'capture lost canopy phase')
  year.toggle();year.tick(0);year.tick(180)
  const stop=year.position
  year.tick(370,true);year.tick(870)
  check(year.position===stop&&stop>2.52,'pause jumped across release')
  year.apply('autumn')
  check(litter.instanceMatrix.array.every((v,i)=>i<airborne*16||v===before[i]),'autumn did not reset')
  wolf.attach(true);wolf.open(true)
  let fade=0,detected=false
  for(let i=0;i<60;i++){
   wolf.look(.105,0)
   const eye=wolf.update(.075,i*.075)
   fade=Math.max(fade,...light.transmission.value)
   if(!detected)for(let j=0;j<anchor.count;j+=301){
    const ndc=V().fromBufferAttribute(anchor,j).project(eye)
    if(Math.abs(ndc.x)<1&&Math.abs(ndc.y)<1&&identify(ndc,eye)===grove[leafNormal.getW(j)][0]){
     detected=true;break
    }
   }
  }
  check(fade>.35&&detected,'wolf visibility or tree identification failure')
  wolf.open(false);wolf.attach(false)
  check(light.transmission.value.every(v=>v===0),'tree stayed hidden')
  return {trees:grove.length,species:species.length,stamps:anchor.count,woodTriangles:wood.length/9,litter:litter.count,drifts,straw,lay,bias,tracked,falling:autumn.falling,landed:autumn.landed,held,fade}
 }
 // Sample the painted volume in both horizontal axes, independently of
 // the angle of a particular gallery shot. Compare only default recipes.
 function checkHabits(forms){
  const {oak,apple,honey,silver,birch,pine,juniper,redwood}=forms
  const coastal=forms['black-pine'],highPine=forms['sun-pine'],fir=forms['mist-fir']
  check(coastal.span>1.35*pine.span&&coastal.depth+.18<pine.depth,'lost open black pine crown')
  check(juniper.span<.8*pine.span&&juniper.depth>.76,'juniper lost its low upright fans')
  check(honey.span>oak.span&&apple.span>silver.span&&silver.span>birch.span,'broadleaf silhouettes converged')
  check(fir.depth>redwood.depth+.12&&highPine.span>redwood.span,'highland crowns converged')
 }
 window.inspectTrees=async()=>{
  checkBirchStand()
  const variants=assets.filter(a=>a.foliage)
  const parents=new Set(variants.map(a=>a.baseId))
  const masks=new Map(),small=new Map(),habits={}
  let closest=0,pair,trailClosest=0,trailPair,tiles=0
  for(const a of variants){
   const original=a.baseId&&await createAsset(a.baseId)
   const earlier=original&&read(original)
   const before=earlier&&mask(earlier.atlas)
   const first=earlier&&earlier.shape.array.slice()
   const current=await createAsset(a.id)
   const trunk=current.content.children.find(o=>o.userData.treePart==='wood')
   if(original&&a.foliage!=='longleaf'){
    const wood=trunk.geometry.attributes.position.array
    const old=original.content.children.find(o=>o.userData.treePart==='wood').geometry.attributes.position.array
    check(wood.length!==old.length||wood.some((v,i)=>v!==old[i]),a.id+' only recoloured the wood')
   }
   if(byId[a.baseId]?.kind==='tree'&&a.foliage!=='apple'){
    const wood=checkBark(current.content,[a.foliage])
    if(['birch','maple','cherry','ginkgo','oak','black-pine'].includes(a.foliage))await checkCrownWidth(current,wood,a.foliage)
   }
   if(a.foliage==='apple'){
    check(trunk.userData.fruit.length===current.recipe.params.fruit,'missing fruit spurs')
    for(const fruit of [0,72]){
     const sparse=await createAsset(a.id,{density:.45,fruit})
     const wood=sparse.content.children.find(o=>o.userData.treePart==='wood')
     check((wood.userData.fruit?.length??0)===fruit,'fruit count changed with sparse foliage')
     sparse.dispose()
    }
   }
   const {crown,atlas,shape,anchor,leafNormal}=read(current)
   const size=new Box3().setFromBufferAttribute(anchor).getSize(V())
   const height=current.bounds.getSize(V()).y
   habits[a.foliage]={span:(size.x+size.z)/(2*height),depth:size.y/height}
   if(['oak','maple','ginkgo','cherry','birch'].includes(a.foliage))
    check(anchor.count<earlier.anchor.count,a.id+' lost its grouped crown')
   if(byId[a.baseId]?.kind==='tree')check(!crown.material.defines.ROOTED_SPRAYS,a.id+' exposes edge-on cards')
   if(['oak','juniper','apple','black-pine'].includes(a.foliage))checkMixedTree(current)
   if(['oak','juniper','apple'].includes(a.foliage)){
    check(earlier.crown.material.defines.ROOTED_SPRAYS,a.baseId+' lost its fixed sprays')
   }
   const one=mask(atlas)
   check(atlas.userData.brushType==='foliage/'+a.foliage,a.id+' uses a fallback atlas')
   check(shape.count===anchor.count&&anchor.count===leafNormal.count,a.id+' missing geometry')
   const used=new Set()
   for(let i=0;i<anchor.count;i++){
    used.add(shape.getW(i))
    check(shape.getX(i)>0&&shape.getY(i)>0&&Number.isFinite(anchor.getX(i)+anchor.getY(i)+anchor.getZ(i)),a.id+' malformed placement')
    const d=Math.hypot(leafNormal.getX(i),leafNormal.getY(i),leafNormal.getZ(i))
    check(d>.97&&d<1.03,a.id+' non-unit leaf normal')
   }
   check(used.size===16,a.id+' unused variations')
   const cells=new Set()
   for(let row=0;row<4;row++)for(let col=0;col<4;col++){
    let pattern=''
    for(let y=0;y<48;y++){
     const pos=(row*48+y)*192+col*48
     pattern+=one.subarray(pos,pos+48).join('')
    }
    cells.add(pattern)
    check(pattern.includes('1')&&pattern.includes('0'),a.id+' empty or solid stamp')
   }
   check(cells.size===16,a.id+' repeated tiles')
   tiles+=cells.size
   const copy=leafBrush(a.foliage)
   check(similarity(one,mask(copy))===1,a.id+' changed when regenerated')
   copy.dispose()
   for(const [id,previous] of masks){
    const sim=similarity(previous,one)
    if(sim>closest){closest=sim;pair=[id,a.id]}
   }
   masks.set(a.id,one)
   // At trail scale, veins and pigment disappear. Compare all pairs at
   // twelve pixels per dab, independently of their colour and tree form.
   const reduced=mask(atlas,12)
   for(const [id,previous] of small){
    const sim=similarity(previous,reduced)
    if(sim>trailClosest){trailClosest=sim;trailPair=[id,a.id]}
   }
   small.set(a.id,reduced)
   if(original){
    check(byId[a.id]!==byId[a.baseId]&&current.recipe.id!==original.recipe.id,a.id+' aliases old recipe')
    check(earlier.atlas!==atlas&&similarity(one,before)<.93,a.id+' reused older silhouette')
    current.dispose()
    check(similarity(mask(earlier.atlas),before)===1,a.id+' changed old brush')
    check(first.every((v,i)=>v===earlier.shape.array[i]),a.id+' changed old geometry')
    original.dispose()
   }else current.dispose()
  }
  checkHabits(habits)
  const forms=['tree','signature','highland','longleaf','honeyCrown']
  const missing=assets.filter(a=>forms.includes(a.kind)&&!a.foliage&&!parents.has(a.id)).map(a=>a.id)
  return {count:variants.length,tiles,closest,pair,trailClosest,trailPair,missing}
 }`
const bundle=await build({...options,stdin:{resolveDir:process.cwd(),contents:source}})
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||['/usr/bin/chromium','/usr/bin/google-chrome'].find(existsSync),args:['--disable-accelerated-2d-canvas']})
try{
 const page=await browser.newPage({offline:true})
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const stats=await page.evaluate(()=>window.inspectTrees())
 console.log(stats)
 assert(stats.count>=20)
 assert.equal(stats.tiles,16*stats.count)
 assert(stats.closest<.75,stats.pair+' repeated brush silhouette')
 assert(stats.trailClosest<.7,stats.trailPair+' too alike at trail scale')
 assert.deepEqual(stats.missing,[])
 const woodland=await page.evaluate(()=>window.inspectWoodland())
 console.log(woodland)
 assert.equal(woodland.trees,32)
 assert.equal(woodland.species,11)
}finally{await browser.close()}
