import * as T from 'three'
import {autumn,renderMarks} from '../materials/brush.js'
import {brushEdges} from '../materials/coverage.js'
import {scene,r,resetSeed,TAU} from '../materials/batches.js'
import {descent} from '../../library/growth/phenology.js'
import {leafBrush} from '../../library/models/leaf-brushes.js'
import {jadeTree} from '../../library/scenes.js'
import {rank} from './crown-year.js'
import {wind,gust} from './wind.js'

const {clamp,smoothstep,lerp}=T.MathUtils
const cover={spring:.105,summer:.062,autumn:1,winter:1}
const age={spring:.99,summer:.94,autumn:0,winter:.78}

// Broken drifts accumulate at the root flare and in the two narrow gutters.
// Keep the worn centre of the wet paving clear for reflected light.
function wetDrifts(){
 resetSeed(1637)
 const points=[],inks=[],tilts=[],shapes=[]
 function leaf(x,z){
  const w=r(.047,.113)
  points.push(clamp(x,-1.325,1.325),r(.002,.006),z)
  inks.push(...autumn(.79*r()**1.23))
  tilts.push(r(-.033,.033),0,r(-.038,.038),-1)
  shapes.push(w,w*r(.7,1.02),r(0,TAU),Math.floor(r(0,16)))
 }
 for(let i=0;i<432;i++){
  const a=r(0,TAU),d=.16+.53*r()**2
  leaf(jadeTree.x+d*Math.cos(a),jadeTree.z+d*Math.sin(a))
 }
 for(const side of [-1,1]){
  for(let j=0;j<55;j++){
   const z=r(-10.57,8.55),n=r(3,16)
   for(let k=0;k<n;k++)leaf(side*(1.325-.26*r()**2),z+r(-.31,.31))
  }
 }
 for(let j=0;j<172;j++)leaf(r(-1.29,1.29),r(-4.2,3.8))
 return renderMarks(points,inks,tilts,shapes,leafBrush('maple'))
}

export function courtLitter(fallers,wet,ground){
 if(wet)ground=wetDrifts()
 ground.userData.courtLitter=true
 const mat=ground.material
 const carpet={value:1},dry={value:0}
 Object.assign(mat.uniforms,{carpet,dry})
 const fade=`col=mix(col,vec3(1.03,.78,.52)*dot(col,vec3(.34,.55,.11)),dry*.83);`
 mat.vertexShader='uniform float carpet,dry;\n'+mat.vertexShader
  .replace('col=ink;','col=ink;'+fade)
  .replace('vec2 span=shape.xy;',`
   float order=fract(shape.z*.159155+shape.w*.618034);
   vec2 span=shape.xy*smoothstep(.86*order,.86*order+.14,carpet);`)

 // Ignore sprays over the far side of the roof. Each remaining quad retains
 // its parent tile and release phase. A breeze only displaces it in flight.
 const sources=fallers.filter(p=>!wet||Math.abs(p.x)<1.32)
 const geo=new T.PlaneGeometry(1,1)
 const dab=new T.InstancedBufferAttribute(new Float32Array(sources.length*4),4)
 geo.setAttribute('dab',dab)
 const flightMaterial=new T.ShaderMaterial({
  ...brushEdges,uniforms:mat.uniforms,side:T.DoubleSide,
  vertexShader:`
   uniform float dry;
   uniform vec3 beam;
   attribute vec4 dab;
   varying vec3 col,world;
   varying vec2 coord;
   varying float facingLight;
   void main(){
    world=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
    facingLight=dot(instanceMatrix[2].xyz,beam);
    coord=(vec2(mod(dab.w,4.),floor(dab.w*.25))+uv)*.25;
    col=dab.rgb;
    ${fade}
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:mat.fragmentShader
 })
 const mesh=new T.InstancedMesh(geo,flightMaterial,sources.length)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=false
 mesh.name='庭院枫叶 · 离枝与积叶'
 mesh.userData.courtLitter=true
 scene.add(mesh)
 const pose=new T.Object3D()
 const flights=sources.map(({x,y,z,tile,release},i)=>{
  const d=rank(231+i),width=.082+.056*rank(675+i)
  const angle=TAU*rank(140+i)
  const px=x+.31+.91*(rank(i+993)-.5)
  const endX=wet?clamp(px,-1.32,1.32):px
  const endZ=z+1.26*(rank(i+101)-.43)
  dab.setXYZW(i,...autumn(.21+.58*rank(i+561)),tile)
  return {x,y,z,endX,endZ,angle,width,release,land:.002+d*.004,
   duration:clamp(.091+.019*y+.046*d,.11,.31)}
 })
 return (a,b,t)=>{
  const q=smoothstep(t,0,1),falling=a!=='winter'&&b==='winter'
  carpet.value=lerp(cover[a],cover[b],q)
  dry.value=lerp(age[a],age[b],q)
  const resting=a==='winter'?(b==='winter'?1:1-smoothstep(t,.04,.8)):
   0
  for(let i=0;i<flights.length;i++){
   const {x,y,z,endX,endZ,angle,width,land,release,duration}=flights[i]
   // Keep landed leaves on the paving through winter. On crossing into
   // spring shrink them in place rather than replaying descent backwards.
   const u=falling?clamp((t-release)/duration,0,1):1
   const size=width*(falling?smoothstep(u,0,.075):resting)
   const progress=descent(u),phase=angle+u*(10+angle)
   const arc=Math.sin(Math.PI*u)
   const distance=(x-gust.value[0])**2+(z-gust.value[2])**2
   const flow=.42*wind.value+.3*gust.value[3]*Math.exp(-.37*distance)
   const px=lerp(x,endX,progress)+arc*(flow+.172*Math.sin(phase))
   const pz=lerp(z,endZ,progress)+arc*(.33*flow+.144*Math.cos(phase*.86))
   pose.position.set(wet?clamp(px,-1.32,1.32):px,lerp(y,land,progress),pz)
   const spin=1-smoothstep(u,.76,1)
   pose.rotation.set(-Math.PI/2+spin*Math.sin(phase)*1.46,spin*Math.cos(phase*.85),angle+u*6)
   pose.scale.set(size,.82*size,1)
   pose.updateMatrix()
   mesh.setMatrixAt(i,pose.matrix)
  }
  mesh.instanceMatrix.needsUpdate=true
 }
}
