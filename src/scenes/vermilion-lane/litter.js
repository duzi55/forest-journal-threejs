import {renderMarks} from '../../materials/brush.js'
import {r,resetSeed,TAU,palette,V,tri,litSolids} from '../../materials/batches.js'
import {leafBrush} from '../../../library/models/leaf-brushes.js'
import {laneTree,laneWalls,entryTree} from '../../../library/scenes.js'

const fallen=palette('412723 742119 ae2511 d9410a f0650d f89913 ffb439')
const soil=palette('1a1619 473329 644734 84634c 806953')

// Leaf litter from the preceding fall, gathered by the raised wall edges.
// Use the same cut leaf silhouettes on the ground as on the living maple.
export function litter(){
 resetSeed(819)
 const offset=[],tints=[],angles=[],shape=[]
 function leaf(a,b,h=.001){
  const size=r(.039,.119)
  offset.push(a,h,b)
  tints.push(...fallen(r()**1.28))
  angles.push(r(-.037,.037),0,r(-.054,.054),-1)
  shape.push(size,size*r(.76,1.06),r(0,TAU),Math.floor(r(0,16)))
 }
 for(const {x,z} of [laneTree,entryTree]){
  let prev
  for(let i=0;i<=54;i++){
   const angle=TAU*i/54,d=r(.218,.288)
   const p=V(x+Math.cos(angle)*d,.0005,z+Math.sin(angle)*d*.86)
   if(prev)tri(V(x,.003,z),p,prev,soil(.12),soil(r(.08,.86)),soil(r()))
   prev=p
  }
  for(let i=0;i<555;i++){
   const angle=r(0,TAU),dist=.13+Math.pow(r(),1.7)*.351
   leaf(x+Math.cos(angle)*dist,z+Math.sin(angle)*dist,r(.002,.011))
  }
 }
 litSolids()
 for(const [x1,z1,x2,z2] of laneWalls.slice(0,4)){
  const a=Math.atan2(x2-x1,z1-z2)
  for(let j=0;j<305;j++){
   const t=r(),gap=.014+r()**3*.166
   leaf(x1+(x2-x1)*t+gap*Math.cos(a),z1+(z2-z1)*t+gap*Math.sin(a),r(.001,.004))
  }
 }
 for(let j=0;j<692;j++)leaf(r(-2.38,2.73),r(-4.52,2.51))
 renderMarks(offset,tints,angles,shape,leafBrush('maple'))
}
