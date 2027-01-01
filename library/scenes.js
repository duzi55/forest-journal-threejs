import {byId,recipe} from './catalog.js'
import {sceneCredits} from './scene-credits.js'
// Planting plan, in world metres. Group related trees around the sides of
// a winding clearing. The path remains visible through the lower branches.
const layout=[
 // Ridge behind the last turn
 ['tree.blue-spruce',-8.55,-5.40,6.22,1.32],['tree.spruce',-6.35,-6.7,8.34,1.68],
 ['tree.fir',-4.98,-7.67,5.82,1.05],['tree.larch',-2.68,-7.95,6.55,1.27],
 ['tree.spruce',-.87,-8.29,3.9,.99],['tree.fir',1.9,-8.32,5.07,1.31],
 ['tree.blue-spruce',3.72,-7.06,7.86,1.69],['tree.juniper',5.16,-6.38,4.76,.72],
 ['tree.birch',7.71,-5.77,5.72,1.21],['tree.spruce',9.27,-4.61,5.63,1.30],
 // A birch stand, an open glade, two solitary trees by the bends
 ['tree.oak',-10.41,-1.89,4.64,1.99],['tree.ginkgo',-6.27,-1.28,5.94,1.89],
 ['tree.birch',-4.34,-3.31,4.93,1.07],['tree.birch',-4.22,-2.1,3.59,.74],
 ['tree.juniper',-3.35,-5.38,3.18,.56],['tree.maple',.18,-3.59,4.73,1.88],
 ['tree.black-pine',6.92,-2.81,4.44,1.77],['tree.larch',10.66,-.84,4.14,.96],
 ['tree.cherry',3.46,-.12,3.92,1.56],['tree.spruce',1.96,-4.02,2.68,.66],
 // Keep the path mouth open, frame it with two low groups
 ['tree.maple',-5.06,3.47,4.87,2.35],['tree.juniper',-10.6,1.73,3.12,.61],
 ['tree.juniper',-9.64,2.42,2.14,.45],['tree.blue-spruce',-7.76,5.19,2.84,.87],
 ['tree.black-pine',-2.25,5.88,2.67,1.32],['tree.spruce',-1.52,2.05,2.27,.62],
 ['tree.fir',7.17,2.66,6.20,1.61],['tree.oak',10.35,2.72,3.14,1.44],
 ['tree.maple',6.58,5.94,2.61,1.42],['tree.ginkgo',2.23,7.42,1.83,.62],
 ['tree.juniper',-3.82,6.87,1.56,.38],['tree.spruce',8.93,4.18,2.77,.73]
]

// This ordered batch preserves the original forest's planting and seed.
export const planting=layout.map(([base,x,z,height,radius])=>({id:base+'-ink',x,z,height,radius}))
export function treeRow({id,x=0,z=0,...options}){
 const params=recipe(id,options).params,entry=byId[id]
 const parent=byId[entry.baseId]||entry
 if(parent.kind!=='tree')throw Error('不能批量种植 '+id)
 // Identification, collisions and the growth generator all use the tree's
 // species name. The new leaf recipe retains its own asset reference.
 return [parent.name,x,z,params.height,params.radius,{...params,id:parent.id,form:parent.form,
  ...(entry.foliage?{foliage:entry.foliage,recipeId:id}:{}),ownSeed:Object.hasOwn(options,'seed')}]
}
export const grove=planting.map(treeRow)
const twins=['tree.silver-birch','tree.pine']
const meadow=['plant.aster','plant.lupine','nature.boulder','nature.shale','nature.brook']
// All four seasons share the same planting and camera.
export function shrinePlan(){
 const grove=[
  [-4.89,-1.96,9.28,1.92,624],[-4.12,-3.12,11.49,2.15,929],
  [-1.82,-3.62,13.46,2.13,1047],[1.59,-3.82,11.59,2.11,541],
  [3.88,-2.74,9.81,2.12,121]
 ].map(([x,z,canopy,radius,seed])=>({id:'tree.longleaf',x,z,params:{canopy,radius,seed,density:.87}}))
 const props=[
  ['shrine.stairs',0,0,0],['shrine.gate',0,1.55,-.74],
  ['shrine.fox',.05,1.55,.304],['shrine.lantern',-2.08,.51,2.69],['shrine.lantern',2.04,.51,2.69]
 ].map(([id,x,y,z])=>({id,x,y,z}))
 const borders=[
  ['tree.maple',-.55,-3.14,{height:2.88,radius:1.13,seed:340}],
  ['tree.silver-birch',-5.12,.35,{width:.88,tall:.94}],
  ['tree.maple',-.77,-3.87,{height:5.28,radius:2.05,seed:225}],
  ['tree.pine',5.12,.06,{width:.94,tall:1.09}],
  ['tree.maple',3.32,1.79,{height:4.07,radius:1.18,seed:87}],
  ['nature.boulder',3.42,4.42,{width:.87,tall:.66}],['nature.boulder',-3.98,3.34,{width:.82,tall:.64,seed:244}],
  ['nature.shale',-2.63,5.04,{}],['nature.shale',1.37,4.92,{seed:894}]
 ].map(([id,x,z,params])=>({id,x,z,params}))
 return [...grove,...props,...borders]
}
// Local drawing units relative to the centre of the trail. The entry eye is at z=8.87.
export function giantPlan(){
 const trees=[
  [-1.82,-3.48,.475,26,.35,712],[-1.72,-11.45,.218,27,.51,913],
  [1.62,-8.67,.425,26,.45,122],[2.85,-9.4,.166,24,.49,42],
  [1.86,.41,.448,22,.26,683],[-2.23,-.35,.37,20,.28,801]
 ].map(([x,z,girth,stature,skirt,seed])=>({id:'tree.redwood',x,z,params:{girth,stature,skirt,seed,spread:x<0?1.69:2.32}}))
 return [...trees,
  {id:'tree.sun-pine',x:1.03,z:-16.55},
  {id:'tree.mist-fir',x:-.95,z:-26,params:{stature:14.7}},
  {id:'tree.mist-fir',x:2.25,z:-31,params:{stature:18.3,spread:3,seed:205}},
  {id:'tree.mist-fir',x:-3.35,z:-27,params:{stature:11,spread:2,seed:384}}
 ]
}
// Metres in the meadow. The gap between the two runs of hedge is the
// crossing. Each row is an independent streaming unit with a fixed seed.
export function hedgerowPlan(){
 // The species and its library seed never change. Variation within a stand
 // is a rigid rotation and uniform size change, identical at every tier.
 const tree=(species,x,z,yaw=0,scale=1)=>({id:'tree.'+species,x,z,yaw,scale})
 const hedge=(x,z,yaw,bushHeight,hedgeLength,seed)=>({id:'plant.hedgerow',x,z,yaw,params:{bushHeight,hedgeLength,seed}})
 return [
  // At the mouth of the path, the two signature specimens, full size.
  tree('pine',-2.88,-8.8),tree('silver-birch',2.12,-10.1,-.31),tree('oak',4.65,-5.65,-1.18,1.08),
  tree('oak',-5.74,-5.74,.87,1.02),tree('black-pine',-4.8,-10.43,2.04,.72),
  tree('spruce',-5.97,-8.72,1.6,1.02),tree('fir',-3.3,-13.9,1.5,1.24),
  tree('juniper',-4.05,-4.2,.73,.69),tree('oak',-1.68,-17.1,-1.4,1.11),
  tree('spruce',1.69,-15.8,.34,.83),tree('pine',3.79,-12.4,1.14,.77),
  tree('black-pine',-.22,-12.87,.71,.63),tree('pine',6.8,-9.26,.51,1.18),
  tree('oak',5.03,-15.16,1.73,1.43),tree('oak',8.02,-12.38,2.63,1.15),
  // Overlapping crowns form an uneven ridge with low, spreading flanks.
  tree('oak',8.38,-6.74,-2.1,.88),tree('juniper',6.77,-4.76,.42,.71),
  tree('black-pine',10.08,-5.46,1.14,.71),tree('oak',11.09,-8.64,.57,.92),
  tree('pine',12.41,-13.84,2.44,.93),tree('spruce',9.41,-16.18,1.7,1.19),
  tree('oak',14.13,-11.78,1.43,.83),tree('black-pine',14.9,-7.74,1.09,.68),
  tree('oak',16.96,-9.48,-1.37,.55),tree('juniper',17.24,-8.44,1.48,.49),
  tree('black-pine',-8.28,-5.1,-.37,.83),tree('oak',-9.28,-8.39,-1.74,1.14),
  tree('pine',-8.35,-11.38,-.66,.74),tree('oak',-12.28,-9.46,.42,.87),
  tree('oak',-10.6,-4.15,1.42,.59),tree('black-pine',-13.22,-5.17,-1.4,.55),
  tree('juniper',-12.8,-6.02,1.97,.41),tree('oak',-15.13,-7.27,-.65,.44),
  // Thorn, suckers and shaded skirt beneath the boles. Break the edge
  // into separate low runs rather than a parallel row of individuals.
  hedge(-9.4,-6.62,-.14,1.85,7.4,106),hedge(-3.15,-7.57,.64,1.43,4.8,823),
  hedge(-2.65,-11.6,-.13,1.62,4.1,112),hedge(2.18,-13.56,-.81,1.47,5.6,7),
  hedge(4.04,-9.01,.46,1.76,4.9,910),hedge(8.24,-7.03,-.43,1.56,6.5,58),
  hedge(-5.17,-3.58,-.6,1.63,6,909),hedge(-2.32,-2.49,1.32,1.06,3.7,270),
  hedge(-10.2,-2.67,-.23,1.42,6.9,56),hedge(-13.56,-3.53,.71,1.32,4.7,897),
  hedge(-17.24,-2.1,-.26,.87,7,671),hedge(-14.2,.37,-.64,1.18,7,418),
  hedge(-21.1,2.11,-.61,.65,6.7,618),hedge(-8.25,.03,-.45,.83,6.76,898),
  hedge(-3.48,.23,.23,.65,2.6,20),hedge(1.69,-6.42,.87,.87,3.1,844),
  hedge(3.33,-3.62,.08,1.51,4.06,23),hedge(7.22,-2.66,-.31,1.25,6.7,89),
  hedge(12.98,-4.89,-.46,1.44,7.4,117),hedge(16.11,-6.73,-.43,1.03,6.54,76),
  hedge(19.66,-7.92,-.24,.48,4.3,814),hedge(4.63,-.14,-.83,.79,5.7,96),
  hedge(10.21,-1.24,-.5,.81,4.4,903),
  // The nearer, sunlit field boundary trails off into gaps at both ends.
  hedge(-26.3,23.61,.26,.52,3.2,223),hedge(-20.1,24.54,.19,.87,7.6,679),
  hedge(-14.59,25.85,.14,1.66,5.9,318),hedge(-11.32,26.29,.61,1.23,3.8,76),
  hedge(-9.65,27.41,.29,1.85,5.94,17),hedge(-5.59,28.16,.02,1.14,5.62,113),
  hedge(-2.68,28.96,.43,1.39,4.5,683),hedge(-.37,29.63,.73,.91,2.92,92),
  hedge(4.89,30.32,.19,.77,4.8,913),hedge(8.73,31.31,.4,.55,4.7,414),
  hedge(15.1,32,.15,.51,2,271),hedge(23.52,33.7,.48,.8,7,325),
  hedge(28.88,35.19,.1,1.21,6.47,275),hedge(20.7,16.43,-.25,.68,6.8,914)
 ]
}

export const hillOrchard=[
 ['oak',6.68,16.47,1.95,.78],['juniper',6.57,14.35,2.69,.46],
 ['oak',10.35,16.55,2.98,1.37],['juniper',11.85,16.24,2.26,.53],
 ['oak',5.14,12.01,2.73,1.02],['juniper',9.92,13.95,1.96,.36],
 ['apple',1.55,27.46,2.78,1.27],['oak',11.25,26.43,2.59,1.06],
 ['apple',11.24,33.74,2.64,1.23],['juniper',-.11,19.17,2.74,.49],
 ['oak',-6.43,11.67,3.79,1.9],['oak',-9.81,10.75,4.4,2.24],
 ['oak',-2.48,11.86,3.16,1.79],['oak',-12.94,16.73,2.75,1.31],
 ['oak',-22.43,1.25,3.16,1.5],['juniper',-3.43,-11.55,3.77,.87],
 ['oak',-16.09,-8.21,3.63,1.55],['oak',20.39,6.11,3.4,1.74],
 ['juniper',24.51,17.42,3.88,.78],['oak',18.55,-6.79,3.91,1.56],
 // Mixed coppice on the outer scarp. Leave a glade around the barn.
 ['oak',-11.21,14.48,4.16,2.09],['apple',-8.07,13.82,3.14,1.72],
 ['juniper',-7.49,13.49,3.35,.86],['oak',-9.54,16.12,3.55,1.85],
 ['oak',-5.41,15.49,2.41,1.31],['oak',-14.52,15.92,3.39,1.82],
 ['juniper',-16.16,16.38,2.74,.69],['oak',-17.08,17.86,2.39,1.27],
 ['apple',-12.06,18.41,2.69,1.31],['oak',-6.91,16.86,2.44,1.35],
 ['oak',-22.62,18.66,2.18,1.02],['juniper',-23.71,18.33,1.73,.54],
]

// X, Z, bearing, height, length. Avoid the stair landings and gate.
export const hillHedges=[
 [6.23,17.18,1.08,.78,2.05],[6.19,14.75,1.64,.9,2.12],
 [10.08,17.18,1.46,1.2,2.86],[9.92,14.46,1.62,.99,2.24],
 [5.8,12.32,1.23,.74,2.15],[11.88,15.24,.35,1.04,2.52],
 [-22.35,34.41,.12,.98,4.97],[-17.76,34.89,.07,1.36,5.45],
 [-12.59,35.45,.26,.94,4.74],[-9.36,35.16,-.2,.61,2.28],
 [-29.14,37.22,-.33,.59,7.1],[-35.,38.22,-.17,.76,4.18],
 [10.21,31.23,.24,.62,3.21],[15.01,32.44,.14,.86,5.09],
 [19.27,33.3,.17,.7,3.88],[-30.5,65,-.27,.48,5.34],
 [-34.62,66.2,-.36,.68,4.15],[24.18,57.82,.16,.95,4.45],
 [-10.19,13.77,-.35,1.88,5.88],[-5.47,13.38,.29,1.62,4.67],
 [-15.49,16.16,-.17,1.83,4.9],[-18.56,17.94,-.41,1.5,4.52],
 [-12.86,17.17,.51,1.72,4.98],[-7.66,17.53,-.1,1.89,5.99],
 [-10.63,18.83,-.32,1.71,5.63],[-12.37,19.82,-.18,1.21,4.96],
 [-17.34,18.78,-.16,1.16,3.78],[-8.41,19.31,-.6,1.09,3.32],
 [-5.1,18.2,-1.13,.96,2.42],[-19.69,23.46,.42,.78,3.79],
 [-15.14,21.99,-.26,.58,3.14],[-7.42,25.57,-.31,.76,3.43],
 [-22.53,20.73,-.69,1.22,4.86],[-24.97,20.79,.17,.67,3.15]
]

// Clumps overlap in depth and leave the pool behind the lookout open.
// Records are independent of both the camera and the detail policy.
export const valleyPines=[
 [-11.83,-7.32,14,-.71],[-4.3,3.25,16.4,.63],[-13.5,5,13.7,1.67]
]
export const valleyThickets=[
 // Centre x/z, length, mature height, orientation. Break the outline
 // with low growth beside taller bushes instead of one continuous strip.
 [-6.21,-21.21,2.76,.99,-.24],[-7.51,-22.61,2.34,1.21,.29],
 [-6.4,-17,3.04,1.17,.41],[-5.82,-14.53,2.91,1.14,.89],
 [-7.25,-24.19,1.97,.75,-.32],[-7.1,-11,3.48,1.14,.25],
 [-8.8,3.1,4.61,1.15,1.12],[-12.5,-36,2.44,.72,-.42],
 [5.08,-39.31,4.62,1.24,-.29],[4.31,-38.65,2.94,.83,.67],
 [6.82,-39.12,2.01,.84,.56],[8.51,-38.32,1.98,.49,-.55],
 [14.72,-38.47,3.23,.72,.71],[16.85,-39.54,4.22,1.26,-.67],[12.8,-39.22,2.54,.73,.03],
 [-6.25,-45.12,1.7,.51,.53],[-9.52,-49,4.27,.86,-.33],[-6.26,-50,2.67,.86,.39],[-4.81,-48,1.95,.49,.07],
 [-31.06,-81.8,5.47,2.72,.16],[-32,-78,3.54,1.14,-.47],[25.91,-57,5.14,.95,.77],
 // Low, staggered thickets on the lips of the distant shelves.
 [-23.2,-72,6.2,1.04,-.23],[-12.7,-69,3.74,.72,.33],
 [1.3,-62.7,2.4,.66,.18],[5.7,-64.2,3.12,.49,-.14],
 [18.2,-61.3,3.97,.64,-.35],
 [30.82,-62,4.54,.78,-.28],[39.4,-72,6.71,1.45,.1],
 [-23,-100,7.52,1.38,-.24],[-6,-110,6.7,.79,-.43],
 [43,-99,5.7,1.02,.24],[55.2,-92,6.04,1.22,.18],
 [27,-8,3.91,1.05,.65],[8.73,8.1,4.32,1.34,-.6],[-35,-18,5.23,1.21,.14]
]
// Rooted in the fissure of the outcrop, above the soil height field.
export const valleyOverhang={id:'tree.windswept-pine',x:-11.574,y:8.239,z:-16.132,yaw:-.192}
// Points on the outer plaster faces. The local origin of a wall lies
// halfway along its base. Fixtures use that same plane for their mount.
export const laneTree={id:'tree.maple-ink',x:1.126,z:0,params:{courtyard:1,height:4.52,radius:2.22,seed:162}}
export const entryTree={id:'tree.maple-ink',x:2.563,z:2.948,params:{height:5.73,radius:1.19,seed:215}}
export const laneWalls=[
 [-3.26,1.52,-.066,-3.58,4.8],[-.066,-3.58,2.205,-6.7,3.19],
 [.635,-.697,5.5,2.76,3.03],[3.85,-4.75,.635,-.697,3.03],
 [-5.7,5.65,-3.26,1.52,4.8],[2.205,-6.7,6.05,-5.83,3.19]
]
export function lanePlan(){
 function mount(i,t,y,id,params){
  const [x,z,u,v]=laneWalls[i]
  return {id,x:x+(u-x)*t,y,z:z+(v-z)*t,yaw:Math.atan2(z-v,u-x),params}
 }
 return [
  ...laneWalls.map(([x,z,u,v,h],i)=>{
   const span=Math.hypot(u-x,v-z)
   return {...mount(i,.5,0,'house.lime-wall',{width:span/6,tall:h/4.8,seed:721+i*16}),span}
  }),
  mount(0,.534,2.504,'house.wall-lantern'),
  mount(1,.212,2.866,'house.wall-lantern',{width:1.06,tall:1.06,depth:1.04}),
  mount(1,.295,0,'house.chestnut-door',{width:1.19,tall:1.02,depth:.81}),
  {id:'house.lane-paving',x:0,z:0},laneTree,entryTree
 ]
}
export const jadeTree={id:'tree.maple-ink',x:.91,z:0,params:{courtyard:2,height:6.71,radius:1.99,density:.65,seed:691}}
export function jadePlan(){
 // A neighbouring tree reaches across the entrance and breaks up
 // both the light on the wet paving and the shadow on the left wall.
 const neighbour={id:jadeTree.id,x:1.88,z:6.54,yaw:.7,params:{height:8.25,radius:2.64,density:.45,seed:215}}
 const plan=[jadeTree,neighbour,{id:'house.wet-alley',x:0,z:0},{id:'house.courtyard-gate',x:0,z:-10.99}]
 function wall(x,z,yaw,h,span,y=0,roofDepth=1,slope=0){
  const pos={x,y,z,yaw,span,slope}
  plan.push({...pos,id:'house.lime-wall',height:h,params:{seed:842+plan.length,patina:1}},
   {...pos,y:y+h,id:'house.tiled-eaves',params:{seed:953+plan.length,roofDepth}})
 }
 for(const side of [-1,1]){
  wall(side*1.4,-1,-side*Math.PI/2,3.67,20)
 }
 wall(0,-11,0,4.12,3.22)
 wall(0,8.96,Math.PI,3.96,3.22)
 wall(0,-13.2,0,9.38,15,0,3.5)
 wall(-3.15,-12.7,0,8.07,6,0,1,-.42)
 return plan
}
export const snowTree={id:'tree.maple-ink',x:-5.3,z:-41.75,params:{height:8.97,radius:2.79,courtyard:2,density:.65,seed:691}}
export const snowFarm={id:'house.snow-farm',x:2.526,z:-52.69,yaw:.202,params:{seed:327}}
export const scenes=[
 {id:'snow-lane',name:'雪野归途',en:'The Snow Road',silent:true,
  refs:[snowTree.id,snowFarm.id,'house.rail-fence','nature.snow-track','tree.spruce-ink','sky.cumulus','sky.stratus','sky.fractus','sky.swept'],
  note:'沿两道车辙走上缓坡。晨光擦过覆雪的木栅和屋脊，老枫的枝影横过雪地。'},
 {id:'jade-alley',name:'青瓦雨巷',en:'Rain in the Courtyard',silent:true,defaultSeason:'spring',
  refs:[...new Set([...jadePlan(),...lanePlan()].map(a=>a.id))],
  note:'沿湿石路穿过院门，看枫树的枝影拂过白墙。点「夏尽枫来」，随乐从盛夏走到秋天。'},
 {id:'stump-valley',name:'巨木溪谷',en:'Valley of Fallen Giants',silent:true,startupTrees:true,
  refs:['nature.riven-stump','nature.snag','nature.windfall','nature.valley-brook','nature.slate-ledge',
   'nature.dale','plant.wind-swath','sky.valley','tree.black-pine-ink',valleyOverhang.id,'plant.hedgerow','plant.fern','plant.tuft','plant.sorrel'],
  note:'从松荫下走到溪边岩台，涉过银蓝浅滩，在风草和层云间仰望巨大的断木。'},
 {id:'golden-field',name:'金穗原野',en:'Golden Fields',silent:true,startupTrees:true,
  refs:['tree.oak','tree.juniper','tree.apple','plant.hedgerow','nature.painted-ground','nature.painted-trail',
   'plant.golden-ears','plant.golden-awns','plant.meadow-wash','plant.aster','plant.sorrel','plant.tuft','plant.rosette','nature.coast','sky.cumulus','sky.stratus','sky.fractus',
   'house.hilltown','house.farm','house.belfry','house.gate','house.chapel','house.barn'],
  note:'从麦田出发，沿着海边的土径走进红瓦山城。自由漫游或切换到沿途漫步。'},
 {id:'giants',name:'巨木森径',en:'Cathedral Pines',silent:true,
  refs:['tree.redwood','tree.sun-pine','tree.mist-fir','nature.fern-rock','plant.wind-grass','plant.sorrel','tree.spruce','tree.blue-spruce','tree.fir','plant.tuft','plant.fern','plant.rosette','nature.boulder'],
  note:'在高耸的松杉之间沿径漫步。拖动环顾，滚轮或 W / S 前后移动。'},
 {id:'forest',name:'秋日森径',en:'Autumn Woodland',refs:[...new Set(planting.map(p=>p.id)),'plant.tuft','plant.sorrel','plant.fern','plant.rosette','animal.wolf','sky.cloud'],note:'从黑松下走到枫树旁，认一认路上的扇形银杏叶。也可以跟随白狼穿过树林。'},
 {id:'camp',name:'溪畔营地',en:'Creekside Camp',refs:[...twins,...meadow,'plant.meadow-wash','camp.tent','camp.fire','sky.cloud'],note:'帐篷旁的篝火、树间的灯串与缓流的溪水。'},
 {id:'trees',name:'风格化的树',en:'Birch & Pine',refs:[...twins,'sky.cloud'],note:'旋转观察白桦与青松的枝层、叶色和迎风姿态。'},
 {id:'meadow',name:'溪石与草',en:'Stream Meadow',refs:[...meadow,'sky.cloud'],note:'沿溪岸观察草叶、苔石和水面笔触。'},
 {id:'shrine',name:'四季山门',en:'Four Seasons Gate',
  refs:[...new Set(shrinePlan().map(a=>a.id)),'shrine.paving','plant.fern','plant.tuft','plant.lupine','plant.aster'],
  note:'立在石阶前，看春花、夏荫、秋枫和冬雪。'}
].map(scene=>({...scene,credit:sceneCredits[scene.id]}))
export const sceneById=Object.fromEntries(scenes.map(s=>[s.id,s]))

// Only the browser test harness asks for these two fixtures. Keep their
// setup out of the public scene list and the recording picker.
export function testScenes(){
 return [
  {id:'coast',name:'长风海岸',en:'Windward Coast',silent:true,
   refs:['nature.coast'],note:'从远处走到浪线，观察涌浪与退潮。拖动环顾，滚轮或 W / S 前后移动。'},
  {id:'hedgerow',name:'麦田林缘',en:'Along the Hedgerow',silent:true,startupTrees:true,refs:[...new Set(hedgerowPlan().map(p=>p.id))],
   note:'从金色田坡出发，穿过灌木篱走到青松与橙叶白桦间。拖动进度条靠近，拖动画面环顾。'}
 ]
}
