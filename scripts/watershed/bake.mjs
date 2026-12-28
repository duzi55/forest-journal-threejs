// Project the full resolution study onto the distant terrain grid. No
// colours, normals, lighting or erosion solver are shipped with this data.
import {MeshoptSimplifier} from 'meshoptimizer/simplifier'
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {outputFiles}=await build({entryPoints:['scripts/watershed/relief.js'],bundle:true,write:false,format:'esm',platform:'node'})
const {watershed,streams,beds,easternBench}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const {geometry,area,roof}=watershed()
const w=geometry.userData.rowLength,p=geometry.attributes.position
const x0=-246,z0=-135,step=3,rows=[]
for(let z=z0;z<=159;z+=step){
 const row=[]
 for(let x=x0;x<=213;x+=step){
  const i=(z+160)*w+x+250
  // Preserve narrow tributaries between samples. Discharge on the soil
  // below a protruding rock must not paint the exposed crown.
  let drainage=1
  for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
   const a=i+j*w+k
   if(roof[a]<p.getY(a))drainage=Math.max(drainage,area[a])
  }
  // Keep the soil beneath the independent joint faces.
  const y=p.getY(i)
  const flow=roof[i]>p.getY(i)?0:Math.min(9,Math.floor(Math.log(drainage)))
  // Integer decimetres with one additional decimal digit for catchment.
  row.push(Math.round(y*10)*10+flow)
 }
 rows.push(row)
}
// Collapse the welded study before splitting normals for shading. Each
// bed stays independent, so a collapse cannot bridge two overlapping lips.
await MeshoptSimplifier.ready
let source=0,reduced=0,worst=0
const cliffs=[...beds,...easternBench].map(bed=>{
 const vertices=new Map(),xyz=[],indices=[]
 for(const {corners} of bed.faces()){
  const face=corners.map(q=>{
   if(!vertices.has(q)){
    vertices.set(q,xyz.length/3)
    xyz.push(q.p.x,q.p.y,q.p.z)
   }
   return vertices.get(q)
  })
  for(let j=2;j<face.length;j++)indices.push(face[0],face[j-1],face[j])
 }
 const [lod,error]=MeshoptSimplifier.simplify(Uint32Array.from(indices),Float32Array.from(xyz),3,
  96*3,bed.error,['ErrorAbsolute','RegularizeLight'])
 source+=indices.length/3
 reduced+=lod.length/3
 worst=Math.max(worst,error)
 const used=new Map(),points=[]
 const faces=Array.from(lod,i=>{
  if(!used.has(i)){
   used.set(i,points.length/3)
   for(let k=0;k<3;k++)points.push(+xyz[3*i+k].toFixed(3))
  }
  return used.get(i)
 })
 return [bed.depth,points,faces]
})
// The western divide must remain one connected mesh after reduction.
// Check topology before the runtime separates normals along hard seams.
assert.equal(beds.length,1,'Detached blocks on the western divide')
const [,points,faces]=cliffs[0]
const links=Array.from({length:points.length/3},()=>[])
for(let i=0;i<faces.length;i+=3){
 const a=faces[i],b=faces[i+1],c=faces[i+2]
 links[a].push(b,c)
 links[b].push(a,c)
 links[c].push(a,b)
}
const reached=new Set([0])
for(const i of reached)for(const j of links[i])reached.add(j)
assert.equal(reached.size,links.length,'Disconnected western headwall')
assert.ok(reduced>0&&reduced<=5500,'Headwall triangle budget '+reduced)
console.log('Headwall triangles',source,'->',reduced,'max simplifier error',worst)
const file='src/scenes/stump-valley/western-pass.json'
const data=JSON.stringify({x0,z0,step,streams,rows,cliffs}).replaceAll('],[','],\n[')+'\n'
if(process.argv.includes('--check'))assert.equal(readFileSync(file,'utf8'),data,'Run node scripts/watershed/bake.mjs')
else writeFileSync(file,data)
console.log(rows.length*rows[0].length,'western pass samples')
