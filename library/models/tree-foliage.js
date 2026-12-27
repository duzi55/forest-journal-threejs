import {byId} from '../catalog.js'
import {renderMarks} from '../../src/materials/brush.js'
import {leafBrush,finishLeaves} from './leaf-brushes.js'

// The dimensions of a dab include transparent margins. A palm is almost as
// tall as it is wide. A twig of needles tends to lie along its supporting
// branch and changes direction much less from one tip to the next.
// width, height, roll variation, pitch, movement of the tip along its normal
const habit={
 maple:[1.13,1.54,1.68,.06,.06],
 ginkgo:[1.08,1.57,1.28,.19,.06],
 oak:[1.14,1.36,1.73,.06,.074],
 birch:[1.19,1.4,.64,-.52,.09],
 cherry:[1.12,1.38,.85,-.06,.1],
 apple:[1.18,1.44,1.51,.03,.071],
 honey:[1.15,1.32,1.41,.04,.052],
 silver:[1.1,1.31,.91,-.48,.12],
 longleaf:[1.19,1.49,.78,-.14,.062],
 'black-pine':[1.18,1.47,.68,.24,.093],
 juniper:[1.08,1.47,.71,.47,.046],
 spruce:[1.23,1.5,.58,-.28,.083],
 'blue-spruce':[1.08,1.49,.57,.08,.053],
 fir:[1.12,1.45,.51,.06,.081],
 larch:[1.28,1.55,.76,-.17,.08],
 pine:[1.13,1.42,.77,.09,.08],
 redwood:[1.16,1.23,.73,.11,.055],
 'sun-pine':[1.1,1.41,.81,.22,.076],
 'mist-fir':[1.12,1.32,.68,.12,.06]
}

// A grove uses the same leaf habit as the single-tree inspector. The
// fourth component stays the tree index used by the wolf's fade shader.
export function dressLeaves(crown,keys,cell){
 const {anchor,leafNormal,shape,direction}=crown.geometry.attributes
 for(let i=0;i<anchor.count;i++){
  const key=keys[leafNormal.getW(i)]
  const [length,span,splay,pitch,extend]=habit[key]
  const width=shape.getX(i),roll=shape.getZ(i),tile=shape.getW(i)
  const nx=leafNormal.getX(i),ny=leafNormal.getY(i),nz=leafNormal.getZ(i)
  const dy=pitch*(.74+.021*tile)
  const taper=.98+.1*roll
  const shift=width*extend
  anchor.setXYZ(i,anchor.getX(i)+shift*nx,anchor.getY(i)+shift*(ny+dy),anchor.getZ(i)+shift*nz)
  if(direction.getW(i)){
   const x=direction.getX(i),y=direction.getY(i)+dy,z=direction.getZ(i)
   const m=Math.hypot(x,y,z)||1
   direction.setXYZ(i,x/m,y/m,z/m)
  }
  // Real tilts affect relighting and the proxy normals. The cards of a
  // broad crown can still turn toward the eye as in the campsite trees.
  const tilt=dy*.43+roll*.17,inv=1/(Math.hypot(nx,ny+tilt,nz)||1)
  leafNormal.setXYZ(i,nx*inv,(ny+tilt)*inv,nz*inv)
  const fan=direction.getW(i)?0:dy+(key==='ginkgo'?.9:nx*.93)
  shape.setXYZ(i,width*length*taper,shape.getY(i)*span,roll*splay+fan)
  if(cell)shape.setW(i,cell(key,tile))
 }
}

// Assemble a private copy from the old branch scaffold. Never mutate a
// cached instance, a material in a live scene or the parent recipe.
export function withFoliage(forms){
 return (asset,params,content)=>{
  const base=byId[asset.baseId]
  forms[base.kind](base,params,content)
  const crown=content.children.find(o=>o.userData.treePart==='crown')
  const trunk=content.children.find(o=>o.userData.treePart==='wood')
  const {anchor,leafNormal,radial,ink,shape,direction}=crown.geometry.attributes
  const key=asset.foliage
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
