// A pass of the brush along a terrain contour. Each load begins where
// the last one finished. A few long sweeps are separated by short breaks.
// A diagonal shear allows the edge to run across the grain. Sample before
// triangulation, so both walking height and shadow casters see the relief.
export function terrainStrokes(seed,from,to,span){
 const r=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296
 const knots=[{s:from,h:0}]
 for(let s=from;s<to;){
  const end=Math.min(to,s+span*(.4+1.54*r()))
  const height=r()*2-1
  knots.push({s:s+(end-s)*(.12+r()*.24),h:height})
  knots.push({s:end,h:end===to?0:height*.64+.36*(r()*2-1)})
  s=end
 }
 return s=>{
  if(s<=from||s>=to)return 0
  let a=0,b=knots.length-1
  while(b-a>1){
   const mid=(a+b)>>1
   if(s<knots[mid].s)b=mid
   else a=mid
  }
  const A=knots[a],B=knots[b]
  return A.h+(B.h-A.h)*(s-A.s)/(B.s-A.s)
 }
}
