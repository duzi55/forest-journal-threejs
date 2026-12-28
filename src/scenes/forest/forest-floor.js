import {palette} from '../../materials/batches.js'
import {paletteRow} from '../../lighting/light.js'
import {kinds,larchNeedle,strawStart} from './species.js'

const {sin,cos,PI,atan2,floor}=Math
const hay=palette('38322a 5f4d38 82673f 9b804e b1965c c5ae76 dcc78c e8d49b')
function stream(){
 let seed=772531
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

// Fill the last 4 x 4 block without allocating another GPU texture.
// Broad leaves use actual stamps from their crown, including its cut edges.
// The needle sprays contain wood, so draw the detached needles separately.
export function paintDrifts(c,x,y,cell){
 const r=stream(),cols=c.canvas.width/128
 const stamp=document.createElement('canvas')
 stamp.width=stamp.height=128
 const g=stamp.getContext('2d')
 const grey=()=>{const v=54+floor(r()*164);return 'rgb('+v+','+v+','+v+')'}
 function broad(key){
  for(let j=0;j<15;j++){
   const tile=cell(key,floor(r()*16))
   const a=r()*PI*2,d=Math.sqrt(r())*(j<8?30:48),size=16+13*r()
   g.globalCompositeOperation='copy'
   g.drawImage(c.canvas,128*(tile%cols),c.canvas.height-128*(1+floor(tile/cols)),128,128,0,0,128,128)
   g.globalCompositeOperation='source-in'
   g.fillStyle=grey();g.fillRect(0,0,128,128)
   c.save()
   c.translate(d*cos(a),.79*d*sin(a)+4*sin(3*a))
   c.rotate(r()*PI*2)
   c.drawImage(stamp,-size/2,-size/2,size,size)
   c.restore()
  }
 }
 function bundle(key){
  const single=key==='single',pine=key==='black-pine',scale=key==='juniper'
  const count=single?1:pine?53:scale?44:95
  const length=pine?39:key==='larch'?16:scale?15:key==='fir'?25:21
  for(let j=0;j<count;j++){
   const a=2*PI*r(),d=single?0:Math.sqrt(r())*46
   const w=single?1:key==='fir'?.12:scale?.24:.086
   const len=single?100:length*(.66+.65*r())
   c.save()
   c.translate(d*cos(a),.8*d*sin(a));c.rotate(single?0:a+4*r())
   c.scale(len,len);c.fillStyle=grey()
   for(let k=0;k<(pine?2:scale?3:1);k++){
    c.beginPath();c.moveTo(-.49,0)
    c.quadraticCurveTo(-.11,-.7*w,.53,-.06*w)
    c.quadraticCurveTo(-.21,.25*w,-.49,0);c.fill()
    c.translate(-.43,0);c.rotate(scale?.67:.24);c.translate(.43,0)
   }
   c.restore()
  }
 }
 function straw(variant){
  // Curled, broken blades in open fans. Only members of a clump share a foot.
  for(let j=0;j<5;j++){
   const x=(r()-.5)*62,y=(r()-.5)*68
   const tilt=(j===0?PI:(r()-.5)*1.9)+variant*.42
   for(let k=0;k<6;k++){
    c.save();c.translate(x,y);c.rotate(tilt+(k-2.5)*(.18+.25*r()))
    const len=13+24*r(),bend=(r()-.5)*16
    c.fillStyle=grey();c.beginPath();c.moveTo(-3,0)
    c.quadraticCurveTo(len*.54,bend-5,len,bend*.37)
    c.lineTo(len*.66,bend*.51+1);c.lineTo(len*.53,bend*.44+.27)
    c.quadraticCurveTo(len*.19,2,-3,0);c.fill();c.restore()
   }
  }
 }
 for(let i=0;i<16;i++){
  const key=kinds[i]
  c.save();c.translate(x+i%4*128+64,y+(3-floor(i/4))*128+64)
  c.beginPath();c.rect(-62,-62,124,124);c.clip()
  if(i>=strawStart)straw(i-strawStart)
  else if(i===larchNeedle)bundle('single')
  else if(['maple','ginkgo','oak','birch','cherry'].includes(key))broad(key)
  else bundle(key)
  c.restore()
 }
 stamp.width=0
}

// The seeded landing footprint and the animated trajectory share an endpoint.
// Shorter travel for needles. A sheltered hollow can catch material from
// several neighbouring crowns. Do this once, never in the render loop.
export function deposits(seeds,grove,floorY,inBounds,bank){
 const bins=new Map(),radius=2.85,r=stream()
 const bin=(x,z)=>x*1024+z
 const keyAt=(x,z)=>bin(floor(x/radius),floor(z/radius))
 for(const s of seeds){
  const {x,z,owner,level,release,needle}=s
  const a=r()*2*PI,reach=(.28+.89*level)*(release<0?.57:needle?.66:1)
  let dx=reach*(.49+1.04*cos(a)),dz=reach*(.18+1.02*sin(a))
  dx+=.74*(floorY(x-.18,z)-floorY(x+.18,z))
  dz+=.74*(floorY(x,z-.18)-floorY(x,z+.18))
  if(!inBounds(x+dx,z+dz,.036)){
   dx=(grove[owner][1]-x)*.81;dz=(grove[owner][2]-z)*.81
  }
  const u=x+dx,v=z+dz
  s.dx=dx;s.dz=dz;s.land=floorY(u,v)+.033
  s.duration=.121+.072*level+.033*r()
  s.weight=release<0?.63:1
  const id=keyAt(u,v)
  if(!bins.has(id))bins.set(id,[])
  bins.get(id).push(s)
 }
 // Pick a specific source, not a blended colour or an unlimited nearest tree.
 // A compact kernel over the projected crown accounts for canopy size and gaps.
 const matches=[]
 function sample(x,z,roll,deciduousOnly=false){
  const id=keyAt(x,z)
  matches.length=0
  let total=0
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const sources=bins.get(id+bin(i,j))
   if(!sources)continue
   for(const s of sources){
    if(deciduousOnly&&s.release<0)continue
    const d=((s.x+s.dx-x)**2+(s.z+s.dz-z)**2)/(radius*radius)*(s.release<0?3.6:s.needle?2:1)
    if(d>=1)continue
    total+=s.weight*(1-d)**4
    matches.push(s,total)
   }
  }
  // Low density leaves gaps, particularly in the worn middle of the path.
  const target=roll*(bank(x,z)<-.42?1.55*total+4:Math.max(total,2.3))
  for(let i=0;i<matches.length;i+=2)if(matches[i+1]>target)return matches[i]
 }
 return sample
}

export function drifts(seeds,sample,herbs,floorY,inBounds,trail,bank){
 const r=stream(),patches=[],straw=paletteRow(hay)
 function add(x,z,angle,size,s,variant){
  const edge=bank(x,z)
  if(!inBounds(x,z,.04)||edge<-.42||(!s&&edge<.028))return
  const width=size*(.66+.4*r())
  const needle=s && s.release<0
  patches.push({x,y:floorY(x,z)+(edge<0?.036:.048)+r()*.013,z,
   w:width,h:width*(.68+.29*r()),angle,
   slot:s?kinds.indexOf(s.key):strawStart+variant,row:s?s.row:straw,
   tone:(s?.29:.27)+r()*.30,layer:s?needle?2:1:3,
   arrival:s&&!needle?s.release+s.duration:0})
 }
 for(const s of seeds){
  const x=s.x+s.dx,z=s.z+s.dz
  const hollow=floorY(x-.4,z)+floorY(x+.4,z)+floorY(x,z-.4)+floorY(x,z+.4)-4*floorY(x,z)
  if(r()>.62+Math.min(.22,1.7*hollow))continue
  add(x,z,r()*PI*2,.47+.42*r(),s)
 }
 for(const side of [-1,1])for(let k=0;k<108;k++){
  const z=-8.98+(k+r())*.17,x=trail(z)+side*(.55+.69*r())
  const s=sample(x,z,r())
  if(!s)continue
  for(let j=0;j<2;j++)add(x+(r()-.5)*.43,z+(r()-.5)*.56,r()*2*PI,.45+.34*r(),s)
 }
 // Use planted turf roots and the clump's orientation, never the camera or
 // the tangent of the walk. Wind and downhill lean are only local biases.
 for(const mesh of herbs){
  const {anchor,facing}=mesh.geometry.attributes
  for(let i=0;i<anchor.count;i++){
   if(facing.getW(i)>=6)continue
   const x=anchor.getX(i),z=anchor.getZ(i)
   if(i&&x===anchor.getX(i-1)&&z===anchor.getZ(i-1))continue
   const curl=sin(1.47*x+.81*z)+cos(.88*x-1.39*z)
   if(r()>(bank(x,z)<.92?.17:.057)+.041*curl)continue
   const u=facing.getX(i)+.37*sin(1.37*z)+floorY(x-.22,z)-floorY(x+.22,z)
   const v=facing.getY(i)+.45*cos(.87*x)+floorY(x,z-.22)-floorY(x,z+.22)
   add(x,z,-atan2(v,u),.42+r()*.42,null,floor(4*r()))
  }
 }
 return patches
}
