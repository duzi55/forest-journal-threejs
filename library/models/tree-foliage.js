import {byId} from '../catalog.js'
import {renderMarks} from '../../src/materials/brush.js'
import {leafBrush,finishLeaves} from './leaf-brushes.js'
import {sprays} from './tree-habits.js'

// A grove uses the same leaf habit as the single-tree inspector. The
// fourth component stays the tree index used by the wolf's fade shader.
export function dressLeaves(crown,keys,cell){
 const {anchor,leafNormal,shape,direction}=crown.geometry.attributes
 const recipes=keys.map(key=>sprays[key])
 for(let i=0;i<anchor.count;i++){
  const owner=leafNormal.getW(i),key=keys[owner]
  const {length,span,roll:splay,pitch,extend,spread,angle}=recipes[owner]
  const width=shape.getX(i),roll=shape.getZ(i),tile=shape.getW(i)
  const nx=leafNormal.getX(i),ny=leafNormal.getY(i),nz=leafNormal.getZ(i)
  const dy=pitch*(.74+.021*tile)
  const taper=.98+.1*roll
  const shift=width*extend
  anchor.setXYZ(i,anchor.getX(i)+shift*nx,anchor.getY(i)+shift*(ny+dy),anchor.getZ(i)+shift*nz)
  const pendant=key==='spruce'
  if(direction.getW(i)){
   // A horizontal axis turns the comb upside down on the opposite side
   // of a spruce. Follow the hanging shoots and bank the stem across them.
   const x=direction.getX(i),z=direction.getZ(i)
   const y=direction.getY(i)+dy-(pendant?2.4:0)
   const m=Math.hypot(x,y,z)||1
   direction.setXYZ(i,x/m,y/m,z/m)
  }
  // Real tilts affect relighting and the proxy normals. The cards of a
  // broad crown can still turn toward the eye as in the campsite trees.
  const tilt=dy*.43+roll*.17,inv=1/(Math.hypot(nx,ny+tilt,nz)||1)
  leafNormal.setXYZ(i,nx*inv,(ny+tilt)*inv,nz*inv)
  const fan=direction.getW(i)?angle:dy+(angle+nx*spread)
  shape.setXYZ(i,width*length*taper,shape.getY(i)*span,roll*splay+fan)
  if(cell)shape.setW(i,cell(key,tile))
 }
}

// Keep nearby sprays in one colour family. The grouping follows the
// actual branch volume, so turning the camera never reshuffles the lights.
function groupPigment(crown){
 const {anchor,ink,leafNormal,radial}=crown.geometry.attributes
 const cells=new Map()
 let lo=Infinity,hi=-Infinity
 for(let i=0;i<anchor.count;i++){
  lo=Math.min(lo,anchor.getX(i))
  hi=Math.max(hi,anchor.getX(i))
 }
 const unit=8/Math.max(.01,hi-lo)
 const at=i=>[Math.round(anchor.getX(i)*unit),Math.round(anchor.getY(i)*unit*1.6),
  Math.round(anchor.getZ(i)*unit),ink.getX(i)].join('/')
 for(let i=0;i<anchor.count;i++){
  const key=at(i)
  if(!cells.has(key))cells.set(key,{x:0,y:0,z:0,u:0,v:0,tone:0,n:0})
  const c=cells.get(key)
  c.x+=leafNormal.getX(i);c.y+=leafNormal.getY(i);c.z+=leafNormal.getZ(i)
  c.u+=radial.getX(i);c.v+=radial.getY(i);c.tone+=ink.getY(i);c.n++
 }
 for(let i=0;i<anchor.count;i++){
  const c=cells.get(at(i)),k=1/c.n
  const x=leafNormal.getX(i)*.43+c.x*k,y=leafNormal.getY(i)*.43+c.y*k,z=leafNormal.getZ(i)*.43+c.z*k
  const length=Math.hypot(x,y,z)
  if(length>.01)leafNormal.setXYZ(i,x/length,y/length,z/length)
  ink.setY(i,.25*ink.getY(i)+.75*c.tone*k)
  ink.setZ(i,ink.getZ(i)*.42)
  radial.setXY(i,.35*radial.getX(i)+.65*c.u*k,.35*radial.getY(i)+.65*c.v*k)
 }
}

// Pass the species to the wood generator as well as the leaf pass. Never mutate a
// cached instance, a material in a live scene or the parent recipe.
export function withFoliage(forms){
 return (asset,params,content)=>{
  const base=byId[asset.baseId]
  // treeRow resolves the parent form and carries the species key into
  // the wood pass. Dedicated trees already have their own scaffolds.
  forms[base.kind](base.kind==='tree'?asset:{...base,foliage:asset.foliage},params,content)
  const crown=content.children.find(o=>o.userData.treePart==='crown')
  const trunk=content.children.find(o=>o.userData.treePart==='wood')
  const {anchor,leafNormal,radial,ink,shape,direction}=crown.geometry.attributes
  const key=asset.foliage
  if(key!=='longleaf'&&(base.kind!=='tree'||key==='apple'))groupPigment(crown)
  dressLeaves(crown,[key])
  const rooted=!!crown.material.defines.ROOTED_SPRAYS
  if(rooted)trunk.userData.preserveStructure=true
  const atlas=leafBrush(key)
  crown.material.uniforms.brush.value.dispose()
  if(crown.userData.layered){
   crown.material.uniforms.brush.value=atlas
   finishLeaves(crown)
  }else{
   // Signature silhouettes only sampled alpha. Enable neutral pigment and
   // the same lighting as the other new specimens, including their proxies.
   crown.removeFromParent()
   finishLeaves(renderMarks(anchor.array,ink.array,direction.array,shape.array,atlas,true,true,
    leafNormal.array,radial.array,rooted))
   crown.geometry.dispose();crown.material.dispose()
  }
 }
}
