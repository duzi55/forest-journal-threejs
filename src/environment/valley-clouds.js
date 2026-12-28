import * as T from 'three'
import {r,resetSeed,scene,V} from '../materials/batches.js'
import {cloudWeather} from './cloud-weather.js'
import {cloudPaint} from '../materials/cloud-paint.js'

// The sunbreak has two distinct updrafts. A receding row of small high
// turrets peeks over the edge of a much larger, slanting shelf. The long
// rags below it have their own moisture, rather than a horizontal cutoff.
function updrafts(billow){
 const cells=[]
 const lift=.46+.54*billow
 function puff(x,y,z,a,b,c,angle=0){
  cells.push([x,y*lift,z,a,b*lift,c,angle])
 }
 function curl(x,y,z,a,b,c,tilt){
  puff(x,y,z,a,b,c,tilt)
  const ca=Math.cos(tilt),sa=Math.sin(tilt)
  for(let i=0;i<8;i++){
   const t=r(-.6,4.8),s=r(.09,.36),u=.92*a*Math.cos(t),v=.93*b*Math.sin(t)
   puff(x+u*ca-v*sa,y+u*sa+v*ca,z+r(-.26,.26)*c,a*s,b*r(.15,.38),c*r(.29,.61),tilt+r(-.2,.27))
  }
 }
 // Low on the left a few warm cauliflower tops rise over separate
 // pockets of vapour. Leave an opening between the two tallest rolls.
 for(const [x,y,a,b] of [[-4.12,1.61,.63,.32],[-3.79,1.91,.46,.54],
  [-3.47,2.31,.52,.6],[-3.21,2.54,.48,.77],[-2.81,2.63,.34,.73],
  [-2.39,2.5,.48,.64],[-1.94,2.21,.37,.52],[-1.45,2.74,.33,.44]]){
  curl(x+r(-.088,.09),y+r(-.088,.12),r(-1.2,-.92),a,b,r(.38,.76),r(.19,.51))
 }
 // A sunlit seam separates those turrets from the higher, colder bank.
 for(const cell of cells){
  cell[1]=Math.min(3.29-cell[4]*.79,cell[1])
  cell[0]-=.14
 }
 curl(-3.31,1.71,-1.2,1.22,.31,.31,.37)
 curl(-2.43,1.93,-1.07,.79,.31,.45,.46)
 curl(-1.34,2.05,-1.31,.47,.38,.46,.35)
 puff(-1.54,2.98,-1.03,.37,.46,.4,.83)
 puff(-3.07,3.08,-.93,.37,.29,.47,.39)
 puff(-.84,3.03,-1.04,.43,.52,.4,.77)
 // The upwind front climbs in short steps. Vary the angle with altitude
 // so its edge folds over itself, rather than forming a single diagonal.
 for(const [x,y,z,a,b,c,tilt] of [
  [-.56,2.91,.33,1.01,.58,.72,.99],[.24,3.46,.49,1.54,.81,.83,.65],
  [.67,3.29,.47,1.27,.92,.88,.45],[1.53,3.15,.24,1.4,.8,.92,.55],
  [2.12,3.04,.07,1.46,1.08,.99,.74],[3.56,3.57,.36,1.86,.94,.88,.49],
  [4.72,3.29,.29,1.04,.79,.71,.38]
 ])curl(x,y,z,a,b,c,tilt)
 // A broad underside and hanging rolls, separated by bright notches.
 curl(-.56,2.22,.76,1.27,.49,.64,.71)
 curl(.11,2.24,1.09,1.58,.71,.88,.61)
 curl(1.37,2.69,1.11,1.12,.89,.72,.85)
 curl(1.95,2.01,1.22,.91,.51,.72,.29)
 curl(2.79,2.24,1.37,1.36,.74,.77,.49)
 curl(3.87,2.26,.76,1.79,.82,.72,.52)
 curl(4.91,2.23,.3,.95,.74,.58,.51)
 // Free curls under the shaded edge break into detached scud downwind.
 curl(-2.45,1.69,-1.05,.83,.27,.46,.42)
 curl(-1.17,1.83,-.43,.74,.31,.48,.67)
 curl(-.57,1.32,-.16,1.09,.27,.42,.38)
 curl(.81,1.78,-.53,.79,.45,.39,.74)
 curl(2.52,1.79,.09,1.26,.61,.51,.36)
 curl(3.76,1.84,-.14,1.04,.64,.5,.31)
 curl(4.44,1.79,-.33,1.14,.56,.57,.41)
 puff(4.24,1.08,-.07,1.47,.21,.34,.35)
 puff(3.61,1.04,-.26,.61,.27,.32,.21)
 puff(2.26,1.18,.34,.71,.24,.37,.46)
 // A dense canopy overhangs the main updraft. Its lower volumes enter
 // the optical-depth trace and shelter the cold underside from high sun.
 puff(1.15,3.92,.71,2.34,.91,1.54,.16)
 puff(2.78,3.67,.97,2.28,1.21,1.42,.27)
 puff(3.97,3.38,.98,1.54,1.15,1.24,.51)
 curl(.59,3.69,1.33,1.43,.76,.93,.37)
 curl(1.35,3.24,1.79,1.55,.96,.72,.42)
 curl(2.78,3.52,1.69,1.64,.88,.91,.11)
 curl(3.96,3.01,1.63,2.06,.88,.76,.53)
 puff(-.66,3.82,.17,.44,.83,.77,.79)
 puff(-.53,3.73,.77,.57,.87,.71,.94)
 puff(-.22,3.69,1.46,.96,.75,.69,.76)
 puff(-.22,2.53,1.27,1.25,.71,.82,.73)
 puff(.52,2.49,1.52,1.28,.62,.79,.88)
 puff(2.51,4.17,.93,1.16,1.06,.79,.71)
 puff(3.11,4.68,.71,.82,.73,.73,.62)
 puff(2.18,4.83,.64,.83,.47,.62,.25)
 puff(1.27,4.49,1.09,.58,.56,.71,.39)
 puff(-2.54,1.97,-.91,1.07,.28,.27,.47)
 puff(-2.32,1.75,-.73,.81,.28,.38,.37)
 puff(-1.93,1.5,-.41,.72,.13,.27,.38)
 puff(-1.54,3.45,-1.04,.55,.183,.47,.46)
 puff(-4.14,1.93,-1.24,.66,.158,.37,.35)
 // A ragged rising edge shelters the smaller wisps beneath the crown.
 curl(-.92,1.99,.56,.87,.31,.41,.54)
 curl(.67,4.27,.24,1.62,.63,.82,.53)
 curl(1.68,4.76,.53,1.06,.71,.93,.27)
 curl(3.42,4.16,.74,1.64,.83,.87,.33)
 curl(4.53,3.27,.54,1.21,.64,.53,.22)
 puff(.12,1.52,.56,.94,.274,.46,.67)
 puff(1.67,1.58,.92,1.59,.38,.52,.31)
 puff(3.25,1.77,.91,1.72,.46,.74,.39)
 puff(3.89,1.52,.23,1.33,.42,.63,.31)
 return cells
}

// A signed field in bank coordinates drives both the 3D sunlight trace
// and the outer brushwork. Red stores density and green the drying point.
function body(cells,overhead=false){
 const pitch=overhead?.092:.067,pad=7*pitch
 const lo=V(Infinity,Infinity,Infinity),hi=lo.clone().negate()
 const puffs=cells.map(([x,y,z,a,b,c,angle,yaw=0])=>{
  const co=Math.cos(angle),si=Math.sin(angle)
  const u=Math.hypot(a*co,b*si),v=Math.hypot(a*si,b*co)
  const along=Math.cos(yaw),across=Math.sin(yaw)
  const width=yaw?Math.hypot(u*along,c*across):u
  const depth=yaw?Math.hypot(c*along,u*across):c
  lo.min(V(x-width,y-v,z-depth));hi.max(V(x+width,y+v,z+depth))
  return {x,y,z,a,b,c,u:width,v,co,si,along,across,depth}
 })
 lo.addScalar(-pad)
 const dims=hi.sub(lo).addScalar(pad).divideScalar(pitch).ceil().addScalar(1)
 const {x:w,y:h,z:d}=dims,slice=w*h,length=slice*d
 const field=new Float32Array(length).fill(-1)
 const span=(x,base,radius,n)=>[
  Math.max(1,Math.floor((x-base-radius-.22)/pitch)),
  Math.min(n-2,Math.ceil((x-base+radius+.22)/pitch))
 ]
 for(const {x,y,z,a,b,c,u,v,co,si,along,across,depth} of puffs){
  const [ia,ib]=span(x,lo.x,u,w),[ja,jb]=span(y,lo.y,v,h),[ka,kb]=span(z,lo.z,depth,d)
  const radius=.5*Math.min(a,b,c),blend=Math.min(.173,.78*radius)
  for(let k=ka;k<=kb;k++)for(let j=ja;j<=jb;j++){
   const dz=lo.z+k*pitch-z,face=1-(dz/c)**2,dy=lo.y+j*pitch-y
   let q=k*slice+j*w+ia
   for(let i=ia;i<=ib;i++,q++){
    const px=lo.x+i*pitch-x,dx=across?px*along-dz*across:px
    const cross=across?1-((px*across+dz*along)/c)**2:face
    const value=radius*(cross-((dx*co+dy*si)/a)**2-((dy*co-dx*si)/b)**2)
    const overlap=Math.max(0,blend-Math.abs(value-field[q]))
    field[q]=Math.max(field[q],value)+.25*overlap*overlap/blend
   }
  }
 }
 const table=Float32Array.from({length:32768},()=>r(-1,1))
 const row=(i,t)=>table[i&32767]*(1-t)+table[(i+1)&32767]*t
 function grain(x,y,z){
  const i=Math.floor(x),j=Math.floor(y),k=Math.floor(z),q=i+j*97+k*1711
  const tx=x-i,ty=y-j,tz=z-k
  return (row(q,tx)*(1-ty)+row(q+97,tx)*ty)*(1-tz)+(row(q+1711,tx)*(1-ty)+row(q+1808,tx)*ty)*tz
 }
 const fog=new Uint8Array(length*2)
 for(let k=0;k<d;k++)for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const q=i+j*w+k*slice
  if(field[q]<-.29)continue
  const x=i*pitch,y=j*pitch,z=k*pitch
  // Corrugations run up the diagonal, irregular but continuous in 3D.
  const fold=grain(2.3*x,4.38*y-2.55*x,3.4*z)
  field[q]+=.048*fold+.022*grain(6.9*x,10.43*y-4.71*x,7.11*z)
  const wet=overhead?1:.51+.49*T.MathUtils.smoothstep(z+lo.z,-.51,.34)
  fog[q*2]=255*wet*T.MathUtils.smoothstep(field[q],-.073,.12)
  fog[q*2+1]=255*T.MathUtils.clamp(.255+.32*j/h+.266*grain(x*.49,y*.36,z*.41)+.029*fold,.07,.88)
 }
 const density=new T.Data3DTexture(fog,w,h,d)
 density.format=T.RGFormat
 density.magFilter=density.minFilter=T.LinearFilter
 density.needsUpdate=true
 return {pitch,field,fog,lo,w,h,d,density,grain,invSize:V(1,1,1).divide(dims.multiplyScalar(pitch))}
}

function scumble({pitch,field,fog,lo,w,h,d,grain}){
 const strokes={anchor:[],axes:[],shape:[],pigment:[]}
 const axis=V(),fine=V(),point=V(),slice=w*h
 function gradient(q,n,out){
  return out.set(field[q-n]-field[q+n],field[q-n*w]-field[q+n*w],field[q-n*slice]-field[q+n*slice]).normalize()
 }
 // A random first pass avoids a lattice. Fill uncovered neighbourhoods
 // before painting to keep the shaded underside opaque at oblique angles.
 const marks=new Uint8Array(field.length)
 for(let q=0;q<field.length;q++)if(Math.abs(field[q])<=.67*pitch)marks[q]=r()<.175?2:1
 const neighbours=[1,-1,w,-w,slice,-slice]
 for(let k=4;k<d-4;k++)for(let j=4;j<h-4;j++)for(let i=4;i<w-4;i++){
  const q=k*slice+j*w+i,t=field[q]
  if(!marks[q]||(marks[q]===1&&neighbours.some(n=>marks[q+n]===2)))continue
  marks[q]=2
  gradient(q,1,fine)
  gradient(q,4,axis).lerp(fine,.23).normalize()
  point.set(i+r(-.21,.21),j+r(-.21,.21),k+r(-.21,.21)).multiplyScalar(pitch).add(lo)
  const edge=r()<.017?r(.026,.086):0
  point.addScaledVector(fine,t+r(-.018,.018)+edge)
  const {x,y,z}=point,flow=grain(1.46*x,1.52*y,1.67*z),cut=grain(4.3*x,6.28*y-2.71*x,5.1*z)
  const angle=.32+1.09*flow+.46*cut+r(-.54,.61)
  const run=(r()<.45?r(.41,.88):r(.266,.491))*(edge?.76:1)
  const width=Math.max(.237,Math.min(.325,run*r(.33,.825)))
  strokes.anchor.push(x,y,z)
  strokes.axes.push(...axis)
  strokes.shape.push(run,width,angle,Math.floor(r(0,16)))
  strokes.pigment.push(.058*cut+.042*flow+r(-.028,.028),fog[q*2+1]/255,edge)
 }
 return strokes
}

// Low stratocumulus uses the same signed volumes, dabs and weather
// as the high clouds. The artist supplies lobes in metres in bank space.
// Neither the terrain nor a direction of illumination enters this field.
export function lowBank(root,params,lobes,metres){
 resetSeed(params.seed)
 const cells=[]
 for(const [x,y,z,a,b,c,tilt=0,yaw=0] of lobes){
  cells.push([x/metres,y/metres,z/metres,a/metres,b/metres,c/metres,tilt,yaw])
  const count=Math.ceil((a+c)*.352)
  const ca=Math.cos(yaw),sa=Math.sin(yaw)
  for(let i=0;i<count;i++){
   const azimuth=r(0,Math.PI*2),p=r(.63,1.11),size=r(.126,.36)
   const dx=a*p*Math.cos(azimuth),dz=c*p*Math.sin(azimuth)
   const u=x+dx*ca+dz*sa,v=z-dx*sa+dz*ca
   const j=y+dx*Math.sin(tilt)+b*r(-.91,.83)
   const w=Math.min(a*size,r(.61,1.71)*b)
   const d=Math.min(c*r(.143,.358),r(.61,1.71)*b)
   cells.push([u/metres,j/metres,v/metres,w/metres,b*r(.34,.82)/metres,d/metres,tilt+r(-.23,.23),yaw+r(-.19,.19)])
  }
 }
 const field=body(cells,true)
 const brush=cloudPaint(scumble(field),field,params,false,true,true)
 brush.material.defines.LOW_SCUD=1
 brush.scale.setScalar(metres)
 brush.name='云隙 · 层积云'
 const content=new T.Group()
 content.add(brush)
 root.add(content)
 const bounds=brush.geometry.boundingBox.clone().expandByVector(new T.Vector3(.93,.66,.96))
 return {bounds,brush,cloud:{root,content,update:cloudWeather(brush,params,'valley',root)}}
}

export function valleyClouds(params,root){
 resetSeed(params.seed)
 const field=body(updrafts(params.billow))
 const mesh=cloudPaint(scumble(field),field,params,false,true,true)
 mesh.name='valley'
 mesh.scale.setScalar(1000*params.cloudSpan/mesh.geometry.boundingBox.getSize(V()).x)
 scene.add(mesh)
 return cloudWeather(mesh,params,'valley',root)
}
