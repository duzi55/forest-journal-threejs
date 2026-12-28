import {Vector3} from 'three'
import {rockFaces} from '../../src/environment/valley-facets.js'
import {crag} from '../../src/environment/crag.js'

// Sections in local metres. Each station holds distance along the divide,
// the lip's forward offset, elevation, exposed thickness and scarp run.
export const escarpment=[
 [-250,-50,0,8,8],[-202,-31,67,20,15],[-177,-27,82,19,14],
 [-148,-24,86,22,14],[-136,-15,89,19,11],[-126,-18,84,21,14],
 [-110,-15,82,22,8],[-100,-14,92,32,11],[-91,-11,94,26,10],
 [-81,-13,107,32,10],[-73,-11,106,28,11],[-70,-16,99,27,11],
 [-64,-20,92,22,10],[-61,-23,91,21,14],[-49,-28,78,21,12],
 [-34,-26,77,28,13],[-26,-21,81,29,10],[-17,-19,79,26,9],
 [-12,-21,75,21,11],[4,-25,63,24,9],[12,-29,56,16,12],[16,-30,57,17,14],
 [23,-35,55,13,13],[39,-37,56,17,9],[51,-39,55,20,6],
 [57,-46,48,15,10],[81,-48,41,19,8],[107,-44,31,8,15],
 [147,-59,36,8,12],[213,-49,5,4,9],[250,-55,0,0,5]
]

// The same divide drives the drainage raster and the exposed face.
// Follow its strike with one connected sheet. End both the top and
// bottom of each section underground. Keep the springs in front of it.
function divide(){
 const tris=[]
 let last
 for(let j=1;j<escarpment.length;j++){
  const a=escarpment[j-1],b=escarpment[j]
  const count=Math.ceil((b[0]-a[0])/1.5)
  for(let i=j===1?0:1;i<=count;i++){
   const [s,z,h,drop,run]=a.map((v,k)=>v+(b[k]-v)*i/count)
   if(s< -209||s>69)continue
   const x=s-.38*z
   const fade=Math.min(1,(s+209)/31,(69-s)/24)
   const fissure=(center,left,right)=>Math.max(0,1-Math.abs(s-center)/(s<center?left:right))
   const chute=fissure(-107,11,5)+fissure(-64,6,14)+fissure(-24,17,7)+fissure(19,8,16)
   const rib=fissure(-89,17,12)+fissure(-49,9,18)+fissure(-12,6,20)
   const chip=.51*Math.sin(.39*s)+.24*Math.cos(1.17*s)
   const top=h+4.1+chip-5*chute-17*(1-fade)
   const edge=z+3+2.6*rib-3*chute+.53*chip
   // A resistant seam cuts obliquely through the cliff. It pinches
   // out in the ravines, while spurs widen towards the talus.
   const step=1.2+3.5*rib+.8*Math.sin(.14*s)
   const pitch=drop*(.43+.13*Math.cos(.097*s))
   const length=run+5+5*rib
   const section=[
    [0,-15,-12],[0,-6,-1.7],[0,-1,.24],[.18,.5,-.6],
    [.35,.18,-step],[1.1,.21*length,-pitch],
    [2,.48*length,-pitch-1.4],[2.3,.48*length-.48*rib,-pitch-4],
    [3,.71*length,-drop*.89],[4,length,-drop-2],
    [4.6,length+4,-drop-6],[5,length+5,-drop-32]
   ].map(([dx,dz,dy])=>new Vector3(x+dx,top+dy,edge+dz))
   if(last)for(let k=1;k<section.length;k++){
    tris.push([last[k-1],last[k],section[k-1]],[section[k-1],last[k],section[k]])
   }
   last=section
  }
 }
 return rockFaces(tris,(x,y,z)=>new Vector3(x,y,z),false,true)
}
export const beds=[{depth:-14,thickness:27,error:.34,faces:divide}]
// Above the eastern bank the white study ends in a soil spur. Carry
// the same dipping beds across it in three overlapping, broken steps.
const caps=[
 [143,31,24,12,35,27,-.13,.16,741],
 [126,39,13,8,29,23,.22,-.24,432],
 [159,39,17,9,27,18,-.37,.27,317]
]

export const easternBench=caps.map(([x,z,a,b,top,h,dip,yaw,seed])=>({depth:z,error:.65,faces(){
 const c=Math.cos(yaw),s=Math.sin(yaw)
 return crag(seed,(u,v,w)=>{
  const X=x+c*a*u-s*b*w+2*(1-v)
  const Z=z+s*a*u+c*b*w+.53*h*(1-v)
  const y=top+h*(v-1)+dip*a*u-.38*b*w
  return new Vector3(X,y,Z)
 })
}}))
