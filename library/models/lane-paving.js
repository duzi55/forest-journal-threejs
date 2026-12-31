// Pale limestone setts. Both courses meet the same narrow runnel, but
// the cross joints on one bank do not continue through the other.
import * as T from 'three'
import {paint} from '../../src/materials/brush.js'
import {capture,choose,r,resetSeed,texture} from '../../src/materials/batches.js'
import {light,lightGLSL} from '../../src/lighting/light.js'

const W=12,D=10,left=-W/2,back=-7,front=back+D
const {clamp}=T.MathUtils

function runnel(z){
 // End each turn with a cubic run-out. Adjacent sections meet at the
 // same x with a common tangent, even when their seeds differ.
 z=clamp(z,back,front)
 const joint=clamp(z,-4,1.5),u=joint+.12
 const a=u<0?.247:.85,b=u<0?-.25:.49
 let x=-.77+a*u*u/(1+b*u)
 let slope=a*u*(2+b*u)/(1+b*u)**2
 if(joint!==z){
  const length=(z<joint?back:front)-joint,t=(z-joint)/length
  const dx=1.93-x
  x+=dx*t*t*(3-2*t)+slope*length*t*(1-t)**2
  slope=6*dx*t*(1-t)/length+slope*(1-t)*(1-3*t)
 }
 // The width is measured across the curve, not along the paving rows.
 const half=.088/Math.hypot(1,slope)
 const bank=s=>[x+s*half,clamp(z-s*slope*half,back,front)]
 return [bank(-1),bank(1)]
}

function courses(block){
 let before=runnel(back)
 for(let z=back+.19;;z+=r(.19,.247)){
  if(z>front-.12)z=front
  const next=runnel(z)
  block([...before,next[1],next[0]],true)
  for(let i=0;i<2;i++){
   const a=before[i],b=next[i]
   if(a[1]===b[1])continue
   const dir=i?1:-1,end=dir*6
   // Ease the slant of the kerb into the first couple of flags.
   let l=a,m=b
   for(let d=r(.31,.58);;d+=r(.33,.55)){
    const last=d>Math.min(Math.abs(end-a[0]),Math.abs(end-b[0]))-.19
    const x=last?end:(a[0]+b[0])*.5+dir*d
    const taper=Math.max(0,1-d)
    const edge=(p,side)=>{
     const u=last?x:x+side*(a[0]-b[0])*.5*taper+r(-.013,.013)
     const v=p[1]
     // Both rows must meet on the same line even though their transverse
     // joints are staggered. Break up the mortar with paint, not overlaps.
     const skew=(u-p[0])*.006*Math.sin(v*1.6)
     return [u,v===front||v===back?v:v+skew]
    }
    const right=edge(a,1),rightBack=edge(b,-1)
    block([l,right,rightBack,m],false)
    if(last)break
    l=right;m=rightBack
   }
  }
  if(z===front)break
  before=next
 }
}

// Pigment is painted in local metres. Vary the direction and the size of
// the dry strokes; the cuts in the mortar stay put when the light moves.
function buildPavement(){
 // The bed closes the small air gaps between the beveled stones. At
 // thumbnail scales each bevel is subpixel, so keep only this receiver.
 const vertices=[-6,-.011,back,6,-.011,back,6,-.011,front,-6,-.011,front]
 const indices=[0,2,1,0,3,2]
 const brush=paint(),masks=new Map()
 const ochre=['#aea195','#a3978a','#898278','#b6aca3','#93816e']
 const limestone=['#e4dfd9','#e6e0db','#ede9e5','#e0dcd9','#eeeae8','#e8e4e3','#ddd9d8']
 const chips=['#ffffff','#fffaf4','#d3cdca','#aaa9ae','#887e75','#f6ece4']
 const atlas=texture(2304,(c,n)=>{
  c.scale(n/W,n/D);c.translate(-left,-back)
  c.fillStyle='#504b3f';c.fillRect(left,back,W,D)
  function dab(col,x,z,w,h,a,opacity){
   if(w<.22){
    const dx=Math.cos(a)*w*.48,dz=Math.sin(a)*w*.48,nx=-dz*h/w,nz=dx*h/w
    c.globalAlpha=opacity;c.fillStyle=col
    c.beginPath()
    c.moveTo(x-dx,z-dz)
    c.lineTo(x-dx*.36+nx,z-dz*.36+nz)
    c.lineTo(x+dx*.8+nx*.52,z+dz*.8+nz*.52)
    c.lineTo(x+dx-nx*.65,z+dz-nz*.65)
    c.lineTo(x-dx*.7-nx,z-dz*.7-nz)
    c.fill()
    c.globalAlpha=1
    return
   }
   if(!masks.has(col)){
    const mask=document.createElement('canvas')
    mask.width=mask.height=128
    const g=mask.getContext('2d',{willReadFrequently:true})
    g.drawImage(brush.image,0,0,128,128);g.globalCompositeOperation='source-in'
    g.fillStyle=col;g.fillRect(0,0,128,128)
    masks.set(col,mask)
   }
   const k=Math.floor(r(0,16))
   c.save();c.translate(x,z);c.rotate(a);c.globalAlpha=opacity
   c.drawImage(masks.get(col),k%4*32,Math.floor(k/4)*32,32,32,-w/2,-h/2,w,h)
   c.restore()
  }
  // Slight undulations in the mortar bed, chipped corners and rounded
  // shoulders. A shared XZ map lets the levels simplify these small bevels.
  courses((corners,drain)=>{
   const x=corners.reduce((s,p)=>s+p[0],0)/4,z=corners.reduce((s,p)=>s+p[1],0)/4
   const base=vertices.length/3,top=r(-.0028,-.0003)
   const lip=[]
   c.beginPath()
   corners.forEach(([u,v],i)=>{
    const j=(i+1)%4,[U,V]=corners[j]
    const dx=U-u,dz=V-v,d=Math.hypot(dx,dz)||1
    // Move towards the tile centre so diagonal setts never overhang
    // the next tile at the turn.
    const inset=r(.029,.054)
    const px=u+(x-u)*inset,pz=v+(z-v)*inset
    vertices.push(u,-.007,v,px,top,pz)
    const t=base+2*i,s=base+2*j
    indices.push(t,s,s+1,t,s+1,t+1)
    lip.push([u,v,dx,dz,Math.atan2(dz,dx)])
    function point(f){
     const q=r(.017,.039)
     c.lineTo(u+dx*f+(x-u)*q,v+dz*f+(z-v)*q)
    }
    point(Math.min(.22,r(.002,.019)/d))
    for(let f=.26;f<.83;f+=.26)point(f+r(-.056,.056))
    point(1-Math.min(.21,r(.003,.019)/d))
   })
   indices.push(base+1,base+3,base+5,base+1,base+5,base+7)
   c.closePath()
   c.fillStyle=drain?choose(['#fffdf8','#fffcf9','#f7f5ef']):choose(limestone)
   c.fill()
   c.strokeStyle='rgba(73,61,51,.41)';c.lineWidth=r(.0015,.006);c.stroke()
   for(let k=0;k<10;k++){
    const col=choose(chips),u=x+r(-.15,.15),v=z+r(-.074,.074)
    const a=r(-.63,.52),w=r(.045,.21)
    dab(col,u,v,w,w*r(.17,.62),a,r(.1,.28))
    if(k%3===0)dab(col,u+r(-.03,.03),v+r(-.04,.04),w*.37,r(.004,.016),a+.5,.49)
   }
   for(const [u,v,dx,dz,a] of lip){
    for(let k=0;k<5;k++){
     const f=r(-.03,1),p=u+f*dx,q=v+f*dz
     const col=k%2?choose(ochre):choose(['#f7f2ef','#ebe4df','#ffffff'])
     dab(col,p,q,r(.017,.125),r(.004,.022),a+r(-.19,.19),r(.5,.95))
    }
    if(r()<.24){
     const f=r(),p=u+f*dx,q=v+f*dz
     for(let j=0;j<7;j++){
      const col=choose(['#413d35','#585044','#807953','#c9b580','#eceade'])
      dab(col,p+r(-.028,.028),q+r(-.017,.017),r(.003,.024),r(.004,.016),r(-1,1),r(.46,.96))
     }
    }
   }
  })
  // A few translucent washes cross the joints between neighbouring slabs.
  for(let i=0;i<580;i++){
   const x=r(left,6),z=r(back,front),col=choose(chips)
   dab(col,x,z,r(.24,.79),r(.1,.39),r(-.84,.54),r(.12,.26))
   for(let k=0;k<6;k++)dab(col,x+r(-.24,.24),z+r(-.1,.1),r(.012,.14),r(.004,.035),r(-1.1,1.1),r(.23,.46))
  }
 },null,{alpha:false,willReadFrequently:true})
 brush.dispose()
 atlas.anisotropy=4
 const surface=new T.BufferGeometry()
 surface.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 surface.setIndex(indices)
 const material=new T.ShaderMaterial({
  side:T.DoubleSide,defines:{WOODLAND_GROUND:1},
  uniforms:{...light,paintAtlas:{value:atlas}},
  vertexShader:`
   varying vec3 world;
   varying vec2 coord;
   void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    coord=vec2((position.x+6.)/12.,(3.-position.z)/10.);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
  fragmentShader:`
   ${lightGLSL}
   uniform sampler2D paintAtlas;
   varying vec3 world;
   varying vec2 coord;
   void main(){
    vec3 ink=texture2D(paintAtlas,coord).rgb;
    vec3 axis=normalize(cross(dFdx(world),dFdy(world)));
    float f=dot(axis,beam);
    float shade=shadowAt(world,0.,receiverSlope(axis));
    float sun=(1.-shade)*smoothstep(-.25,.9,f);
    vec3 stone=wash(ink,sun,0.);
    vec3 bounce=vec3(.47,.50,.56);
    stone*=mix(bounce,vec3(.84+.19*f),1.-shade);
    vec3 reflection=reflect(normalize(world-cameraPosition),axis);
    stone+=.048*sun*pow(max(0.,dot(beam,reflection)),4.);
    vec3 color=sRGBTransferEOTF(vec4(stone,1.)).rgb;
    if(lampCount>0)color+=nearby(world,axis)*(.09+.84*ink)*(1.-.56*sky.x);
    gl_FragColor=vec4(color,1.);
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.Mesh(surface,material)
 mesh.userData.lod=[6,6,indices.length]
 mesh.userData.solidOccluder=true
 const bed=new T.BufferGeometry()
 bed.setAttribute('position',surface.attributes.position)
 bed.setIndex(indices.slice(0,6))
 mesh.userData.draft=bed
 mesh.layers.enable(1)
 return mesh
}

export function lanePaving({seed=176}={}){
 const group=new T.Group()
 capture(group,()=>{
  resetSeed(seed)
  group.add(buildPavement())
 })
 return group
}

// Clip the next course at the threshold, keeping the relief of the cut
// stones. Flattening all the unused bevels onto this edge stacks vertical
// faces in the doorway. UVs are derived from the unshifted local position.
export function pavingExtension(source,endZ){
 const {attributes:{position},index}=source.geometry
 const limit=endZ-D,vertices=[],indices=[],points=new Map()
 function vertex(i){
  if(!points.has(i)){
   points.set(i,vertices.length/3)
   vertices.push(position.getX(i),position.getY(i),position.getZ(i))
  }
  return points.get(i)
 }
 const bed=new T.BufferGeometry()
 for(let k=0;k<index.count;k+=3){
  const polygon=[]
  for(let j=0;j<3;j++){
   const a=index.getX(k+j),b=index.getX(k+(j+1)%3)
   const za=position.getZ(a),zb=position.getZ(b)
   if(za<=limit)polygon.push(vertex(a))
   if((za-limit)*(zb-limit)<0){
    const t=(limit-za)/(zb-za)
    polygon.push(vertices.length/3)
    vertices.push(T.MathUtils.lerp(position.getX(a),position.getX(b),t),
     T.MathUtils.lerp(position.getY(a),position.getY(b),t),limit)
   }
  }
  for(let j=2;j<polygon.length;j++)indices.push(polygon[0],polygon[j-1],polygon[j])
  if(k+3===source.userData.draft.index.count)bed.setIndex(indices.slice())
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 geometry.setIndex(indices)
 bed.setAttribute('position',geometry.attributes.position)
 const mesh=new T.Mesh(geometry,source.material)
 mesh.userData={solidOccluder:true,draft:bed}
 mesh.layers.mask=source.layers.mask
 mesh.position.z=D
 return mesh
}
