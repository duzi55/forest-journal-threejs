import * as T from 'three'
import {light} from '../lighting/light.js'
import {detailLevel,focalPixels,specimenBands} from '../core/projected-size.js'
import {blendPlant,solidArrival,solidDeparture} from '../materials/plant-transition.js'

// Local timber is fitted to the actual bank and each split is unique.
// Apply the catalogue's attribute-preserving reducer to that fitted mesh,
// never replace it with the same species' default thumbnail or move a root.
const timber=specimenBands.slice(0,2)
function cover(){
 const {uniforms}=this.material
 uniforms.plantOpacity.value=this.userData.plantOpacity
 this.material.uniformsNeedUpdate=true
}
function extent(mesh){
 mesh.updateWorldMatrix(true,false)
 const {position,anchor}=mesh.geometry.attributes
 const box=new T.Box3().setFromBufferAttribute(anchor??position).applyMatrix4(mesh.matrixWorld)
 if(anchor)box.expandByScalar(.42)
 const size=box.getSize(new T.Vector3())
 return {sphere:box.getBoundingSphere(new T.Sphere()),size}
}

export function gradedMeshes(){
 const entries=[],frustum=new T.Frustum(),matrix=new T.Matrix4(),previous=new T.Vector3()
 let pending,ready=false
 function add(mesh,bands=timber){
  const {sphere,size}=extent(mesh)
  const span=Math.max(size.x,size.y,size.z)
  entries.push({layers:[mesh],bands,sphere,span,level:0})
 }
 async function build(current){
  const {reduceMesh}=await import('../../library/levels/reduce.js')
  const shapes=new Map()
  for(const {layers} of entries){
   const [mesh]=layers
   if(!current())return
   let pair=shapes.get(mesh.geometry)
   if(!pair){
    pair=await Promise.all(['middle','far'].map(tier=>reduceMesh(mesh.geometry,tier)))
    if(!current()){
     pair.forEach(g=>g.dispose())
     return
    }
    shapes.set(mesh.geometry,pair)
   }
   const {material}=mesh
   blendPlant(material)
   material.needsUpdate=true
   mesh.updateMatrix()
   mesh.onBeforeRender=cover
   mesh.userData.plantOpacity=1
   // Only the original registers with the depth pass. A lower tier
   // shares its transform, brush, clock and sky transmission uniforms.
   for(const geometry of pair){
    const other=new T.Mesh(geometry,material)
    other.matrix.copy(mesh.matrix)
    other.matrixAutoUpdate=false
    other.name=mesh.name+(layers.length===1?' · 中景':' · 远景')
    other.frustumCulled=mesh.frustumCulled
    other.visible=false
    other.onBeforeRender=cover
    mesh.parent.add(other)
    layers.push(other)
   }
  }
  ready=true
 }
 function update(camera,snap=false){
  if(!ready)return false
  const eye=camera.position,focal=focalPixels(camera,light.canvasHeight.value)
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  const cut=snap||previous.distanceToSquared(eye)>100
  previous.copy(eye)
  let moving=false
  for(const entry of entries){
   const {layers,bands,sphere,span}=entry
   const visible=frustum.intersectsSphere(sphere)
   const range=Math.max(.1,eye.distanceTo(sphere.center))
   const pixels=span*focal/(camera.isPerspectiveCamera?range:1)
   const target=detailLevel(pixels,bands,camera.isPerspectiveCamera?range:0)
   const level=cut||!visible?target:entry.level+T.MathUtils.clamp(target-entry.level,-.125,.125)
   entry.level=level
   if(Math.abs(target-level)>.0001)moving=true
   const index=Math.floor(level),mix=level-index
   for(let i=0;i<layers.length;i++){
    const amount=i===index?solidDeparture(mix):i===index+1?solidArrival(mix):0
    layers[i].visible=visible&&amount>.001
    layers[i].userData.plantOpacity=amount
   }
  }
  return moving
 }
 async function prepare(camera,current=()=>true){
  pending??=build(current)
  await pending
  if(current())update(camera,true)
 }
 return {add,prepare,update}
}
