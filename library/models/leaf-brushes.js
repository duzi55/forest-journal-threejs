import {texture} from '../../src/materials/batches.js'
import {dryStroke} from '../../src/materials/dry-stroke.js'

// All drawings use local coordinates. The twig grows along +X. Grey is
// variation in the loaded pigment, never a light-facing side of a leaf.
// A tile contains a gesture or a short shoot, not a photograph of a crown.
// Each family keeps its outline even on the broadest strokes. The lobes
// and notches are cuts in the silhouette, so they survive a change of sun.
const shapes={
 maple:`M-76 2 Q-49 0 -42 -10 L-58 -34 L-31 -30 L-27 -43
  L-5 -24 Q1 -46 29 -65 L26 -45 L39 -45 L24 -17
  L46 -22 L44 -13 L81 -2 L44 14 L50 23 L19 16
  L38 42 L30 41 L33 63 Q8 54 -5 22 L-12 39 L-38 45
  L-34 32 L-59 33 L-41 12 Q-43 5 -76 4Z`,
 ginkgo:`M-84 3 Q-36 0 -8 -38 L20 -69 Q43 -80 62 -49
  Q78 -30 70 -13 Q50 -6 14 0 Q43 3 72 12 Q76 45 41 62
  Q20 78 6 59 L-17 30 Q-43 9 -84 8Z`,
 oak:`M-83 1 L-58 -7 C-80 -44 -46 -54 -31 -30 Q-13 -15 -21 -40
  C-29 -72 18 -65 13 -36 Q8 -14 33 -29 C93 -64 99 45 46 28
  Q18 12 25 39 C31 63 -19 68 -18 37 Q-14 15 -35 33
  C-56 51 -75 28 -57 10Z`,
 birch:`M-73 4 Q-69 -58 -12 -52 Q21 -50 36 -28 L31 -22 Q55 -5 72 3
  L27 30 L28 34 Q-50 75 -73 4Z`,
 cherry:`M-80 5 C-60 -37 -12 -45 27 -25 Q46 -15 76 -16 Q52 -1 37 13 C-4 41 -49 40 -80 5Z`,
 apple:`M-76 2 Q-52 -62 -2 -56 Q42 -53 69 -13 L82 0
  Q39 55 3 58 Q-55 62 -76 2Z`,
 honey:`M-82 1 Q-30 -9 -1 -39 C63 -95 102 5 52 40 Q27 59 -9 34
  Q-49 5 -82 5Z`,
 silver:`M-74 -2 Q-34 -55 -1 -39 L30 -26 L24 -20 L82 6
  L13 34 Q-41 53 -74 -2Z`
}
const {cos,sin,floor,hypot,PI}=Math
const grey=f=>'rgb('+Array(3).fill(Math.round(255*f)).join(',')+')'

// Eleven washes, three broken strokes and two accents per sheet.
// Choose by tile, never by frame or viewing distance.
function broad(c,path,stroke,r,key,tile){
 const swing=r(-.21,.21),tilt=tile%2?1:-1,load=r(.46,.59)
 const wash=tile<11,accent=tile>=14
 function leaf(x,y,angle,scale,squash,tone){
  c.save()
  c.translate(x,y);c.rotate(swing+angle)
  c.transform(scale,r(-.12,.12)*scale,r(-.08,.1)*scale,squash*scale,0,0)
  c.fillStyle=grey(tone);c.strokeStyle=c.fillStyle
  c.lineWidth=wash?8:3;c.lineJoin='round';c.globalAlpha=.56;c.stroke(path)
  c.globalAlpha=1;c.fill(path)
  if(key==='birch'||key==='cherry'||key==='ginkgo'){
   // Lift a few bristles at the edge of the wet pigment. Their positions
   // follow the species contour and never depend on the camera or sun.
   for(let j=0;j<9;j++){
    const a=j*2.4,d=r(4,11)
    c.save()
    c.translate(cos(a)*d,sin(a)*d)
    c.globalAlpha=r(.49,.84)
    c.beginPath()
    c.ellipse(cos(a)*49,sin(a)*42,42,11,a+r(-.47,.47),0,PI*2)
    c.clip();c.fill(path);c.restore()
   }
  }
  c.clip(path)
  for(let j=0;j<(wash?2:4);j++){
   stroke(r(-27,34),r(-32,32),r(62,123),r(15,38),r(-.4,.4),grey(tone+r(-.15,.15)),.72)
  }
  if(accent){
   const fan=key==='maple'||key==='ginkgo'
   const spread=key==='maple'?1.12:.47
   for(let j=fan?-1:0;j<=(fan?1:0);j++){
    const a=spread*j+r(-.05,.05)
    stroke(-35+cos(a)*42,sin(a)*42,84,r(4,8),a,grey(tone+r(.09,.18)),.65)
   }
  }
  c.restore()
 }
 if(key==='maple'){
  // Broad palm with a smaller, offset side leaf. Stagger the points.
  leaf(-29,12*tilt,2.18*tilt,.59,.92,load-.039)
  if(!wash)leaf(-21,-26*tilt,-1.38*tilt,.49,.98,load-.015)
  leaf(13,-5*tilt,-.18*tilt,r(.78,.9),r(.93,1.09),load)
 }else if(key==='ginkgo'){
  // Two fans share a narrow base, with a clear notch at the rim.
  leaf(-11,23*tilt,.98*tilt,.64,.82,load-.045)
  if(!wash)leaf(-23,-16*tilt,-1.22*tilt,.54,.87,load-.015)
  leaf(10,-9*tilt,-.24*tilt,r(.78,.88),r(.94,1.08),load+.023)
 }else if(key==='oak'){
  // Short overlapping lobes keep a rounded edge even on solitary tips.
  if(!wash)leaf(-21,21*tilt,-2.14*tilt,.59,.91,load-.038)
  leaf(-20,-13*tilt,2.67*tilt,.63,.9,load-.026)
  leaf(16,5*tilt,.24*tilt,r(.78,.89),r(.95,1.08),load+.012)
 }else if(key==='apple'){
  // A plump, almost round terminal leaf and a smaller turned one.
  leaf(-27,13*tilt,2.31*tilt,.64,.91,load-.046)
  if(!wash)leaf(-18,-28*tilt,-1.46*tilt,.53,.94,load-.02)
  leaf(17,-4*tilt,-.24*tilt,r(.77,.87),1.21,load)
 }else if(key==='honey'){
  const n=wash?3:5
  for(let k=0;k<n;k++){
   const a=k*2*PI/n+.14*tilt
   leaf(26*cos(a),26*sin(a),a,r(.62,.75),r(.94,1.15),load+r(-.065,.056))
  }
 }else if(key==='cherry'){
  // Keep pointed blades close to the shoot, in one sweep.
  leaf(-23,-13*tilt,-2.23*tilt,.61,1.26,load-.032)
  leaf(-10,20*tilt,2.18*tilt,.59,1.29,load-.016)
  if(!wash)leaf(15,-24*tilt,-.88*tilt,.59,1.14,load)
  leaf(17,5*tilt,-.19*tilt,.72,1.25,load+.021)
 }else if(key==='silver'){
  // A loose, pendant chain of small leaves along an oblique shoot.
  leaf(-41,-20,1.31,.56,.82,load-.051)
  leaf(23,-17,.58,.74,.94,load+.029)
  leaf(9,36,1.04,.6,.91,load)
 }else{
  // The rounded shoulders overlap. Only a few short points hang free.
  leaf(-34,23*tilt,1.82*tilt,.52,1.06,load-.063)
  leaf(9,-27*tilt,-.58*tilt,.67,.98,load+.04)
  if(!wash)leaf(38,15*tilt,.83*tilt,.56,.91,load+.015)
  leaf(-9,5*tilt,1.23*tilt,r(.68,.81),r(.91,1.07),load)
 }
}

// Axes, joints and needle groups are drawn together. The loaded middle of
// a stroke carries its mass, with only a few extensions past the contour.
function evergreen(c,stroke,r,key,tile){
 const side=tile%2?1:-1
 const wash=tile<11,accent=tile>=14
 c.scale(1,key==='spruce'||key==='black-pine'||key==='windswept-pine'?1:side)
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
  if(key==='longleaf'||!wash||width>23){
   const grain=key==='longleaf'?.19:wash?.082:.135
   stroke(.61*d,bend*.42,d*.79,width*r(.24,.61),r(-.12,.1),grey(tone+r(-grain,grain)),.89)
  }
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
  // A low cloud of ink pressed sideways along a pine bough. Scallop
  // its crown in unequal steps, leaving a long notch under the tip.
  const a=r(-15,11),b=r(-12,9),dip=r(6,22)
  c.transform(r(.91,1.01),r(-.09,.09),r(-.11,.11),r(.84,1.05),0,0)
  if(wash){
   const mass=new Path2D(`M-80 17 Q-82 -3 -65 -5 Q-58 ${-32+a} -37 ${-28+a}
    Q-26 ${-56+b} 4 ${-45+b} L20 -30 Q47 ${-40+a} 53 -17
    Q77 -18 82 -4 L61 8 L${29+a} ${dip} L51 26 Q35 36 0 31
    L-18 41 Q-42 42 -56 27 Z`)
   c.fillStyle=grey(load-.039)
   c.fill(mass)
   c.save();c.clip()
   for(let i=0;i<6;i++)stroke(r(-45,42),r(-34,32),r(50,112),r(14,35),
    r(-.41,.04),grey(load+r(-.14,.093)),r(.48,.91))
   c.restore()
   stroke(-13,21,100,17,r(-.16,.04),grey(load-.073),.88)
  }else{
   midrib(-76,29,53,1,-8)
   brush(-61,24,53,-13,35,-13,load-.055,.42)
  }
  // Two or three short fans suggest bundled needles. Keep the
  // paired split on the smallest accents, away from the main silhouette.
  for(const [x,y,d] of [[-57,12,51],[-12,7,64],[24,6,49]]){
   const u=r(-.94,-.54),len=d*r(.79,1.12)
   brush(x,y,x+len*cos(u),y+len*sin(u),wash?29:21,-9,load+r(-.08,.076),.37)
   if(accent)tuft(x,y,u+.15,len*1.16,8,.34,3,-4,load+.036)
   else if(wash)brush(x,y,x+len*.87,y-len*.33,13,-5,load+.048,.18)
  }
 }else if(key==='black-pine'){
  // Pairs of splayed, bent needles emerge from one dark elbow.
  midrib(-80,42,1,10,-9)
  brush(-67,34,48,-15,41,-20,load-.064,.22)
  for(const a of [-1.97,-1.06,-.35,.44]){
   const aim=a+r(-.19,.19),d=r(62,86),bend=r(-19,15)
   for(const s of [-1,1]){
    const b=aim+s*.146
    brush(-7,10,-7+cos(b)*d,10+sin(b)*d,r(15,22),bend,load+r(-.085,.09))
    if(!wash)brush(-7,10,-7+cos(b+.13)*d*1.13,10+sin(b+.13)*d*1.13,5,bend+4,load+.093)
   }
  }
 }else if(key==='larch'){
  // Whorls on a fine arch. The gaps between them are part of the shape.
  midrib(-82,-8,76,12,-19)
  for(const [x,y,size] of [[-54,-10,34],[0,0,50],[54,10,32]]){
   const gap=r(0,PI),n=wash?6:9
   for(let j=0;j<n;j++){
    const a=gap+j*2*PI/n,d=r(.67,1.11)*size
    brush(x,y,x+d*cos(a),y+d*sin(a),r(11,19),-4,load+r(-.092,.092),.22)
   }
  }
 }else if(key==='juniper'){
  // Three flat forks clothed in blunt overlapping scales.
  for(const [x,y,a,d] of [[-39,4,-1.15,68],[-20,-4,1.07,67],[-76,0,-.07,145]]){
   brush(x,y,x+d*cos(a),y+d*sin(a),39,2,load-.045,.37)
   const n=wash?3:5
   for(let j=0;j<n;j++){
    const t=.69*j/n,u=x+t*d*cos(a),v=y+t*d*sin(a)
    for(const k of [-1,1]){
     const b=a+k*(.74-.45*t),l=Math.min((1-t)*d,r(31,47))
     brush(u,v,u+l*cos(b),v+l*sin(b),r(16,24),k*4,load+r(-.065,.065),.34)
    }
   }
  }
 }else if(key==='spruce'){
  // Long combs below an arched branch. Canvas Y increases downwards.
  const bend=r(9,39),n=tile%3===0?4:3
  brush(-81,-48,78,-31,25,bend,load-.015)
  for(let j=0;j<n;j++){
   const t=(j+r(.03,.32))/n,x=-69+t*151,y=-48+17*t+2*bend*t*(1-t)
   tuft(x,y,1.51-.47*t+r(-.17,.16),r(84,128)*(1-.44*t),22,.32,wash?2:4,-15,load+r(-.06,.06))
  }
  tuft(31,-28,r(-.48,-.08),53,18,.46,3,4)
 }else if(key==='blue-spruce'){
  // Spiky, compact whorls turn around the axis, unlike hanging spruce.
  midrib(-78,0,68,0)
  for(let j=0;j<3;j++){
   tuft(-47+j*41,r(-9,9),r(-.17,.17),r(64,80)-j*10,26,1.91-j*.29,wash?5:8,-2,load+r(-.09,.075))
  }
 }else if(key==='fir'){
  // A level, parallel comb with rounded ends.
  midrib(-85,0,80,0)
  const n=wash?5:8
  for(const k of [-1,1])for(let j=0;j<n;j++){
   const x=-70+142*j/n+r(-3,4)
   brush(x,0,x+r(7,19),k*r(23,34),wash?26:16,k*3,load+r(-.068,.066),.39)
  }
  brush(34,0,84,0,17,0,load+.035,.38)
 }else if(key==='redwood'){
  // A long, solid taper with a few short, swept-back sidelets.
  const bend=r(-27,25)
  brush(-81,0,88,0,49,bend,load-.036)
  for(const k of [-1,1])for(let j=0;j<(wash?4:6);j++){
   const t=j/(wash?4:6),x=-71+102*t,y=bend*2*t*(1-t)
   brush(x,y,x+48-13*t,y+k*(1-t)*r(58,82),27-14*t,k*8,load+r(-.062,.071))
  }
 }else if(key==='mist-fir'){
  // Sparse rising fingers, with open sky between opposing pairs.
  midrib(-84,0,78,-6,-7)
  for(const k of [-1,1])for(let j=0;j<3;j++){
   const x=-70+j*46+k*6
   brush(x,-5,x+r(38,58),-5+k*r(46,77),r(21,29),-k*23,load+r(-.082,.078))
   if(!wash)brush(x,-5,x+19,-4+k*r(34,52),10,-k*13,load+.07)
  }
 }else if(key==='pine'){
  midrib(-71,19,63,-13)
  const n=wash?3:6
  tuft(-41,10,-1.51,73,25,1,n,15)
  tuft(-22,9,.83,69,21,.91,n,-15,load-.045)
  tuft(5,-7,-.22,82,27,.85,n+1,14,load+.06)
 }else if(key==='sun-pine'){
  brush(-74,1,74,-9,38,-6,load-.041)
  for(const [x,y,a,d] of [[-33,5,-1.76,74],[-15,9,.99,73],[-41,4,-.18,126]]){
   const u=x+d*.5*cos(a),v=y+d*.5*sin(a)
   midrib(x,y,u,v)
   tuft(u,v,a,47,23,1.36,wash?4:7,0)
   brush(u,v,x+d*cos(a),y+d*sin(a),22,0,load+.148,.39)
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
