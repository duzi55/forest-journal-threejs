import {build} from 'esbuild'
import assert from 'node:assert/strict'
const {outputFiles}=await build({entryPoints:['scripts/watershed/relief.js'],bundle:true,write:false,format:'esm',platform:'node'})
const {watershed}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
const {geometry,area,receiver,paths,roof}=watershed()
const w=geometry.userData.rowLength,p=geometry.attributes.position
const moves=new Set([1,-1,w,-w,w-1,1-w])
const edge=i=>i<w||i>=p.count-w||i%w===0||i%w===w-1
let out=0
for(let i=0;i<p.count;i++){
 const j=receiver[i]
 assert.ok(Number.isFinite(p.getY(i)))
 if(edge(i)){
  assert.equal(j,-1)
  out+=area[i]
 }else{
  assert.ok(moves.has(j-i)&&p.getY(j)<p.getY(i),'undrained point '+i)
 }
}
assert.ok(Math.abs(out-p.count)<1e-5)
const beds=new Map(),exits=new Set()
for(const path of paths)for(let n=1;n<path.length;n++){
 const i=path[n-1],j=path[n]
 assert.ok(moves.has(j-i)&&p.getY(j)<p.getY(i),'uphill bed '+i)
 assert.ok(!beds.has(i)||beds.get(i)===j)
 beds.set(i,j)
}
for(const path of paths){
 let i=path[0]
 while(beds.has(i))i=beds.get(i)
 assert.ok(i>=p.count-w)
 exits.add(i)
}
assert.equal(exits.size,2)
// Follow the steepest actual edge independently of the authored routes.
// The rock envelope must leave the headwaters and their courses open.
const incoming=new Set(beds.values())
const sources=[...beds.keys()].filter(i=>!incoming.has(i))
assert.equal(sources.length,4)
const outlets=new Set()
for(const start of sources){
 let i=start,expected=start
 while(beds.has(expected))expected=beds.get(expected)
 while(receiver[i]>=0){
  assert.ok(roof[i]<p.getY(i),'rock over spring or drain at '+i)
  i=receiver[i]
 }
 assert.equal(i,expected,'water escaped a bank')
 outlets.add(i)
}
assert.equal(outlets.size,2)
for(const i of beds.keys())assert.ok(roof[i]<p.getY(i),'buried channel at '+i)
console.log({vertices:p.count,sources:sources.length,bedEdges:beds.size,outlets:exits.size,runoff:out})
