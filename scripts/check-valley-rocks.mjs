import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {options} from './options.mjs'

const bundle=await build({...options,format:'esm',stdin:{resolveDir:process.cwd(),contents:`
 export {valleyOverhang} from './library/scenes.js'
 export {slateBed} from './library/models/valley-slate.js'
 export {plantRockShelves,rockNiche} from './src/environment/rock-habitat.js'
 export {light,setSunDirection} from './src/lighting/light.js'
 export {Vector3,Raycaster,Group,Mesh,BoxGeometry,PlaneGeometry,Float32BufferAttribute} from 'three'
`}})
const {valleyOverhang,slateBed,plantRockShelves,rockNiche,light,setSunDirection,Vector3,Raycaster,Group,Mesh,BoxGeometry,PlaneGeometry,Float32BufferAttribute}=
 await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const v=(...args)=>new Vector3(...args)
const cuts=[
 [-13.82,10.45,-17.41,4.57,7.3,4.28,.39,77,.26,.32,.69,.217],
 [-12.6,9.39,-14.8,4.53,6.37,3.48,.26,111,.29,.31,.72,.282],
 [-10.27,8.05,-16.4,3.31,5.95,2.97,.16,372,.41,.24,.67,.173,'split'],
 [-10.59,7.08,-20.8,2.45,4.31,2.46,.64,384,.28,.119,.63,.32],
 [-11.1,6.85,-11,3.13,4.3,2.46,-.24,984,.44,.16,.64,.088],
 [-4.49,5.353,-11.33,4.32,3.34,1.84,-.225,354,.17,.16,.225,undefined,'slab'],
 [16.56,3.345,-25.55,1.21,1.32,.97,.42,227,-.199,.19,.32,.157],
 [-5.93,2.55,-27.32,2.39,1.39,1.46,-.14,824,.019,.17,.16,.024]
]
// Join by position across normal and pigment seams. An open edge or an
// inverted triangle on either the rock or the raised moss leaves a balance.
function check(g){
 const {position,normal,brushNormal,load}=g.attributes
 for(const attr of Object.values(g.attributes)){
  assert.equal(attr.count,position.count)
  assert(attr.array.every(Number.isFinite))
 }
 const vertices=new Map(),edges=new Map(),ids=[],strokes=new Map()
 for(let i=0;i<position.count;i++){
  assert(Math.abs(v().fromBufferAttribute(normal,i).length()-1)<1e-5)
  const key=v().fromBufferAttribute(position,i).toArray().join(',')
  const stroke=v().fromBufferAttribute(brushNormal,i)
  assert(Math.abs(stroke.length()-1)<1e-5)
  if(load.getY(i)>.5)assert(stroke.equals(v().fromBufferAttribute(normal,i)),'Moss joined to rock')
  else if(strokes.has(key))assert(stroke.equals(strokes.get(key)),'Split brush at '+key)
  else strokes.set(key,stroke)
  if(!vertices.has(key))vertices.set(key,vertices.size)
  ids.push(vertices.get(key))
 }
 const index=g.index.array
 for(let i=0;i<index.length;i+=3){
  for(let j=0;j<3;j++){
   const a=index[i+j],b=index[i+(j+1)%3]
   assert.equal(load.getY(a),load.getY(b))
   assert.equal(load.getW(a),load.getW(b))
   const x=ids[a],y=ids[b]
   assert.notEqual(x,y)
   const k=Math.min(x,y)*position.count+Math.max(x,y)
   edges.set(k,(edges.get(k)||0)+(x<y?1:-1))
  }
 }
 assert([...edges.values()].every(v=>v===0))
}
const stone=slateBed(cuts)
check(stone.geometry)
// The top and return are independent paint studies. A closed moss lip
// can still fold inward at a tight notch, so check winding as well.
const slab=slateBed(cuts.filter(c=>c.at(-1)==='slab'))
const {position,load}=slab.geometry.attributes
const panels=new Set(),indices=slab.geometry.index.array
let capFaces=0
for(let i=0;i<indices.length;i+=3){
 panels.add(load.getW(indices[i]))
 if(!load.getY(indices[i]))continue
 const [a,b,c]=[0,1,2].map(j=>v().fromBufferAttribute(position,indices[i+j]))
 assert(b.sub(a).cross(c.sub(a)).y>0,'Folded moss lip')
 capFaces++
}
assert.deepEqual(panels,new Set([-1,0,1]))
assert(capFaces>0)
// Exercise crossings of the two taper planes beyond the fixed cliff seeds.
for(let seed=0;seed<16;seed++){
 const cut=cuts[seed%5].slice()
 cut[7]=seed
 const rock=slateBed([cut])
 check(rock.geometry)
 rock.geometry.dispose()
 rock.material.uniforms.brush.value.dispose()
 rock.material.dispose()
}
const ray=new Raycaster(v(0,18,0),v(0,-1,0))
function floor(mesh,x,z){
 ray.ray.origin.set(x,18,z)
 return ray.intersectObject(mesh,false)[0]?.point.y
}
for(const [x,z,y] of [[-5.88,-27.42,2.552],[-4.82,-27.44,2.536],[-4.49,-11.33,5.33]])
 assert(Math.abs(floor(stone,x,z)-y)<.002)
for(const [dx,dz] of [[2.37,.76],[2.05,2.06],[2.05,-.99]]){
 const {x,y,z,yaw}=valleyOverhang
 const tip=v(dx,-.074,dz).applyAxisAngle(v(0,1,0),yaw).add(v(x,y,z))
 const depth=floor(stone,tip.x,tip.z)-tip.y
 assert(depth>.025&&depth<.3)
}
const niche=rockNiche(2,.89,.74,.82,.53)
assert(niche.grass>.6&&niche.fern>.4&&niche.moss>.6)
assert.equal(rockNiche(.2,1,.99,1,1).grass,0)
assert.equal(rockNiche(2,.23,.99,1,1).grass,0)
assert.equal(rockNiche(2,.91,.99,1,1,.02).grass,0)
// An inclined, finely triangulated plane has no pockets, even where
// a neighbouring triangle is much higher than the seed. Give it a wet
// moss cap and let the water line intersect its middle.
const slope=new PlaneGeometry(4,3,12,9).rotateX(-Math.PI/2)
const pos=slope.attributes.position,bedding=[],tint=[]
for(let i=0;i<pos.count;i++){
 const x=pos.getX(i)
 pos.setY(i,3+.69*x)
 bedding.push(0,0,0,2)
 tint.push(0,.69*x,.87,0)
}
slope.setAttribute('bedding',new Float32BufferAttribute(bedding,4))
slope.setAttribute('tint',new Float32BufferAttribute(tint,4))
const bank=new Mesh(slope)
function onBank(){
 const plants=[]
 const plant=p=>plants.push(p)
 plantRockShelves(bank,{rosette:plant,turf:plant,sorrel:plant},()=>0)
 return plants
}
assert.equal(onBank().length,0)
for(let i=0;i<pos.count;i++)slope.attributes.tint.setW(i,i%2?.5:1)
const damp=onBank()
assert(damp.length>0&&damp.every(p=>.69*p.x>=.18))
const scene=new Group()
const sample=slateBed([[0,2,0,2.7,1.7,2.3,.16,2694,.02,.14,.76]])
const tree=new Mesh(new BoxGeometry(.6,3,.6))
tree.position.y=3.3
tree.userData.treePart='wood'
scene.add(sample,tree)
const collect=(height=0)=>{
 const plants=[]
 function plant(p,t,h){
  const gap=floor(sample,p.x,p.z)-p.y
  assert(gap>=0&&gap<.1)
  plants.push([p.x,p.y,p.z,t,h])
 }
 plantRockShelves(scene,{rosette:plant,turf:plant,sorrel:plant},()=>height)
 return plants
}
const rooted=collect()
assert(rooted.length>0)
assert.deepEqual(collect(9),[])
assert.equal(stone.material.uniforms.beam,light.beam)
for(const d of [[1,.6,0],[-1,.6,0],[0,.6,1],[0,.6,-1],[0,1,0]]){
 setSunDirection(v(...d))
 assert.deepEqual(collect(),rooted)
}
setSunDirection(null)
tree.position.y+=40
assert(collect().length<rooted.length)
console.log('岩体闭合、苔床、旅人落点、松根、换光与新岩面生境验证通过')
