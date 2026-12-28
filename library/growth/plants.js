import {paletteRow,paletteSource} from '../../src/lighting/light.js'
import {palette} from '../../src/materials/batches.js'

// Keep all motion in the local coordinates of the original plant. A time
// sample depends only on the adult buffers, including after a backwards seek.
function ease(t){
 const f=Math.max(0,Math.min(1,t))
 return f*f*(3-2*f)
}
const grow=(t,start,end=1)=>ease((t-start)/(end-start))
const mix=(a,b,t)=>t===0?a:t===1?b:a+(b-a)*t

// Discrete temperate examples. The artist's original pose has no seasonal
// constraints. Keep leaf expansion, retention and senescence independent:
// a dry blade can still stand, and winter twigs retain their mature length.
// Each row: spring expansion, autumn drying, winter retention/height/drying.
const foliage={
 'plant.fern':          [.61,.76,.46,.22,.97],
 'plant.sorrel':        [.82,.34,.51,.45,.72],
 'plant.tuft':          [.69,.71,.85,.52,.95],
 'plant.rosette':       [.78,.39,.68,.54,.64],
 'plant.aster':         [.66,.20,.56,.39,.93],
 'plant.lupine':        [.86,.70,.40,.28,.96],
 'plant.lime-mound':    [.71,.46,.48,.84,.60],
 'plant.copper-bush':   [.61,.76,.10,.80,.93],
 'plant.shade-spray':   [.78,.23,.72,.93,.29],
 'plant.ribbon-grass':  [.90,.13,.93,.87,.30],
 'plant.sword-rosette': [.94,.06,.97,.96,.15],
 'plant.hedgerow':      [.64,.54,.29,.86,.74]
}
const phase=i=>i*.618033989%1
// Interpolate the visibility of each leaf separately. Interpolating a
// retention threshold would switch whole leaves off at a single frame.
function retained(pose,rank){
 const a=rank<pose.from.keep?1:0,b=rank<pose.to.keep?1:0
 if(a===b)return a
 const delay=.46*(a?1-rank:rank)
 return mix(a,b,grow(pose.progress,delay,delay+.54))
}
// Leaf tips lose pigment before their bases. Withering and separation
// from the stem lag behind the colour change. Keep dry material visible.
const fading=(d,rank)=>grow(d,.32*rank,.38+.32*rank)
const wilt=(d,rank)=>grow(d,.11+.34*rank,.65+.34*rank)
const shed=(d,rank)=>grow(d,.35+.37*rank,.63+.37*rank)
function foliageAt(id,season){
 const [spring,fall,keep,height,dry]=foliage[id]
 if(season==='spring')return {name:season,size:spring,height:Math.sqrt(spring),keep:1,dry:0}
 if(season==='autumn')return {name:season,size:1-.12*fall,height:1-.26*fall,keep:1-.28*fall,dry:fall}
 if(season==='winter')return {name:season,size:.69+.31*height,height,keep,dry}
 return {name:season,size:1,height:1,keep:1,dry:0}
}

function sample(from,to,progress,decline){
 const f=ease(progress)
 const weight=name=>mix(+(from.name===name),+(to.name===name),f)
 return {from,to,progress,decline,f,
  size:mix(from.size,to.size,f),height:mix(from.height,to.height,f),
  spring:weight('spring'),summer:weight('summer'),dry:mix(from.dry,to.dry,f)}
}

// Preserve each plant's original pigment variation in all three light bands.
// Old leaf tips dry more strongly than their bases.
function leafTint(attr,colors,i,season,tip,fade){
 const j=3*i,r=colors[j],g=colors[j+1],b=colors[j+2]
 const {spring,summer}=season,dry=season.dry*tip
 const light=.3*r+.62*g+.08*b
 const death=fade*(tip+(1-tip)*fade)
 // Preserve the exact arithmetic of the static season endpoints.
 if(!death&&spring===1)return attr.setXYZ(i,r*1.13+.24*g,g*1.22,b*.91)
 if(!death&&summer===1)return attr.setXYZ(i,r*.85,g*.94,b*.98)
 attr.setXYZ(i,
  mix(r+(.13*r+.24*g)*spring-.15*r*summer+(light*1.58-r)*dry,light*1.33,death),
  mix(g*(1+.22*spring-.06*summer)+(light*.91-g)*dry,light*.74,death),
  mix(b*(1-.09*spring-.02*summer)+(light*.32-b)*dry,light*.29,death))
}

// Understory batches split at tile boundaries. The anchor, not the index of
// the batch, determines when a plant on the edge of the patch appears.
function groundLeaves({anchor,dims,shade,light},id,save,tint){
 const original=save(dims),out=dims.array
 const fern=id==='plant.fern',rosette=id==='plant.rosette',sorrel=id==='plant.sorrel'
 const grass=id==='plant.tuft'
 const standing=grass?.78:fern?.37:rosette?.53:.33
 for(const a of [shade,light])tint(a,(colors,season)=>{
  for(let i=0;i<a.count;i++)leafTint(a,colors,i,season,(a===light?.87:.55)+.2*phase(i),fading(season.decline,phase(i*7)))
 })
 const starts=new Float32Array(anchor.count)
 for(let i=0,leaf=0;i<anchor.count;i++){
  const x=anchor.getX(i),z=anchor.getZ(i)
  leaf=i&&x===anchor.getX(i-1)&&z===anchor.getZ(i-1)?leaf+1:0
  const n=fern?7:rosette?9:sorrel?5:3
  const rank=leaf/(n-1)
  starts[i]=Math.hypot(x,z)*(sorrel?.64:.37)+rank*(sorrel?.32:.42)
 }
 return (t,season)=>{
  for(let i=0;i<anchor.count;i++){
   const j=i*4,f=grow(t,starts[i]),open=f*(.26+.74*f)
   const rank=phase(i),cohort=phase(i*7)
   const fall=wilt(season.decline,cohort)
   const keep=retained(season,rank)*(rank<standing?1:1-shed(season.decline,cohort))
   const width=keep*mix(season.size,grass?.62:.54,fall)
   const rise=keep*mix(season.height,(grass?.32:fern?.07:.10)+.11*cohort,fall)
   // Croziers and the central leaves of a rosette first stand upright.
   // As a frond opens its tip moves outward and its midrib arches.
   out[j]=original[j]*(fern?open:f)*width
   out[j+1]=(original[j+1]*f+original[j+2]*(f-open)*(fern?1.38:rosette?.83:.35))*rise
   out[j+2]=original[j+2]*(sorrel?f:open)*width*(1+.45*fall)
   out[j+3]=original[j+3]*open*rise
  }
 }
}

// sampleLand writes one stem triangle followed by five petals per head.
// Asters also have a centre triangle and a matching painted disc. Lupine
// heads are stored tip first, so open the bottom ones before those at the tip.
function flowers(stems,disc,spike,save,tint){
 const {position,flex,color}=stems
 const p=save(position),v=position.array
 save(flex)
 const heads=spike?6:1,stride=spike?3+15*heads:21
 // Stem length, visible bud, open corolla. Lupinus flowers in summer,
 // Chrysanthemum in autumn. After bloom only the dry stalk remains.
 const flowering=spike?
  {spring:[.72,.42,0],summer:[1,1,1],autumn:[.86,0,0],winter:[.38,0,0]}:
  {spring:[.24,0,0],summer:[.84,.39,0],autumn:[1,1,1],winter:[.54,0,0]}
 const full=[1,1,1]
 const cohorts=new Float32Array(position.count)
 tint(color,(colors,season)=>{
  for(let i=0;i<position.count;i+=stride){
   const fade=fading(season.decline,phase(i/stride))
   for(let j=i;j<i+3;j++)leafTint(color,colors,j,season,j===i+2?1:.7,fade)
   for(let j=i+3;j<i+stride;j++){
    const lost=grow(season.decline,.19*cohorts[j],.27+.19*cohorts[j])
    const b=3*j,light=.3*colors[b]+.62*colors[b+1]+.08*colors[b+2]
    color.setXYZ(j,mix(colors[b],.74*light,lost),mix(colors[b+1],.43*light,lost),mix(colors[b+2],.19*light,lost))
   }
  }
 })
 const shape=disc&&save(disc.shape)
 if(disc){save(disc.anchor);save(disc.direction)}
 const radius=new Float32Array(position.count)
 for(let i=0;i<position.count;i+=stride){
  for(let k=0;k<heads;k++){
   const first=i+3+15*k
   for(let a=first;a<first+(spike?15:18);a++){
    cohorts[a]=spike?.38*phase(i/stride)+.62*(heads-k-1)/(heads-1):phase(i/stride)
    if(a<first+15)radius[a]=Math.hypot(p[a*3]-p[first*3],p[a*3+2]-p[first*3+2])
   }
  }
 }
 return (t,season)=>{
  const from=flowering[season.from.name]||full,to=flowering[season.to.name]||full
  for(let i=0;i<position.count;i+=stride){
   const j=3*i,x=p[j],z=p[j+2]
   const rank=phase(i/stride),fall=wilt(season.decline,rank)
   const stem=mix(mix(from[0],to[0],season.f),(spike?.27:.18)+.06*rank,fall)
   const delay=Math.min(.095,.29*Math.hypot(x,z))
   const lift=grow(t,.36+delay,.79+delay)*stem,reach=lift*(.42+.58*lift)
   // The dry stalk leans from its original foot. All heads stay on its axis.
   const lean=fall*lift*(rank-.5)*1.4
   v[j+3]=x+(p[j+3]-x)*lift
   v[j+5]=z+(p[j+5]-z)*lift
   v[j+6]=x+(p[j+6]-x)*reach+p[j+7]*lean
   v[j+7]=flex.array[i+2]=p[j+7]*lift
   v[j+8]=z+(p[j+8]-z)*reach
   for(let k=0;k<heads;k++){
    const first=i+3+15*k,at=3*first
    // Buds gain height before petals turn out. Stagger both processes
    // along the raceme, starting with the oldest flowers at its base.
    const order=heads-k-1
    const lag=cohorts[first]
    const change=grow(season.progress,.39*lag,.61+.39*lag)
    const shedPetals=grow(season.decline,.09+.3*lag,.43+.3*lag)
    const buds=mix(from[1],to[1],change)*(1-shedPetals)
    const petals=mix(from[2],to[2],change)*(1-shedPetals)
    const bud=grow(t,.59+delay+.031*order,.76+delay+.021*order)*buds
    const open=grow(t,.655+delay+.033*order,.86+delay+.008*order)*petals
    const bloom=bud*(.23+.77*open)
    const cx=x+(p[at]-x)*reach+p[at+1]*lean,cy=p[at+1]*lift,cz=z+(p[at+2]-z)*reach
    const droop=grow(season.decline,.24*lag,.24+.24*lag)
    for(let a=first;a<first+(spike?15:18);a++){
     const b=3*a
     v[b]=cx+(p[b]-p[at])*bloom
     v[b+1]=flex.array[a]=cy+(p[b+1]-p[at+1])*bud+radius[a]*((bud-bloom)*.45-bud*droop)
     v[b+2]=cz+(p[b+2]-p[at+2])*bloom
    }
    if(disc){
     const m=i/stride
     disc.anchor.setXYZ(m,cx,cy,cz)
     disc.direction.setY(m,cy)
     disc.shape.setXY(m,shape[4*m]*open,shape[4*m+1]*open)
    }
   }
  }
 }
}

// One clock per leaf. Seasonal loss and permanent dieback can overlap,
// but the same leaf can only detach once. Evaluate the flight analytically
// so dragging the timeline backwards does not change the gust or landing.
function release(q,season,h){
 const {from,to,progress,decline,wind}=season
 const old=q.rank>=from.keep,bare=q.rank>=to.keep
 const turn=phase(q.rank*13+3),seed=turn*Math.PI*2
 const level=Math.max(0,Math.min(1,q.y/h))
 const front=Math.cos(q.cohort*19-(q.x*6+q.z*2)/h-3*level)
 const start=.21+.44*q.cohort+.06*(1-level)-wind*(.045+.029*front)
 const duration=.135+.079*Math.sqrt(level)+.04*turn
 let loss=decline
 q.scale=1
 if(old&&!bare&&decline<start){
  // Old litter fades in place. Reuse the invisible blade for a fresh bud.
  if(progress<.3){
   loss=1
   q.scale=1-grow(progress,0,.3)
  }else q.scale=grow(progress,.31+.22*turn,.76+.24*turn)
 }else if(old||bare)loss=Math.max(loss,old?1:progress)
 q.u=Math.min(1,Math.max(0,(loss-start)/duration))
 // Switching seasons pauses the age clock. Finish any airborne dead
 // leaves, then leave them on the soil when that clock resumes.
 if(start<=season.settled)q.u=1
 else if(from!==to&&start<=decline)q.u=mix(q.u,1,grow(progress,0,.36))
 q.dry=Math.max(q.u,grow(loss,start-.18,start+.04))
 if(!q.u)return
 const u=q.u,arc=Math.sin(Math.PI*u)
 const travel=(u-.2*(1-Math.exp(-5*u)))/(.8+.2*Math.exp(-5))
 const swing=arc*Math.sin(seed+(10+7*q.rank)*u)
 const glide=h*.116*Math.sqrt(level)
 const drift=wind*(3.6+1.4*front)
 q.sweep=glide*(travel*(Math.cos(seed)+drift)+swing)
 q.cross=glide*(travel*(Math.sin(seed)+.39*drift)+.7*arc*Math.cos(seed+11*u))
 q.travel=travel
 q.flat=grow(u,.77,1)
 q.spin=(turn-.5)*9*u+1.14*swing
 q.roll=1.22*swing
 // A few distinct leaves stay visible between patches of bare soil.
 q.scale*=mix(1,phase(q.rank*23+5)<.36?.66:0,q.flat)
}

// border-plants emits contiguous UV strips, each starting at (0,0).
// Three rings identify a main stem, two a side twig. Remember this hierarchy
// once so even the shortest copper shoots carry their own leaves as they move.
function border({position,stroke,uv,color,cool,warm},form,h,save,tint){
 const p=save(position),s=save(stroke),out=position.array
 const sword=form==='sword-rosette',basal=sword||form==='ribbon-grass'
 const parts=[]
 let main,twig,stemIndex=-1
 for(let a=0,b;a<position.count;a=b){
  b=a+1
  while(b<position.count&&(uv.getX(b)!==0||uv.getY(b)!==0))b++
  const wood=stroke.getY(a)===0,leader=wood&&b-a===12
  let row=1
  while(uv.getY(a+row)===0)row++
  // The triangular stem ring repeats its first vertex at the seam.
  const n=wood?row-1:row
  let x=0,y=0,z=0
  for(let i=a;i<a+n;i++){
   x+=position.getX(i)/n;y+=position.getY(i)/n;z+=position.getZ(i)/n
  }
  if(leader)stemIndex++
  const part={a,b,x,y,z,wood,leader,parent:leader?null:wood?main:twig,
   index:stemIndex,dx:0,dy:0,dz:0,width:0,height:0}
  if(leader)main=part
  if(wood)twig=part
  parts.push(part)
 }
 for(const [i,q] of parts.entries()){
  q.rank=basal?i/parts.length:phase(i)
  q.cohort=basal?1-q.rank:phase(7*i)
  if(basal){
   // The ribbon tuft contains seven fans. Neighbouring fans emerge after
   // the central one. Older, outer leaves open before the inner spear.
   const fan=sword?0:i%7,rank=1-(i+1)/parts.length
   q.start=fan*.047+rank*(sword?.53:.33)
   const tip=q.b-1
   q.arc=Math.hypot(position.getX(tip)-q.x,position.getZ(tip)-q.z)
  }else{
   const rootDelay=q.index/Math.max(1,stemIndex)*(form==='lime-mound'?.4:.33)
   q.start=q.leader?rootDelay:q.parent.start+(q.wood?.046:.019)+Math.min(.16,Math.max(0,q.y-q.parent.y)*.36)
  }
 }
 for(const attr of [color,cool,warm])tint(attr,(colors,season)=>{
  for(const q of parts){
   if(q.wood)continue
   const age=basal?.14+q.rank:.72+.26*q.rank
   const fade=basal?fading(season.decline,q.cohort):q.dry
   for(let i=q.a;i<q.b;i++)leafTint(attr,colors,i,season,age*(.53+.47*uv.getY(i)),fade)
  }
 })
 return (t,season)=>{
  for(const q of parts){
   const {a,b,x,y,z,parent}=q
   // Drop complete leaves at their petioles. A basal rosette loses its
   // oldest outer blades first, leaving the central spear standing.
   const length=grow(t,q.start,q.wood?.86:1)
   let growth=length,width=length*(basal?.23+.77*length:q.wood?.59+.41*length:.4+.6*length)
   let lift=0
   if(!q.wood&&!basal){
    release(q,season,h)
    width*=q.scale*mix(season.size,1,q.u)
    growth*=q.scale*mix(season.height,1,q.u)
    lift=-.025*h*q.dry*width
   }else if(basal){
    const fall=wilt(season.decline,q.cohort)
    const kept=q.rank<(sword?.88:.72)
    const weight=retained(season,q.rank)*(kept?1:1-shed(season.decline,q.cohort))
    lift=q.arc*(growth*season.height-width*season.size)*(sword?1.25:1.06)*weight*(1-fall)
    growth*=weight*mix(season.height,sword?.48-.26*q.rank:.15,fall)
    width*=weight*mix(season.size,.79,fall)
   }
   // Compose the child's expansion with its attachment point on the
   // already-grown parent. This also handles leaves midway along a twig.
   const dx=parent?parent.dx+parent.width*(x-parent.x):x
   const dy=parent?parent.dy+parent.height*(y-parent.y):y
   const dz=parent?parent.dz+parent.width*(z-parent.z):z
   q.dx=dx;q.dy=dy;q.dz=dz;q.width=width;q.height=growth
   if(q.u){
    // Keep the folded blade intact while it banks. Flatten its arch at
    // touchdown, with a small height offset to separate overlapping ink.
    const c=Math.cos(q.spin),r=Math.sin(q.spin),co=Math.cos(q.roll),si=Math.sin(q.roll)
    const floor=season.floor+h*(.004+.008*q.cohort)
    const base=mix(dy,floor,q.travel)
    for(let i=a;i<b;i++){
     const j=3*i,X=(p[j]-x)*width,Z=(p[j+2]-z)*width
     const Y=((p[j+1]-y)*growth+uv.getY(i)*lift)*(1-q.flat)
     const side=Z*co-Y*si
     out[j]=dx+q.sweep+X*c-side*r
     out[j+1]=Math.max(season.floor,base+Y*co+Z*si)
     out[j+2]=dz+q.cross+X*r+side*c
     stroke.array[j]=s[j]*growth*(1-q.travel)
    }
    continue
   }
   for(let i=a;i<b;i++){
    const j=3*i
    out[j]=dx+(p[j]-x)*width
    out[j+1]=dy+(p[j+1]-y)*growth+uv.getY(i)*lift
    out[j+2]=dz+(p[j+2]-z)*width
    stroke.array[j]=s[j]*growth
   }
  }
 }
}

// hedgePlan produces six boughs per plant. The wood triangles and foliage
// instances follow the same bough order, even with custom planting density.
const autumnHedge=palette('37242a 4f2b24 673721 8a5124 ab702a c18e3c d4b351 e2c975 f0d69c')
const hedgePairs=new Map()
function hedgeBlend(row,dry){
 if(!dry)return row
 if(dry===1)return paletteRow(autumnHedge)
 // Only adjacent palette rows mix safely. Register immutable copies
 // once per original hedge palette, never once per progress sample.
 if(!hedgePairs.has(row)){
  const green=paletteSource(row)
  hedgePairs.set(row,paletteRow(t=>green(t)))
  paletteRow(t=>autumnHedge(t))
 }
 return hedgePairs.get(row)+dry
}
function hedge(wood,crown,params,save,tint){
 const plants=Math.max(3,Math.ceil(params.hedgeLength/(params.bushHeight*.83)))
 const w=save(wood.position),p=save(crown.anchor),s=save(crown.shape)
 const stems=w.length/(6*plants),marks=crown.anchor.count/(6*plants)
 const leaves=Array.from({length:crown.anchor.count},(_,i)=>({
  x:p[3*i],y:p[3*i+1],z:p[3*i+2],rank:phase(i),cohort:phase(i*7)
 }))
 const roots=[]
 for(let i=0;i<plants;i++){
  let x=0,z=0
  // Five-sided stems. Each side starts with the lower ring vertex,
  // followed by the rest of its two triangles. Average across the bush.
  for(let k=0;k<6;k++)for(let m=0;m<5;m++){
   const j=(i*6+k)*stems+18*m
   x+=w[j]/30;z+=w[j+2]/30
  }
  roots.push({x,z})
 }
 const tones={auto:0,spring:.084,summer:-.012,autumn:-.012,winter:-.052}
 tint(crown.ink,(colors,season)=>{
  const tone=mix(tones[season.from.name],tones[season.to.name],season.f)
  for(let i=0;i<crown.ink.count;i++){
   const {cohort:rank,dry:fade}=leaves[i]
   const dry=mix(+(rank<season.from.dry),+(rank<season.to.dry),season.f)
   const row=hedgeBlend(colors[3*i],mix(dry,1,fade))
   crown.ink.setXY(i,row,colors[3*i+1]+mix(tone,-.098,fade))
  }
 })
 return (t,season)=>{
  for(let i=0;i<plants*6;i++){
   const {x,z}=roots[Math.floor(i/6)]
   const delay=(5-i%6)*.064+(Math.floor(i/6)%3)*.024
   const height=grow(t,delay,.86),width=height*(.2+.8*height)
   for(let j=i*stems;j<(i+1)*stems;j+=3){
    wood.position.array[j]=x+(w[j]-x)*width
    wood.position.array[j+1]=(w[j+1]+.035)*height-.035
    wood.position.array[j+2]=z+(w[j+2]-z)*width
   }
   for(let j=i*marks;j<(i+1)*marks;j++){
    const q=leaves[j],k=4*j
    release(q,season,params.bushHeight)
    const spread=grow(t,delay+.055+.14*((j%marks)/marks))*q.scale
    const px=x+(q.x-x)*width,py=(q.y+.035)*height-.035,pz=z+(q.z-z)*width
    // A hedge dab stands for a spray. Narrow it into one turning leaf
    // after release and a low, nearly horizontal stroke on the ground.
    if(q.u){
     const size=spread*mix(season.size,.38,grow(q.u,0,.25))
     const bank=mix(season.height,1,q.u)*Math.cos(q.roll)
     const floor=season.floor+.014+.008*q.cohort
     crown.anchor.setXYZ(j,px+q.sweep,mix(py,floor,q.travel),pz+q.cross)
     crown.shape.setXYZ(j,s[k]*size,s[k+1]*size*mix(bank,.32,q.flat),mix(s[k+2]+q.spin,.22*(q.rank-.5),q.flat))
    }else{
     crown.anchor.setXYZ(j,px,py,pz)
     crown.shape.setXYZ(j,s[k]*spread*season.size,s[k+1]*spread*season.size*season.height,s[k+2])
    }
   }
  }
 }
}

export function plantGrowth(model,asset){
 const saved=[],steps=[],tints=[]
 const save=attr=>{
  const rest=attr.array.slice()
  saved.push([attr,rest])
  return rest
 }
 // Snapshot colours on the first season or senescence change. Growing
 // normally and scrubbing the age alone do not upload new pigments.
 const tint=(attr,paint)=>{
  let colors
  tints.push(season=>{
   if(!colors)colors=attr.array.slice()
   if(season.to.name==='auto'&&season.progress===1&&!season.decline)attr.array.set(colors)
   else paint(colors,season)
   attr.needsUpdate=true
  })
 }
 let stems,disc,wood,crown
 for(const mesh of model.content.children){
  const a=mesh.geometry.attributes
  if(a.dims)steps.push(groundLeaves(a,asset.id,save,tint))
  else if(a.stroke)steps.push(border(a,asset.form,model.recipe.params.plantHeight,save,tint))
  else if(mesh.userData.treePart==='wood')wood=a
  else if(mesh.userData.treePart==='crown')crown=a
  else if(a.shape)disc=a
  else if(a.flex)stems=a
 }
 if(stems)steps.push(flowers(stems,disc,asset.id==='plant.lupine',save,tint))
 if(wood&&crown)steps.push(hedge(wood,crown,model.recipe.params,save,tint))
 const leaves=model.content.children.find(m=>m.geometry.attributes.stroke||m.userData.treePart==='crown')
 const wind=leaves?.material?.uniforms?.windPower
 const states=Object.fromEntries(['auto','spring','summer','autumn','winter'].map(name=>[name,foliageAt(asset.id,name)]))
 let last=1,pose=sample(states.auto,states.auto,1,0)
 function set(age,season='auto',decline=0,transition,settled=0){
  let from=states[transition?.from]||states[season],to=states[season]
  let progress=transition?.progress??1
  if(progress<=0)to=from
  if(progress>=1&&from!==to)settled=decline
  if(progress>=1)from=to
  if(from===to)progress=1
  const power=wind?.value??0
  const changed=pose.from!==from||pose.to!==to||pose.progress!==progress||pose.decline!==decline||
   pose.wind!==power||pose.settled!==settled
  if(last===age&&!changed)return
  last=age
  if(changed){
   pose=sample(from,to,progress,decline)
   pose.wind=power
   pose.settled=settled
   pose.floor=-model.content.position.y-(leaves?.position.y||0)
  }
  const original=age>=1&&to.name==='auto'&&progress===1&&!decline
  if(!original)for(const step of steps)step(.33+.67*Math.max(0,age),pose)
  if(changed)for(const paint of tints)paint(pose)
  for(const [attr,rest] of saved){
   if(original)attr.array.set(rest)
   attr.needsUpdate=true
  }
 }
 return {set,dispose(){set(1);saved.length=steps.length=tints.length=0}}
}
