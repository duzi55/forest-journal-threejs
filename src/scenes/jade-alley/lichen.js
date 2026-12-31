// Small patches of pigment sit on the two vertical planes. A clump has
// its own broken edge and a few separated marks above the damp joint.
import {Vector4} from 'three'
import {palette,resetSeed,r,TAU} from '../../materials/batches.js'
import {paint,renderMarks} from '../../materials/brush.js'
const moss=palette('121b16 242f17 394c1c 606e26 98a147')
const chalk=palette('777367 9a9888 b3b2aa d1cfc8')
export function lichen(){
 resetSeed(845)
 const brush=paint()
 for(const side of [-1,1]){
  const offset=[],ink=[],angle=[],shape=[]
  for(let j=0;j<105;j++){
   const z=r(-10.65,8.8),height=.058+.261*r()**2
   const tone=r(.11,.72),span=r(.04,.31)
   for(let i=0;i<31;i++){
    const along=r(-1,1),h=height*(1-.84*Math.abs(along))*r(.08,1.39)
    const size=r(.015,.085)*(1-.41*Math.abs(along))
    offset.push(side*Math.max(size*.45,h),r(.001,.004),z+span*along)
    const ramp=h>.16&&r()>.3?chalk:moss
    ink.push(...ramp(tone+r(-.31,.28)))
    angle.push(0,0,0,-1)
    shape.push(size*r(.49,1.58),size*r(.25,1.11),r(0,TAU),Math.floor(r(0,16)))
   }
  }
  const mesh=renderMarks(offset,ink,angle,shape,brush)
  mesh.position.x=side*1.4
  mesh.rotation.z=side*Math.PI/2
  mesh.material.uniforms.courtSeasons={value:new Vector4(1,0,0,0)}
  mesh.material.vertexShader='uniform vec4 courtSeasons;\n'+mesh.material.vertexShader
   .replace('col=ink;',`
    col=ink;
    if(ink.g>ink.b*1.5){
     col.g*=1.+.28*courtSeasons.y;
     col=mix(col,vec3(1.25,.97,.64)*dot(ink,vec3(.3,.6,.1)),.38*courtSeasons.z+.83*courtSeasons.w);
    }
   `)
 }
}
