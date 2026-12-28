import * as T from 'three'
import {cloudRandom,cloudWeather} from '../../environment/cloud-weather.js'
import {brushEdges} from '../../materials/coverage.js'
import {assemble} from '../../core/assemble.js'
import {valleyClouds} from '../../environment/valley-clouds.js'

const builders={cloudBank:(a,p,content)=>valleyClouds(p,content.parent)}
const {smoothstep}=T.MathUtils

// Two successive generations of a front use the same immutable 3D
// field, marks and brush. Only the weather uniforms and pose differ.
// Both live under one owner, so shared buffers are disposed together.
function successor(source){
 const root=new T.Group(),content=new T.Group()
 root.name=source.root.name+' · 上风侧'
 content.position.copy(source.content.position)
 root.add(content)
 const first=source.content.children[0],m=first.material
 const material=new T.ShaderMaterial({
  ...brushEdges,defines:{...m.defines},vertexShader:m.vertexShader,fragmentShader:m.fragmentShader,
  uniforms:{...m.uniforms,brushSamples:{value:0},cover:{value:0},
   zones:{value:new Float32Array(7)},shear:{value:new T.Vector2()}}
 })
 const mesh=new T.Mesh(first.geometry,material)
 mesh.name=first.name
 mesh.scale.copy(first.scale)
 content.add(mesh)
 const params=source.recipe.params
 const update=cloudWeather(mesh,{...params,seed:params.seed+21649},'valley',root)
 return {root,content,update}
}

// A front several kilometres away needs a different wind speed in
// metres/second from the low scud. Wind moves the entire density field.
// The individual updrafts still form and evaporate within that field.
export function highClouds(world){
 const banks=[]
 function front(seed,x,y,z,span,tall,yaw,period,speed){
  const pair=new T.Group()
  pair.name='远山积云'
  world.add(pair)
  const first=assemble('sky.valley',{seed,cloudSpan:span,tall},builders)
  for(const [slot,cloud] of [first,successor(first)].entries()){
   const {root,content}=cloud,brush=content.children[0]
   pair.add(root)
   const bounds=brush.geometry.boundingBox.clone().expandByVector(new T.Vector3(.69,1.52,.62))
   const weather={cycle:false,wind:.3,coverage:1}
   // Each slot is recycled only after its last wisp has vanished.
   // Use absolute air travel so seeking, rewinding and pausing agree.
   function update(seconds){
    const generation=2*Math.round(.5*(seconds/period-slot))+slot
    const age=seconds-generation*period
    const travel=speed*age
    const j=generation===0?0:2*cloudRandom(seed,generation)-1
    const k=generation===0?0:2*cloudRandom(seed+29,generation)-1
    root.position.set(x+.91*travel+472*k,y+109*j,z+.41*travel-592*j)
    root.scale.set(1+.112*k,first.recipe.params.tall*(1+.125*j),1-.083*k)
    root.rotation.y=yaw+.28*j
    weather.coverage=1-smoothstep(Math.abs(age)/period,.326,.768)
    cloud.update(seconds,null,weather)
    root.updateMatrixWorld(true)
   }
   update(0)
   banks.push({cloud,brush,bounds,update})
  }
 }
 front(7257,2228,116,-11700,12.65,.925,0,252,19.8)
 front(4129,-14568,-1077,-2047,17.14,.82,1.51,314,16.9)
 front(8314,11280,-471,5930,16.7,.74,-1.95,281,21.3)
 front(6938,-4900,-591,11340,15.2,.89,2.95,335,16.2)
 return banks
}
