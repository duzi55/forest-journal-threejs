import {groundStrokes} from './ground-strokes.js'

// Use the same sixteen gouache tips as onSoil in the autumn wood.
// The narrow swatch follows the road. Stretch it across the lip before
// sampling so a dab keeps its width as the bank turns away from the sun.
export const snowCrust=seed=>groundStrokes(seed,(mark,r)=>{
 const {sin,cos,abs,sign}=Math
 // Shape the underpainting with broad, low loads. Save the stronger
 // pigments for individual touches at the edges of the broken snow.
 for(let i=0;i<884;i++){
  const x=r(-3,3),z=r(0,12),u=abs(x),w=r(.32,1.26)
  const a=u>.7&&u<1.47?-.86*sign(x):abs(u-.52)<.17?1.42:0
  mark(x,z,w,w*r(.27,.61),a+r(-.34,.38),r(-.39,.39),r(-.14,.15),r(-.21,.22),.97,true)
 }
 function cluster(x,z,a,span,count,depth){
  const c=cos(a),s=sin(a),size=r(.71,1.22)
  const tone=r()<.75?r(.51,.97):r(-.68,-.42)
  // A cluster carries one colour family. Break its outer edge with
  // shorter, drier pulls in the same direction, leaving space between groups.
  for(let j=0;j<count;j++){
   const d=j?r(-.44,.53)*span:0,b=j?r(-.36,.47)*span:0
   const w=span*size*(j?r(.21,.8):1),h=w*r(.32,.65)*depth
   const pigment=tone*r(.62,1)
   mark(x+c*d-s*b,z+s*d+c*b,w,h,a+r(-.27,.26),pigment*.71,pigment,r(-.57,.58),1,j%2===0)
  }
 }
 for(const side of [-1,1]){
  for(let i=0;i<88;i++){
   const z=r(0,12)
   cluster(side*r(.73,1.49),z,side*(-.81+.31*cos(2.62*z)),r(.161,.43),r(2,6),1)
  }
  for(let i=0;i<30;i++){
   cluster(side*r(.46,.68),r(0,12),r(1.28,1.76),r(.21,.4),r(1,4),.43)
  }
  for(let i=0;i<31;i++){
   cluster(side*r(1.41,2.8),r(0,12),r(-.31,.33),r(.31,.63),r(2,4),.65)
  }
 }
 for(let i=0;i<100;i++){
  const x=r(-.38,.39),z=r(0,12)
  cluster(x,z,.38*sin(z*2.094+x)+r(-.23,.23),r(.117,.347),r(3,7),1.09)
 }
})
