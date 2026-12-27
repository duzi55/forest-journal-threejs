import {texture} from '../../src/materials/batches.js'
import {dryStroke} from '../../src/materials/dry-stroke.js'

// All drawings use local coordinates. The twig grows along +X. Grey is
// variation in the loaded pigment, never a light-facing side of a leaf.
// A tile contains a gesture or a short shoot, not a photograph of a crown.
const shapes={
 maple:`M-62 1 Q-41 -1 -41 -10 L-58 -35 L-33 -29 L-37 -45
  L-18 -35 L-8 -40 L-5 -18 Q4 -48 28 -66 L27 -49 L43 -47
  L26 -27 L20 -14 L44 -21 L43 -13 L81 0 L45 12 L51 23
  L18 15 L37 39 L29 40 L35 63 Q14 55 2 35 L-6 20 L-6 39 L-23 34
  L-43 46 L-39 29 L-61 31 L-43 13 Q-39 4 -62 1Z`,
 ginkgo:`M-84 3 Q-33 -2 -13 -34 L17 -66 Q26 -78 40 -66
  Q60 -63 55 -47 Q74 -46 68 -32 Q78 -22 71 -10
  L61 -5 Q41 -6 23 0 Q44 4 71 5 Q83 22 67 31
  Q68 44 54 46 Q51 61 38 59 Q27 75 14 65 L-13 34 Q-32 9 -83 8Z`,
 oak:`M-78 1 Q-69 -3 -61 -12 C-75 -28 -50 -42 -39 -28
  Q-20 -17 -29 -35 C-42 -60 -11 -68 -5 -43 Q2 -20 11 -39
  C10 -61 43 -55 39 -34 Q31 -18 51 -26 C83 -36 92 12 62 19
  Q24 18 39 32 C53 51 20 65 10 43 Q4 26 -3 42
  C-14 62 -43 54 -34 34 Q-28 20 -49 31 Q-70 32 -60 14 L-78 5Z`,
 apple:`M-77 0 Q-56 -9 -56 -26 C-41 -70 27 -60 51 -26
  Q59 -13 79 -6 Q67 6 55 24 C24 66 -48 59 -57 20 Q-59 7 -77 4Z`,
 birch:`M-78 -3 Q-46 -14 -51 -40 L-26 -48 L-5 -46 L9 -49 L23 -35
  L26 -38 L47 -22 L49 -25 L59 -12 L84 -2 L59 8 L45 24 L37 21
  L17 42 L10 37 L-2 48 L-31 48 L-39 37 L-50 34 Q-52 12 -78 3Z`,
 cherry:`M-84 4 Q-54 -28 -19 -34 L-7 -30 L1 -36 Q44 -31 58 -15
  L85 -7 Q66 2 42 23 L41 18 Q8 37 -7 33 L-19 29 Q-43 29 -84 4Z`,
 honey:`M-78 3 Q-26 -41 31 -54 C84 -60 88 -9 65 19
  Q43 63 -16 42 Q-53 32 -78 3Z`,
 silver:`M-75 0 L-48 -32 Q-24 -58 4 -43 L31 -36 L27 -30
  Q53 -17 82 3 L46 17 L48 22 L17 31 L18 37 Q-45 55 -51 15Z`
}
const {cos,sin,floor,hypot,PI}=Math
const grey=f=>'rgb('+Array(3).fill(Math.round(255*f)).join(',')+')'

// Real negative space at a notch, not a dark line across a solid disc.
// Short marks stay inside the leaf and share the original dry brush.
function broad(c,path,stroke,r,key,tile){
 const swing=r(-.22,.22)
 function leaf(x,y,angle,scale,squash,tone){
  c.save()
  c.translate(x,y);c.rotate(swing+angle)
  c.transform(scale,r(-.11,.11)*scale,r(-.077,.093)*scale,squash*scale,0,0)
  c.fillStyle=grey(tone);c.strokeStyle=c.fillStyle
  c.lineWidth=4;c.lineJoin='round';c.globalAlpha=.29;c.stroke(path)
  c.globalAlpha=1;c.fill(path);c.clip(path)
  for(let j=0;j<8;j++){
   const a=r(-.44,.47),z=r(-38,37)
   stroke(r(-42,52),z,r(36,115),r(7,28),a,grey(tone+r(-.19,.19)),r(.4,.89))
  }
  if(key==='ginkgo'||key==='maple'){
   // Forked ribs fan out from the base. Vary the brush load across
   // the fan, never from a fixed up or left direction.
   const n=key==='maple'?5:7,spread=key==='maple'?1.2:.57
   for(let j=0;j<n;j++){
    const a=spread*(j*2/(n-1)-1)+r(-.045,.045)
    const length=r(31,54)
    stroke(-39+cos(a)*length,sin(a)*length,2*length,r(2,8),a,grey(r(.28,.77)),.66)
   }
  }else if(tile%3!==2){
   stroke(-10,1,100,r(2,6),r(-.076,.078),grey(r(.38,.7)),.46)
  }
  if(key==='birch'||key==='oak'||key==='apple'||key==='cherry'){
   for(const k of [-1,1])for(let i=0;i<3;i++){
    stroke(i*26-32,k*12,41-3*i,r(1,4),k*.73,grey(load+r(-.18,.19)),.68)
   }
  }
  c.restore()
 }
 const tilt=(tile%2?1:-1)
 const load=r(.43,.6)
 if(key==='maple'){
  // A palm at the end of a twig, occasionally with a second, turned leaf.
  if(tile%3!==1)leaf(-34,24*tilt,2*tilt,.51,.91,load-.079)
  leaf(8,-7*tilt,-.17*tilt,r(.79,.92),r(.83,1.06),load)
 }else if(key==='ginkgo'){
  // Paired fans on a short spur.
  leaf(-25,19*tilt,1.96*tilt,.66,.87,load-.055)
  leaf(9,-8*tilt,-.28*tilt,r(.79,.9),1.06,load+.03)
 }else if(key==='oak'){
  leaf(-16,-24*tilt,-1.67*tilt,.6,.93,load-.085)
  leaf(1,4*tilt,.18*tilt,r(.88,1),r(.76,1.04),load+.025)
 }else if(key==='apple'||key==='honey'){
  const n=key==='apple'?3:5
  for(let k=0;k<n;k++){
   const a=k*2*PI/n+.12*tilt
   leaf(29*cos(a),28*sin(a),a,r(.48,.66),r(.75,1.04),load+r(-.104,.085))
  }
  if(key==='honey'&&tile%2===0)leaf(8,0,-.41,.49,.96,load+.14)
 }else if(key==='cherry'){
  // Alternating leaves with long, unequal, swept tips.
  leaf(-24,-24*tilt,-2.07*tilt,.67,1.12,load-.1)
  leaf(-10,27*tilt,1.33*tilt,.65,1.03,load-.018)
  leaf(24,0,-.27*tilt,.757,1.19,load+.072)
 }else if(key==='silver'){
  leaf(-38,-13,1.29,.62,.92,load-.12)
  leaf(20,-13,.65,.77,1.07,load+.026)
  leaf(3,32,1.21,.64,1,load)
 }else{
  leaf(-25,-19,2.3,.73,1,load-.058)
  leaf(23,18,.94,.84,r(.91,1.08),load+.024)
 }
}

// Axes, joints and needle groups are drawn together. The loaded middle of
// a stroke carries its mass, with only a few extensions past the contour.
function evergreen(c,stroke,r,key,tile){
 const side=tile%2?1:-1
 c.scale(1,side)
 c.rotate(r(-.11,.11))
 const load=r(.466,.566)
 function brush(x,y,tx,ty,width,bend=0,tone=load,round=.12){
  c.save();c.translate(x,y);c.rotate(Math.atan2(ty-y,tx-x))
  const d=hypot(tx-x,ty-y)
  c.beginPath()
  c.moveTo(0,.15*width)
  c.quadraticCurveTo(.45*d,bend+width,d-round*width,round*width)
  c.quadraticCurveTo(d+round*width,0,d-round*width,-round*width)
  c.quadraticCurveTo(.38*d,bend-width,0,-.12*width)
  c.closePath()
  c.fillStyle=grey(tone);c.fill()
  c.clip()
  stroke(.61*d,bend*.42,d*.79,width*r(.24,.61),r(-.12,.1),grey(tone+r(-.19,.19)),.89)
  c.restore()
 }
 function tuft(x,y,angle,length,width,spread,count,curve=0,value=load){
  brush(x,y,x+length*.78*cos(angle),y+length*.78*sin(angle),width*1.48,curve,value)
  for(let j=0;j<count;j++){
   const t=2*j/(count-1)-1,a=angle+spread*(t+r(-.11,.11))
   const d=length*r(.74,1)*(1-.13*t*t)
   brush(x,y,x+d*cos(a),y+d*sin(a),width*r(.49,.95),curve+r(-.1,.1)*d,value+r(-.13,.14))
  }
 }
 function midrib(x0,y0,x1,y1,bend=0){
  brush(x0,y0,x1,y1,8,bend,load-.12,.21)
 }
 if(key==='windswept-pine'){
  // Flattened shelves of overlapping brush loads, cut by slits of sky.
  // Group the tips along the grain and leave the underside open.
  midrib(-77,19,72,-2,-9)
  brush(-69,12,49,-9,51,-8,load-.07,.26)
  brush(-34,17,65,14,44,-15,load-.02,.29)
  for(const [x,y,a,d,w] of [[-54,16,-2,57,19],[-45,8,-1.05,65,22],
   [-23,-6,-.57,66,27],[4,3,-.46,73,23],[23,11,-.07,59,17],
   [-61,15,.41,67,16],[-11,17,.4,66,16]]){
   const skew=a+r(-.19,.19)
   const length=d*r(.72,1)
   brush(x,y,x+length*cos(skew),y+length*sin(skew),w*r(.87,1.48),r(-9,9),load+r(-.08,.11),.33)
   stroke(x+length*.56*cos(skew),y+length*.56*sin(skew),length*.76,w*.51,skew,grey(load+r(-.11,.14)),.7)
  }
  // Leave a few bent needles on the exposed side of the pad. They
  // share a direction and attach to the wash instead of forming fringe.
  tuft(11,-6,r(-.56,-.29),72,8,.27,5,-6,load+.05)
  tuft(-36,10,r(-1.86,-1.39),46,9,.37,4,4,load-.04)
  if(tile%3!==1)tuft(12,9,r(.08,.43),67,6,.29,4,-8,load+.025)
  if(tile%4===2)tuft(-16,8,-2.91,64,6,.21,3,-4,load+.02)
 }else if(key==='black-pine'){
  // A crooked twig with paired black-pine needles. Begin with the linked
  // mass of pigment. Let only a few curved tips escape the loaded brush.
  midrib(-80,31,58,-14,-15)
  brush(-74,28,52,-17,31,-18,load-.074,.29)
  brush(-42,19,53,20,28,-25,load-.01,.32)
  const bud=(x,y,a,d,b)=>{
   const aim=a+r(-.31,.28),length=d*r(.72,1)
   const t=load+r(-.093,.11)
   for(let j=-1;j<=1;j++){
    const theta=aim+j*.34+r(-.1,.1),h=length*r(.7,.95)
    brush(x,y,x+cos(theta)*h,y+sin(theta)*h,r(12,21),b+r(-7,6),t+r(-.105,.105),.23)
   }
   for(let k=0;k<=1+tile%3;k++){
    const theta=aim+r(-.63,.68),h=length*r(.93,1.18)
    for(const s of [-1,1]){
     const angle=theta+s*r(.03,.095),l=h*r(.82,1)
     brush(x,y,x+cos(angle)*l,y+sin(angle)*l,r(3,6),b+r(-2,3),t+r(-.19,.18),.12)
    }
   }
  }
  bud(-41,15,-1.98,64,-6);bud(-14,5,-1.27,79,-16)
  if(tile%4!==3)bud(16,-10,-.59,68,9)
  bud(15,2,.26,69,13)
  if(tile%3!==0)bud(-40,13,.77,51,-7)
 }else if(key==='larch'){
  // Soft, short rosettes hang at intervals on a fine arching spur.
  midrib(-84,-6,71,14,-20)
  for(const [x,y,size] of [[-44,-9,42],[-8,0,54],[41,8,43]]){
   const gap=r(0,PI)
   for(let j=0;j<13;j++){
    const a=gap+j*2.4,d=r(.62,1.13)*size
    brush(x,y,x+d*cos(a),y+d*sin(a),r(5,12),-3,load+r(-.19,.15))
   }
  }
 }else if(key==='juniper'){
  // Flat scales overlap in oppositely placed pairs on forked stems.
  for(const [x,y,a,d] of [[-33,4,-1.16,78],[-21,-4,.94,76],[-70,0,-.04,151]]){
   midrib(x,y,x+d*cos(a),y+d*sin(a))
   for(let j=0;j<=7;j++){
    const t=j*.102,u=x+t*d*cos(a),v=y+t*d*sin(a)
    for(const k of [-1,1]){
     const b=a+k*(.77-.5*t),l=Math.min((1-t)*d,r(27,48))
     brush(u,v,u+l*cos(b),v+l*sin(b),r(11,21),k*3,load+r(-.096,.096),.28)
    }
   }
  }
 }else if(key==='spruce'){
  // Hanging secondary branchlets below a long, slightly upturned axis.
  midrib(-81,-36,79,-12,21)
  for(let j=0;j<6;j++){
   const t=j/6,x=-64+t*140,y=-28+20*t+13*sin(t*PI)
   tuft(x,y,1.36-.66*t,r(60,93)*(1-.47*t),14,.39,5,-10)
   brush(x,y,x+r(18,42),y-r(12,43),r(7,17),6,load+r(-.11,.13))
  }
  tuft(35,-6,-.31,51,10,.52,5,4)
 }else if(key==='blue-spruce'){
  // Short stiff awls surround the central stem in offset whorls.
  midrib(-78,0,68,0)
  for(let j=0;j<4;j++){
   const x=-51+j*32
   tuft(x,r(-10,9),r(-.16,.19),r(55,81)-j*5,18,1.8-j*.27,9,-2,load+r(-.11,.09))
  }
 }else if(key==='fir'||key==='redwood'||key==='mist-fir'){
  const giant=key==='redwood',mist=key==='mist-fir'
  const count=giant?11:mist?6:9
  const bend=giant?r(-27,25):r(-9,9)
  midrib(-85,0,82,0,bend)
  if(giant)brush(-74,0,79,0,76,bend,load-.027)
  // Redwood fronds narrow into a tip. Fir needles convene in two rows.
  // The mist fir keeps longer, separate, lifted fingers of foliage.
  for(const k of [-1,1])for(let j=0;j<count;j++){
   const t=(j+r(-.11,.39))/count,x=-67+138*t,y=bend*2*t*(1-t)
   const height=giant?73-56*t:mist?61-17*t:52-15*t
   const w=giant?29:mist?19:21
   const reach=giant?24:mist?44:19
   const tip=Math.min(83,x+r(.6,1.21)*reach)
   brush(x,y,tip,y+k*height*r(.76,1.16),w*r(.67,1.18),k*(mist?-15:3),
    load+r(-.115,.113),giant?.11:mist?.14:.33)
  }
  brush(36,0,86,2,18,0,load+.07,.2)
 }else if(key==='pine'){
  midrib(-71,19,63,-13)
  tuft(-41,10,-1.51,64,18,1.03,9,7)
  tuft(-22,9,.83,63,13,.91,9,-4,load-.045)
  tuft(5,-7,-.22,79,17,.85,11,9,load+.06)
 }else if(key==='sun-pine'){
  brush(-70,-1,74,-17,29,-8,load-.02)
  tuft(-46,2,-.2,67,16,1.27,10,-5,load-.031)
  tuft(-4,-3,.07,64,15,1.26,11,4,load+.018)
  // The terminal bud interrupts the silhouette of each fork.
  for(const [x,y,a,d] of [[-38,5,-1.85,66],[-15,9,.91,74],[-53,5,-.23,131]]){
   const u=x+d*.56*cos(a),v=y+d*.56*sin(a)
   midrib(x,y,u,v)
   tuft(u,v,a,51,18,1.31,10,0)
   brush(u,v,x+d*cos(a),y+d*sin(a),18,0,load+.185,.36)
  }
 }else if(key==='longleaf'){
  midrib(-78,5,76,0,-21)
  for(let j=0;j<6;j++){
   const t=j/6,x=-56+120*t,y=-9*sin(PI*t)
   for(const k of [-1,1]){
    const hx=Math.min(85,x+r(30,61))
    brush(x,y,hx,y+k*r(41,68)*(1.15-.6*t),r(10,21),-k*28,load+r(-.14,.12),.049)
   }
  }
 }else throw Error('未登记的树种叶形 '+key)
}

export function leafBrush(key){
 // Separate stream per tile. Adding a vein must never move another twig,
 // change a variant in the next tile or advance the scene random sequence.
 const tex=texture(768,c=>{
  for(let i=0;i<16;i++){
   let seed=43289+17311*i
   const rand=(a=0,b=1)=>a+(b-a)*((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
   // Move individual control points, so two impressions never repeat
   // the exact fan notches, oak lobes or lengths of the maple fingers.
   const path=shapes[key]&&new Path2D(shapes[key].replace(/-?\d+/g,v=>+v+rand(-2.8,2.8)))
   const stroke=dryStroke(c,0,0,1,2,rand)
   c.save()
   c.translate(192*(i%4+.5),192*(floor(i/4)+.5))
   c.beginPath();c.rect(-91,-91,182,182);c.clip()
   if(path)broad(c,path,stroke,rand,key,i)
   else evergreen(c,stroke,rand,key,i)
   c.restore()
  }
 },'foliage/'+key)
 tex.premultiplyAlpha=true
 return tex
}

// Orthographic inspection has no atmospheric haze. Use the brush shader's
// close-up path so the dry strokes and veins still read at arm's length.
export function finishLeaves(mesh){
 mesh.material.defines.GRADED_SPRAYS=1
 mesh.material.uniforms.sprayScale={value:1}
}
