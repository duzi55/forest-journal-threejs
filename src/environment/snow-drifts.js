import {terrainStrokes} from './terrain-strokes.js'

// Carve a continuous snowbank with a plough face, a narrow shelf of
// broken crust and a lee slope. No individual objects along the crest.
export function snowDrifts(seed){
 const banks=[1,2].map(i=>{
  const pass=(n,span)=>terrainStrokes(seed+i*617+n*431,-41,4,span)
  return {heavy:pass(0,2.62),peel:pass(1,.86),chip:pass(2,.32),slab:pass(3,.56)}
 })
 return (side,z,foot,width,height,near)=>{
  const {heavy,peel,chip,slab}=banks[side<0?0:1]
  const edge=heavy(z),cut=peel(z-1.24*foot),tooth=chip(z+.84*foot)*near
  const ledge=slab(z-1.21*foot)
  const breakAt=width*(.91+.302*edge+.123*cut+.069*ledge)
  const depth=height*(.98+.237*edge+.092*cut)
  // Successive short sloping planes meet along the same section. Vary
  // the ledge height and width separately. The last pass only touches
  // the brittle rim, leaving broad stretches of wind-packed field intact.
  const run=(start,end)=>Math.max(0,Math.min(1,(foot-start)/(end-start)))
  const toe=run(-.16,breakAt*.36)
  const face=run(.019+.023*ledge,breakAt*.81)
  const shelf=run(breakAt*.68,breakAt*(1.06+.26*cut)+.026)
  const back=run(breakAt+.04,breakAt+.54)
  const crust=run(.023,breakAt*.9)*(1-back)
  // A blade pushes interlocking wedges into the shelf. Their short,
  // steep faces run on a bias. The high side tapers out into old snow.
  const rim=run(breakAt*.46,breakAt*.87+.047*ledge)*(1-run(breakAt+.035,breakAt+.41))
  const fold=run(.019,.09)*(1-run(.097,breakAt+.136))
  const layer=.057*rim*Math.max(0,ledge+.38*tooth+.28)+.018*fold*Math.max(0,tooth+.22*ledge)
  const step=.213+.129*cut
  return depth*(.144*toe+(.86-step)*face+step*shelf-.142*back)+
   crust*(.013*cut+.008*tooth)+layer*(.2+.8*near)*Math.min(1,height*4)
 }
}
