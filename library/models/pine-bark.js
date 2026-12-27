import * as T from 'three'
import {texture} from '../../src/materials/batches.js'
import {dryStroke} from '../../src/materials/dry-stroke.js'
import {wood} from '../../presets/风格化的树/trees.js'

// Short, overlapping loads of neutral pigment on a 2 m square. Continue
// the SAME strokes across the wrap seam. No side is painted toward the sun.
function pigment(){
 let state=428395
 const random=(a,b)=>a+(b-a)*((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
 const paint=texture(512,(ctx,w)=>{
  ctx.fillStyle='#808080'
  ctx.fillRect(0,0,w,w)
  const stroke=dryStroke(ctx,0,0,1,3,random)
  for(let i=0;i<590;i++){
   const x=random(0,w),y=random(0,w),scale=i<125?1:i<328?.52:.24
   const len=random(72,244)*scale,span=random(14,53)*scale
   const yaw=1.55+random(-.24,.23),level=Math.floor(random(19,246))
   const shade='rgb('+level+','+level+','+level+')',opacity=random(.3,.8)
   const start=state
   for(const dx of [0,x<w/2?w:-w])for(const dy of [0,y<w/2?w:-w]){
    if(Math.abs(x+dx-w/2)>w/2+span+len*.29||Math.abs(y+dy-w/2)>w/2+len)continue
    state=start
    stroke(x+dx,y+dy,len,span,yaw,shade,opacity)
   }
  }
 })
 paint.wrapS=paint.wrapT=T.RepeatWrapping
 return paint
}

// Measure the actual length and circumference of each segment as the
// cross section tapers. A horizontal fork needs the same lengthwise brush
// direction as its supporting stem. No planar projection on steep faces.
export function pineBark(bark){
 const coord=[]
 function limb(path,sides,roughness){
  wood(path,false,sides,roughness,bark)
  let v=coord.length*.013%1,u=coord.length*.017%1
  for(let k=1;k<path.length;k++){
   const [x,y,z,r]=path[k-1],[ex,ey,ez,s]=path[k]
   const next=v+Math.hypot(x-ex,y-ey,z-ez)/2
   const du=Math.PI*r/sides,de=Math.PI*s/sides
   for(let j=0;j<sides;j++){
    const a=u+j*du,b=a+du,c=u+j*de,d=c+de
    coord.push(a,v,b,v,c,next, b,v,d,next,c,next)
   }
   v=next
  }
 }
 function apply(mesh){
  const uv=new T.Float32BufferAttribute(coord,2)
  if(uv.count!==mesh.geometry.attributes.position.count)throw Error('松枝表面与笔触坐标不匹配')
  mesh.geometry.setAttribute('uv',uv)
  mesh.userData.draft.setAttribute('uv',uv)
  const mat=mesh.material
  mat.uniforms.paintAtlas={value:pigment()}
  mat.vertexShader='varying vec2 strokeUV;\n'+mat.vertexShader.replace('void main(){','void main(){strokeUV=uv;')
  mat.fragmentShader='varying vec2 strokeUV;uniform sampler2D paintAtlas;\n'+mat.fragmentShader.replace(
   'illuminate(ink,world,0.,.68)','illuminate(ink*(1.+1.14*(texture2D(paintAtlas,strokeUV).r-.502)),world,0.,.68)')
 }
 return {limb,apply}
}
