import {palette} from '../../materials/batches.js'
import {paletteRow} from '../../lighting/light.js'
import {evergreenTree} from '../../../library/growth/phenology.js'

const {sin,cos,PI}=Math
const groups=['maple','birch','ginkgo','oak','cherry','larch','needle','straw']
const ember=palette('41252e 762f27 9b3b21 b94e21 d46022 ec8c2b f6ac41 f7cf72')
const amber=palette('4c2d28 82411e a8591a c7811f e49b28 f5be42 f7d961 ffe7a3')
const rust=palette('35242c 552f28 733529 94412b b85831 d4773f e69954 f5c67a')
const umber=palette('2c2425 412a23 5a3925 745032 94623d b7804b cf9c5d e1b876')
const hay=palette('40352b 665132 88663a a58045 b59854 d1b468 e2ce87 f8e6a3')
const pigments=[ember,amber,amber,umber,rust,amber,umber,hay]
const outlines={
 maple:'M0 9L-1 5 -7 5 -6 2 -11 -2 -6 -2 -7 -7 -2 -4 0 -11 3 -5 7 -7 6 -2 10 -3 6 4 1 5Z',
 ginkgo:'M0 9Q-1 5 -10 -3Q-6 -10 -1 -9L0 -5 1 -9Q8 -8 10 -3Q2 2 0 9',
 oak:'M0 10Q-1 7 -4 7Q-8 6 -4 3Q-11 1 -5 -2Q-9 -7 -3 -6Q0 -14 3 -6Q9 -6 5 -2Q10 0 5 3Q7 6 1 7Z',
 birch:'M0 8L-5 3 -6 -2 0 -9 4 -5 6 1 3 6Z',
 cherry:'M0 9Q-10 0 0 -10Q9 -1 0 9',
 straw:'M-22 5Q-4 -6 22 -2Q0 -1 -22 8',
 needle:'M-14 4L-5 0 16 -3 1 1 -3 1Z',
 larch:'M-10 3L1 -1 11 -2 -4 2Z'
}
function stream(){
 let seed=772531
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// Two torn-edged clusters per family in the spare 4 x 4 atlas block.
// Grey is a value within the local leaf palette. No light is baked here.
export function paintDrifts(c,x,y){
 const r=stream()
 for(let i=0;i<16;i++){
  const key=groups[i>>1],thin=i>=10,straw=key==='straw',twig=thin&&!straw
  const form=new Path2D(outlines[key])
  c.save()
  // Slot zero is the bottom-left cell in texture space.
  c.translate(x+i%4*128+64,y+(3-Math.floor(i/4))*128+64)
  c.beginPath();c.rect(-62,-62,124,124);c.clip()
  const count=twig?112:straw?40:30
  for(let j=0;j<count;j++){
   const a=r()*PI*2,d=Math.sqrt(r())*(j<count*.53?33:49)
   const u=cos(a)*d,v=sin(a)*d*(i%2?.79:.95)+5*sin(u*.09+i)
   const scale=(.62+.56*r())*(key==='birch'?.82:1)
   c.save();c.translate(u,v)
   c.rotate(straw?.84*(r()-.5)+.38*sin(u*.1):a+4*r())
   c.scale(scale,scale*(.62+.53*r()))
   const grey=Math.floor(41+r()*157+(j/count-.46)*65)
   c.fillStyle='rgb('+grey+','+grey+','+grey+')'
   c.fill(form)
   if(!thin&&r()<.71){
    c.fillStyle='rgba(255,255,255,.27)'
    c.beginPath();c.moveTo(0,8);c.lineTo(2,2);c.lineTo(0,-5);c.fill()
   }
   c.restore()
  }
  c.restore()
 }
}

// Sloping leaf banks, sheaves of last year's grass and finer needle duff.
// Generate only the fixed transforms. Seasonal coverage is one uniform.
export function drifts(grove,floorY,inBounds,trail,bank){
 const r=stream(),patches=[],rows=pigments.map(paletteRow)
 const sources=grove.filter(row=>!evergreenTree(row[5].foliage))
 const nearest=(x,z)=>{
  let best=Infinity,owner
  for(const row of sources){
   const d=((x-row[1])**2+(z-row[2])**2)/row[4]
   if(d<best){best=d;owner=row}
  }
  return owner[5].foliage
 }
 function scatter(x,z,key,size,angle,n){
  const family=groups.indexOf(key)
  for(let j=0;j<n;j++){
   const u=x+(r()-.5)*size,v=z+(r()-.5)*size
   if(!inBounds(u,v,.044))continue
   const edge=bank(u,v)
   if((edge<-.51&&r()>.08)||(family>=6&&edge<-.09))continue
   const width=size*(.55+.52*r())*(edge<-.32?.56:1)
   const h=width*(.54+.34*r())
   const lift=(edge<0?.035:.052)+r()*.013
   patches.push({x:u,y:floorY(u,v)+lift,z:v,w:width,h,angle:angle+(r()-.5)*1.56,
    slot:family*2+(r()<.5?1:0),row:rows[family],tone:(family===0||family===4?.38:.29)+r()*.34,
    layer:key==='straw'?3:key==='needle'?2:1})
  }
 }
 for(const [,x,z,,radius,{foliage}] of grove){
  const key=evergreenTree(foliage)?'needle':foliage
  for(let j=0;j<12;j++){
   const a=2*PI*r(),dist=radius*(.32+.98*r())
   const u=x+cos(a)*dist+.28,v=z+sin(a)*dist
   scatter(u,v,key,.59+r()*.33,-a,3)
  }
 }
 // Longer streaks at the two verges. Worn centre remains readable.
 for(const side of [-1,1])for(let k=0;k<52;k++){
  const z=-8.97+k*.35+(r()-.5)*.32
  const x=trail(z)+side*(.57+.54*r()+.19*sin(z*2.4+side))
  const a=-Math.atan2(.44,trail(z+.22)-trail(z-.22))
  if(r()>.15)scatter(x,z,nearest(x,z),.57+.36*r(),a,4)
  scatter(x+.5*side,z,'straw',.61+.31*r(),a,3)
 }
 for(let i=0;i<234;i++){
  const x=24*(r()-.5),z=18*(r()-.5)
  if(bank(x,z)>.23)scatter(x,z,'straw',.68+.43*r(),sin(x+z),3)
 }
 return patches
}
