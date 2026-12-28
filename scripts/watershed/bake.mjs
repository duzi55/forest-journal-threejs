// Project the full resolution study onto the distant terrain grid. No
// colours, normals, lighting or erosion solver are shipped with this data.
import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {outputFiles}=await build({entryPoints:['scripts/watershed/relief.js'],bundle:true,write:false,format:'esm',platform:'node'})
const {watershed,streams}=await import('data:text/javascript;base64,'+Buffer.from(outputFiles[0].contents).toString('base64'))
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
const file='src/scenes/stump-valley/western-pass.json'
const data=JSON.stringify({x0,z0,step,streams,rows}).replaceAll('],[','],\n[')+'\n'
if(process.argv.includes('--check'))assert.equal(readFileSync(file,'utf8'),data,'Run node scripts/watershed/bake.mjs')
else writeFileSync(file,data)
console.log(rows.length*rows[0].length,'western pass samples')
