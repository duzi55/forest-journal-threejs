// Run with node scripts/check-growth.mjs. Exercise the actual near models
// without preparing the reduced levels or generating catalogue thumbnails.
import {build} from 'esbuild'
import {options} from './options.mjs'
import {runPainter} from './prepare-levels.mjs'

const source=`
 import {Line3,Vector3} from 'three'
 import {assets,byId} from './library/catalog.js'
 import {jadeTree,laneTree} from './library/scenes.js'
 import {paletteSource} from './src/lighting/light.js'
 import {createThumbnail} from './library/create.js'
 import {createGrowth} from './library/growth/index.js'

 function equal(a,b){
  return a.length===b.length&&a.every((row,i)=>{
   const other=b[i]
   if(row.length!==other.length)return false
   for(let j=0;j<row.length;j++)if(row[j]!==other[j])return false
   return true
  })
 }
 // In winter the larch exposes its entire framework. Compare the inclinations
 // at each bend, then follow the actual wood rings while each arm elongates.
 function checkLarch(model,growth,check){
  const wood=model.content.children.find(m=>m.userData.treePart==='wood')
  const {position}=wood.geometry.attributes
  const branches=wood.userData.branchPaths.filter(({line})=>line.length===3&&line[0][1]>model.recipe.params.height*.1)
  const slope=(a,b)=>Math.atan2(b[1]-a[1],Math.hypot(b[0]-a[0],b[2]-a[2]))
  check(branches.length>0,'missing larch branches')
  for(const {line:[a,b,c]} of branches){
   check(Math.abs(slope(a,b)-slope(b,c))<.25,'sharp hook in larch branch')
  }
  for(let step=0;step<=40;step++){
   growth.set(step/40,'winter')
   for(const {line:[a,,c],start} of branches){
    // A four-sided branch has two triangles per side. Project the mean
    // of each distal ring onto the mature horizontal growth direction.
    const x=c[0]-a[0],z=c[2]-a[2]
    let advance=0
    for(let side=0;side<4;side++){
     const i=start+side*6+1,j=i+24
     advance+=x*(position.getX(j)-position.getX(i))+z*(position.getZ(j)-position.getZ(i))
    }
    check(advance>=-.01*(x*x+z*z),'tip folded back during growth at '+step/40)
   }
  }
 }
 function checkPineRoots(model,growth,check){
  const wood=model.content.children.find(m=>m.userData.treePart==='wood')
  const {position}=wood.geometry.attributes,paths=wood.userData.branchPaths
  const roots=paths.filter(({line})=>line.at(-1)[1]<0)
  check(roots.length===9,'missing root or fork')
  for(const {line} of roots){
   check(line.every((p,i)=>!i||p[3]<line[i-1][3]),'root lost taper')
  }
  for(const age of [0,.28,.67,1]){
   growth.set(age)
   for(const root of roots){
    const end=paths[paths.indexOf(root)+1].start
    // The last triangle in each tube contains a tip vertex.
    check(Math.abs(position.getY(end-1)+model.content.position.y)<.002,'raised root at '+age)
   }
  }
 }
 // Test the centre lines actually extruded by wood(). A maple can carry
 // an opposite pair of buds, but a whole fan cannot start at one point.
 // Keep broadleaf crowns free of spokes even in the legacy presets. This
 // excludes roots and the intentional whorls of conifers.
 function checkBranchOrigins(model,check){
  const paths=model.content.children.find(m=>m.userData.treePart==='wood').userData.branchPaths
  const origins=new Map(),height=paths[0].line.at(-1)[1]
  for(const {line} of paths){
   if(line.length<2||line[0][1]<.25*height)continue
   const key=line[0].slice(0,3).map(v=>v.toFixed(4)).join(',')
   const count=(origins.get(key)||0)+1
   origins.set(key,count)
   check(count<=2,'radial fan at '+key)
  }
 }
 async function checkCourtyard(model,check){
  const {id,params}=model.recipe
  const part=(tree,name)=>tree.content.children.find(m=>m.userData.treePart===name)
  const paths=tree=>part(tree,'wood').userData.branchPaths
  const parents=[],nearest=new Vector3()
  let tips=0
  for(const {line} of paths(model)){
   const root=line[0],end=line.at(-1),points=line.map(p=>new Vector3().fromArray(p))
   // Ignore buttresses, pruning scars and the thick, crooked scaffold.
   if(root[1]>.4*params.height&&root[3]<=.0125){
    const key=points[0].toArray().map(v=>v.toFixed(4)).join(',')
    const parent=parents.find(({edge})=>edge.closestPointToPoint(points[0],true,nearest)
     .distanceToSquared(points[0])<1e-8)
    check(parent,'detached shoot at '+key)
    if(end[3]<.0019){
     tips++
     const {edge,a,b}=parent,t=edge.closestPointToPointParameter(points[0],true)
     check(root[3]<a+(b-a)*t,'shoot thicker than parent at '+key)
     let previous=edge.delta(new Vector3())
     for(let i=1;i<points.length;i++){
      const step=points[i].clone().sub(points[i-1])
      check(step.dot(previous)>0,'folded shoot at '+key)
      check(line[i][3]<line[i-1][3],'untapered shoot at '+key)
      previous=step
     }
    }
   }
   for(let i=1;i<points.length;i++){
    parents.push({edge:new Line3(points[i-1],points[i]),a:line[i-1][3],b:line[i][3]})
   }
  }
  check(tips>0,'missing fine shoots')
  // Changing the number of leaves must not reseed the bare structure.
  const denser=await createThumbnail(id,'near',{...params,density:params.density+.25})
  try{
   const count=tree=>part(tree,'crown').geometry.attributes.anchor.count
   const skeleton=tree=>paths(tree).map(({line})=>line.flat())
   check(count(denser)>count(model),'leaf density had no effect')
   check(equal(skeleton(model),skeleton(denser)),'leaf density moved the branches')
  }finally{denser.dispose()}
 }
 async function verify(asset,params={}){
  const {id,category}=asset,model=await createThumbnail(id,'near',params)
  const update=model.update
  const label=params.courtyard?id+' courtyard '+params.courtyard:id
  function check(ok,message){if(!ok)throw Error(label+' '+message)}
  if(category==='tree'&&((byId[asset.baseId]||asset).form==='broad'||
    ['tree.honey-crown','tree.silver-birch'].includes(asset.baseId||id)))checkBranchOrigins(model,check)
  if(params.courtyard)await checkCourtyard(model,check)
  function snapshot(){
   // Compare the wolf's joints at one animation time, never two breaths.
   if(asset.kind==='wolf')model.update(.61)
   model.root.updateMatrixWorld(true)
   const all=[],shape=[],wood=[],crown=[]
   model.root.traverse(node=>{
    const matrix=node.matrix.elements.slice()
    all.push(matrix)
    if(asset.kind==='wolf'&&node.isGroup&&node!==model.root&&node!==model.content)shape.push(matrix)
    if(!node.isMesh)return
    const a=node.geometry.attributes
    // Interleaved grass attributes share one underlying typed array.
    const arrays=new Set(Object.values(a).map(attr=>attr.array))
    if(node.instanceMatrix)arrays.add(node.instanceMatrix.array)
    for(const data of arrays){
     const values=data.slice()
     for(let i=0;i<values.length;i++)if(!Number.isFinite(values[i]))throw Error(id+' non-finite geometry')
     all.push(values)
     if(!node.visible)continue
     // Changing just the pigment or a hidden shadow proxy cannot pass.
     if(category==='plant'&&[a.position,a.anchor,a.shape,a.ink,a.direction,a.dims,a.profile,a.root,a.foot,a.habit,a.stroke,a.paint,node.instanceMatrix]
      .some(attr=>attr?.array===data))shape.push(values)
     if(node.userData.treePart==='wood'&&data===a.position.array)wood.push(values)
     if(node.userData.treePart==='crown'&&data===a.anchor.array)crown.push(values)
    }
   })
   return {all,shape,wood,crown}
  }
  const adult=snapshot(),growth=createGrowth(model,asset)
  if(id==='tree.windswept-pine')checkPineRoots(model,growth,check)
  if((asset.baseId||id)==='tree.larch')checkLarch(model,growth,check)
  const seek=(age,season)=>{growth.set(age,season);return snapshot()}
  const parts=category==='tree'?['wood','crown']:['shape']
  const start=seek(0)
  if(['tree.longleaf','tree.longleaf-ink','tree.maple-ink','tree.ginkgo-ink'].includes(id)){
   const {ink,shape}=model.content.children.find(m=>m.userData.treePart==='crown').geometry.attributes
   const slender=shape.getY(0)/shape.getX(0),length=shape.getX(0)
   growth.set(.2)
   check(length>0&&shape.getX(0)>length&&shape.getY(0)/shape.getX(0)>slender,'first leaf did not unfold')
   // The atlas filters between rows. Both sampled endpoints should still
   // be green before the late seasonal wash, including newly formed buds.
   for(const age of [.2,.5,.75]){
    growth.set(age)
    const rows=new Set()
    for(let i=0;i<ink.count;i++)if(shape.getX(i)>0){
     rows.add(Math.floor(ink.getX(i)))
     rows.add(Math.ceil(ink.getX(i)))
    }
    check(rows.size>0,'no visible leaves at '+age)
    for(const row of rows){
     const colour=paletteSource(row)(.63)
     check(colour.g>colour.r&&colour.g>colour.b,'premature fall colour at '+age)
    }
   }
  }
  const mid=seek(.4),late=seek(.75)
  for(const part of parts){
   check(!equal(start[part],mid[part]),part+' unchanged at .4')
   check(!equal(mid[part],late[part]),part+' unchanged at .75')
   check(!equal(late[part],adult[part]),part+' already mature at .75')
  }
  check(equal(seek(.4).all,mid.all),'backward seek changed the pose')
  check(equal(seek(1).all,adult.all),'adult did not match original')
  if(category!=='animal'){
   const winter=seek(1,'winter')
   if(category==='tree'){
    if(params.courtyard)check(equal(winter.wood,adult.wood),'winter removed a woody shoot')
    const species=(asset.baseId||id).slice(5)
    const evergreen=['redwood','sun-pine','mist-fir','pine','spruce','blue-spruce','fir','juniper','black-pine','windswept-pine']
    const crown=model.content.children.find(m=>m.userData.treePart==='crown')
    const {shape,anchor}=crown.geometry.attributes
    const soil=-model.content.position.y-crown.position.y
    let retained=0
    for(let i=0;i<shape.count;i++)if(shape.getX(i)>0&&anchor.getY(i)>soil+.04)retained++
    if(evergreen.includes(species))check(retained>.8*shape.count,'evergreen lost winter canopy')
    else if(species==='oak')check(retained<.2*shape.count,'oak retained full canopy')
    else check(retained===0,'deciduous tree retained winter foliage')
    if(evergreen.includes(species))check(equal(winter.crown,adult.crown),'evergreen changed attachments')
    else{
     const moving=seek(1,{season:'winter',transition:{from:'autumn',progress:.54}})
     let landed=0,flight=0,attached=0
     for(let i=0;i<shape.count;i++){
      if(!shape.getX(i))continue
      if(anchor.getY(i)<=soil+.04)landed++
      else if(anchor.getY(i)<adult.crown[0][3*i+1]-.05)flight++
      else attached++
     }
     check(landed&&flight&&attached,'expected leaves on tree, in flight and on soil')
     check(!equal(moving.crown,winter.crown),'winter canopy vanished instantly')
     if(species==='larch'){
      const spring=seek(.45,'spring')
      seek(.45,'winter')
      check(equal(spring.all,seek(.45,'spring').all),'young needles retained the litter direction')
      const wind=crown.material.uniforms.windPower,original=wind.value
      const fall=progress=>seek(1,{season:'winter',transition:{from:'autumn',progress}})
      wind.value=0
      const still=fall(.54)
      wind.value=1
      check(!equal(still.crown,fall(.54).crown),'wind did not affect falling needles')
      fall(.88)
      wind.value=0
      check(equal(still.all,fall(.54).all),'gust changed the replay')
      wind.value=original
      check(equal(fall(1).crown,winter.crown),'litter jumped at the end of autumn')
      seek(1,{season:'spring',transition:{from:'winter',progress:.24}})
      for(let i=0;i<shape.count;i++){
       check(!shape.getX(i)||anchor.getY(i)<=soil+.04,'old litter rose before budbreak')
      }
      const afterWinter=seek(1,{season:'spring',decline:.53,transition:{from:'winter',progress:1}})
      check(equal(afterWinter.crown,seek(1,{season:'spring',decline:.53,settled:.53}).crown),'old litter reentered flight')
     }
    }
   }
   const summer=seek(1,'summer')
   if(category==='plant'&&asset.group==='灌木'){
    const sample=progress=>seek(1,{season:'winter',transition:{from:'autumn',progress}})
    const falling=sample(.54)
    check(!equal(falling.shape,winter.shape)&&!equal(falling.shape,sample(0).shape),'missing shrub fall')
    check(equal(falling.all,sample(.54).all),'shrub fall did not rewind')
   }
   check(!equal(winter.all,summer.all),'summer and winter identical')
   check(!equal(seek(1,'spring').all,summer.all),'spring and summer identical')
   seek(.4,'autumn')
   check(equal(seek(1,'winter').all,winter.all),'winter depends on previous season')
   const dying=seek(1,{season:'summer',decline:.53})
   const dead=seek(1,{season:'summer',decline:1})
   check(!equal(summer.all,dying.all)&&!equal(dying.all,dead.all),'missing decline')
   check(equal(seek(1,{season:'spring',decline:1}).all,dead.all),'spring revived dead plant')
   check(equal(seek(1,{season:'summer',decline:.53}).all,dying.all),'decline rewind')
   check(equal(seek(1).all,adult.all),'season change did not restore original')
  }
  growth.set(.4)
  growth.dispose()
  check(update===model.update&&equal(snapshot().all,adult.all),'incomplete cleanup')
  model.dispose()
 }
 window.verifyGrowth=async()=>{
  const totals={tree:0,plant:0,animal:0}
  for(const asset of assets)if(asset.category in totals){
   await verify(asset)
   if(asset.id==='tree.maple-ink')for(const tree of [laneTree,jadeTree])await verify(asset,tree.params)
   totals[asset.category]++
  }
  return totals
 }
`
const result=await build({...options,stdin:{resolveDir:process.cwd(),contents:source}})
console.log(await runPainter(result.outputFiles[0].text,page=>page.evaluate(()=>window.verifyGrowth())))
