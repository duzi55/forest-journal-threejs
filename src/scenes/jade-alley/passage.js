import {MathUtils} from 'three'

// The reusable gate already carries both leaves on their own hinge axes.
// The sun pass follows the same transforms as the painted wood.
export function passage(root){
 const left=root.getObjectByName('左扇').parent
 const right=root.getObjectByName('右扇').parent
 return function open(t){
  const angle=MathUtils.smoothstep(t,0,1)*Math.PI*.5
  left.rotation.y=angle
  right.rotation.y=-angle
 }
}
