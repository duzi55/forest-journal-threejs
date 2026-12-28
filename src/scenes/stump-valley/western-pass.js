import {MathUtils} from 'three'
import survey from './western-pass.json'

const {smoothstep:ramp}=MathUtils
// The surveyed divide takes the place of the third ring in the west.
// Leave the nearer foothills and the two distant ranges in place.
export function passCut(angle){
 return ramp(angle,-.72,-.59)*(1-ramp(angle,-.14,.044))
}

export function westernPass(points,bands,ids,rockwork){
 const {rows,x0,z0,step}=survey
 const width=rows[0].length
 const base=points.length/3
 for(const [j,row] of rows.entries()){
  const z=z0+j*step
  for(const [i,sample] of row.entries()){
   const x=x0+i*step
   const y=Math.floor(sample/10)/10
   const flow=(sample-10*Math.floor(sample/10))/9
   // Tuck the outside cells under the neighbouring ranges. The front
   // apron descends into the unrendered floor behind the near ridge.
   const margin=Math.min(i,j,width-i-1,rows.length-j-1)
   const h=MathUtils.lerp(-18,.82*y+2,ramp(margin,0,9))
   const X=.94027*x+.34043*z-142,Z=-.34043*x+.94027*z-453
   points.push(X,h,Z)
   bands.push(3-z/166,.48,.94,0)
   const apron=ramp(z,0,56)*(1-ramp(z,66,122))
   const debris=apron*(.17+.73*flow)
   const soil=(1-ramp(y,24,69))*(.63-.44*flow)
   rockwork.push(flow,debris,soil)
   if(!i||!j)continue
   const k=base+j*width+i
   ids.push(k-width-1,k-1,k-width,k-width,k-1,k)
  }
 }
}
