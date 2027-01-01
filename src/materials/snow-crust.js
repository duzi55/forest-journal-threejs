import {groundStrokes} from './ground-strokes.js'

// Snow takes wider, paler loads than the earth beneath it. The packed
// wheel bed keeps long scuffs, with short transverse strokes breaking out
// of the untouched strip. On a bank, the brush turns across the cut.
export const snowCrust=seed=>groundStrokes(seed,(mark,r)=>{
 const {sin,cos,abs}=Math
 // Connected planes of fresh snow. Leave their interiors mostly quiet.
 for(const [count,length] of [[259,1.48],[609,.724]]){
  for(let i=0;i<count;i++){
   const x=r(-3,3),z=r(0,12),u=abs(x)
   const rut=abs(u-.52)<.163,bank=u>.71&&u<1.56
   const wind=.26*sin(1.86*x+cos(z*1.571))+.13*cos(2.618*z-.74*x)
   const a=(bank?-.69*Math.sign(x):rut?1.47:0)+wind+r(-.33,.34)
   const w=length*r(.48,1.24)
   mark(x,z,w,w*r(.29,.64)*(rut?.52:1),a,r(-.48,.53),r(-.51,.51),r(-.48,.42),.96)
  }
 }
 function flurry(x,z,a,w,h,pressure){
  const c=cos(a),s=sin(a)
  const value=r(.18,.81)*pressure,tint=r(-.56,.62)
  const tilt=-r(.22,.87)*pressure
  // The heel goes down first. When lifted it leaves a broken edge and
  // thinner splinters of the same load. Height follows the same outline.
  mark(x,z,w,h,a,value,tint,tilt,1,true)
  const edge=r()<.5?1:-1
  for(let j=0,n=r(2,6);j<n;j++){
   const d=r(-.54,.58)*w,b=edge*r(.24,.87)*h
   mark(x+c*d-s*b,z+s*d+c*b,w*r(.19,.69),h*r(.09,.39),
    a+r(-.16,.16),value,tint,tilt,.95,true)
  }
 }
 // Leave short, irregular groups of scoops on each bank. The field
 // beyond the crest is swept into broad, low wind streaks.
 for(const side of [-1,1]){
  for(let i=0;i<132;i++){
   const x=side*r(.762,1.767),z=r(0,12)
   const a=side*r(-1.24,-.186),w=r(.109,.52)
   flurry(x,z,a,w,w*r(.23,.599),r(-.99,.98))
  }
  for(let i=0;i<51;i++){
   const z=r(0,12),x=side*r(.399,.648)
   flurry(x,z,r(1.27,1.83),r(.23,.737),r(.029,.123),r(-.85,.48))
  }
  for(let i=0;i<66;i++){
   flurry(side*r(1.6,2.92),r(0,12),r(-.514,.43),r(.31,.751),r(.06,.253),r(-.8,.75))
  }
 }
 for(let i=0;i<91;i++){
  const x=r(-.373,.371),z=r(0,12),a=r(-.48,.47)
  const w=r(.079,.41),h=r(.039,.174)
  flurry(x,z,a,w,h,r(-.91,.996))
 }
 // A spade leaves little overlapping broken crust on the lower lip and
 // the centre strip. Each scrape has one ragged, raised edge.
 for(let i=0;i<68;i++){
  const x=i%3?(i%2?1:-1)*r(.681,1.16):r(-.38,.33),z=r(0,12)
  const angle=r(-.43,.51)-.39*x
  const scale=r(.32,1)
  for(let j=0;j<9;j++){
   const u=x+r(-.144,.141)*scale,v=z+r(-.209,.225)*scale
   const w=r(.04,.202)*scale,h=w*r(.16,.47),a=angle+r(-.44,.43)
   mark(u,v,w,h,a,-.31,.21,.52,.89,true)
   mark(u+.011,v+h*.58,w*.928,h*.68,a,.651,.38,-.74,.97,true)
  }
 }
})
