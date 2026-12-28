import * as T from 'three'
import {edgeStrokes} from '../../src/materials/bark-strokes.js'
import {rivenWood} from '../../src/materials/riven-wood.js'

const {sin,cos,PI,hypot,max,min,round}=Math
const {smoothstep,lerp}=T.MathUtils
const turn=2*PI
const V=(...xyz)=>new T.Vector3(...xyz)

// Each station describes the spine and two independent half-widths.
function section(path,t,hardness=0){
 const last=path.length-1,q=max(0,min(1,t))*last,i=min(last-1,Math.floor(q)),f=q-i
 const a=path[max(0,i-1)],b=path[i],c=path[i+1],d=path[min(last,i+2)]
 return b.map((v,k)=>{
  const curve=v+.5*f*(c[k]-a[k]+f*(2*a[k]-5*v+4*c[k]-d[k]+f*(3*(v-c[k])+d[k]-a[k])))
  return lerp(curve,lerp(v,c[k],f),hardness)
 })
}


// The underside is buried. A plate rises from two flared heels through
// concave cheeks to a narrow, off-centre ridge. The broken limbs use a
// separate hewn section with a long flat face and two shorter bevels.
const plate=[
 [0,-.763],[.437,-.691],[.682,-.626],[.768,-.455],[.581,-.117],[.648,.178],
 [.566,.47],[.463,.876],[.165,.993],[-.434,.909],[-.59,.62],[-.545,.277],
 [-.548,-.014],[-.737,-.294],[-.831,-.546],[-.53,-.712],[0,-.763]
]
// A standing fin carries the trunk into the bank. Its outside cheek
// flares into the soil. On the low shelves a ripped lip interrupts
// the flattened top, so neighbouring ridges catch the sun separately.
const fin=[
 [0,-.94],[.56,-.89],[.75,-.74],[.59,-.42],[.35,-.29],[.45,.21],
 [.33,.71],[.26,.93],[.07,1.12],[-.25,.95],[-.5,.46],[-.66,.21],
 [-.65,-.08],[-.94,-.46],[-1.04,-.71],[-.65,-.88],[0,-.94]
]
const ledge=[
 [0,-.86],[.49,-.83],[.87,-.65],[.92,-.33],[.76,-.19],[.65,.23],
 [.41,.63],[.29,.74],[.19,.56],[.047,.93],[-.33,.79],[-.61,.68],
 [-.76,.169],[-.72,-.29],[-.97,-.64],[-.55,-.82],[0,-.86]
]
// The heavy root in the approach has one broad sawn cheek. Its narrow
// bevel ends before the heel, where the side disappears into the turf.
const apron=[
 [0,-.82],[.49,-.68],[.81,-.62],[.86,-.34],[.72,-.06],[.6,.22],
 [.51,.77],[.32,.92],[.12,.84],[-.16,.53],[-.41,.56],[-.47,.39],
 [-.61,.16],[-.71,-.15],[-.83,-.57],[-.53,-.81],[0,-.82]
]
const plank=[
 [-.945,-.15],[-.81,-.61],[-.47,-.84],[-.13,-.864],[.24,-.84],
 [.74,-.722],[.891,-.548],[.907,-.129],[.926,.307],[.872,.664],[.536,.814],
 [.24,.877],[-.02,.906],[-.33,.884],[-.81,.819],[-.931,.564],[-.945,-.15]
]
function crossSection(shape,u){
 const q=(u-Math.floor(u))*16,j=Math.floor(q),f=q-j
 const a=shape[(j+15)%16],b=shape[j],c=shape[j+1],d=shape[(j+2)%16]
 const x=lerp(b[0],c[0],f),y=lerp(b[1],c[1],f)
 // Keep the plane through the middle of the facet, turning only at the lip.
 const e=.12+.88*smoothstep(f,.04,.29),l=.88*smoothstep(f,.83,1)
 const nx=lerp(lerp(b[1]-a[1],c[1]-b[1],e),d[1]-c[1],l)
 const ny=lerp(lerp(a[0]-b[0],b[0]-c[0],e),c[0]-d[0],l)
 return [x,y,nx,ny]
}

// One indexed surface for the wood, with independent charts for the bark
// and cut ends. Normal seams are joined only between matching bark edges.
function timber(seed,heightAt,detail,variant){
 const points=[],grain=[],wood=[],mass=[],flow=[],indices=[],weld=[]
 function rand(){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 function point(v,u,t,core,adapt,axis,cut=0,stem){
  const y=heightAt?.(v.x,v.z)??0
  const h=v.y,follow=adapt
  const i=points.length/3
  // Standalone assets rest on a display plane. Compress their buried
  // section so the gallery's bounding-box alignment preserves contact.
  points.push(v.x,(heightAt||h>=0?h:h*.045)+follow*y,v.z)
  wood.push(h-(1-follow)*y,core,cut)
  grain.push(u,t)
  axis.normalize()
  mass.push(axis.x,axis.y,axis.z)
  if(stem)flow.push(stem.x,stem.y,stem.z)
  else if(Math.abs(axis.y)>.92)flow.push(1,0,0)
  else flow.push(0,1,0)
  return i
 }
 function ring(n,sample,previous,reverse=false){
  const start=points.length/3
  for(let i=0;i<=n;i++){
   sample(i%n,i/n)
   if(!i||previous===undefined)continue
   const a=previous+i-1,b=start+i-1
   if(reverse)indices.push(a,b,a+1,b,b+1,a+1)
   else indices.push(a,a+1,b,b,a+1,b+1)
  }
  weld.push([start,start+n])
  return start
 }
 function close(n,last,centre,invert=false){
  for(let i=0;i<n;i++){
   if(invert)indices.push(last+i+1,last+i,centre)
   else indices.push(last+i,last+i+1,centre)
  }
 }
 // Reuse positions at a fracture, but give its face planar grain coordinates.
 // Sharing the longitudinal UVs here would pull one whole wrap into a fan.
 function endGrain(n,row,centre,normal,right,up,adapt,depth,invert=false,inside=false){
  const delta=V()
  const mid=point(centre,0,0,inside?-1.07:.66,adapt,normal,1,right)
  const offset=V().fromArray(points,mid*3)
  for(let i=0;i<=n;i++){
   delta.fromArray(points,(row+i)*3)
   points.push(delta.x,delta.y,delta.z)
   delta.sub(offset)
   grain.push(delta.dot(right),delta.dot(up))
   wood.push(wood[(row+i)*3],inside?-.89:.31+depth*.23,depth>.45&&!inside ? .58 : 1)
   mass.push(normal.x,normal.y,normal.z)
   flow.push(right.x,right.y,right.z)
  }
  weld.push([mid+1,mid+n+1])
  let rim=mid+1
  if(variant==='hero'&&depth>.45&&!inside){
   // A fractured lip steps down to an almost planar inner section.
   // The notch ends at the rim, so the cap cannot read as a pinwheel.
   for(const radius of [.71,.28]){
    rim=ring(n,i=>{
     const cut=mid+1+i
     const scale=radius*(1+.051*sin(i*4.7))
     delta.fromArray(points,cut*3).sub(offset)
     const x=delta.dot(right)*scale,y=delta.dot(up)*scale
     // A broken end separates in narrow, offset shelves. Carry
     // these through the cut, independent of the lighting direction.
     const step=sin(3.7*x+.61*y)+.39*sin(8.5*x-1.78*y)
     const z=(radius<.5?0:delta.dot(normal)*.35+.035*sin(i*2.6))+
      min(.121,depth*.12)*(.5*step+.35*Math.tanh(step*7))
     const p=offset.clone().addScaledVector(right,x).addScaledVector(up,y).addScaledVector(normal,z)
     p.y-=adapt*(heightAt?.(p.x,p.z)??0)
     point(p,x,y,.53+.11*radius,adapt,normal,1-.28*radius,right)
    },rim,invert)
   }
  }
  close(n,rim,mid,invert)
 }

 // Each patch starts inside a triangle on a ledge. The small folds share
 // the wood mesh, including its shadow and its terrain displacement.
 function barkFlake(n,prev,row,phase,j,root){
  let state=(phase*139341+j*397315)>>>0
  const r=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
  if(r()>(root ? .12 : .037)*detail)return
  const side=Math.floor(n*(root ? .23+.54*r() : r()))
  const a=V().fromArray(points,(prev+side)*3)
  const along=V().fromArray(points,(row+side)*3).sub(a)
  const across=V().fromArray(points,(prev+side+1)*3).sub(a)
  const axis=across.clone().cross(along).normalize()
  const h=wood[(prev+side)*3]
  if(h<(root ? .47 : 3.1)||axis.y<-.23)return
  const stem=along.clone().normalize()
  const anchor=a.clone().addScaledVector(along,.17+.58*r()).addScaledVector(across,.19*r())
  const size=.227+min(.85,.189+h*.162)*r()
  const run=stem.clone().multiplyScalar(root?-size:size),rise=axis.clone().multiplyScalar(.158*size)
  const edge=axis.clone().cross(run).multiplyScalar(.143)
  const u=r()*16,v=r()*8,tint=.16+.29*r()
  const add=(x,y,z)=>point(anchor.clone().addScaledVector(run,x).addScaledVector(edge,y)
   .addScaledVector(rise,z),u+.27*y*size,v+size*x,tint,0,axis,0,stem)
  const start=add(-.39,0,-.47)
  add(.13,-.91,.29)
  add(.28,.12,1)
  add(.14,.76,.4)
  add(.71,.24,.38)
  add(.83,-.24,.12)
  for(const i of [0,1,2,0,2,3,3,2,4,2,5,4,1,5,2])indices.push(start+i)
 }

 // Lift a long, split plate on a selected turn. It follows the individual
 // cross sections of the wood and grows out of them at both shoulders.
 function peel(rings,profile,[u,from,to,rise,width,tone]){
  let i=1
  for(let k=2;k<profile.length-1;k++){
   if(Math.abs(profile[k][3]-u)<Math.abs(profile[i][3]-u))i=k
  }
  const last=rings.length-1
  const start=round(from*last),end=round(to*last),span=Math.abs(end-start)
  if(span<2)return
  let prev
  for(let j=0;j<=span;j++){
   const r=j/span,id=rings[start+j*Math.sign(end-start)]+i
   const o=V().fromArray(points,3*id),axis=V().fromArray(mass,3*id)
   const across=V().fromArray(points,3*(id+1)).sub(V().fromArray(points,3*(id-1))).normalize()
   const f=V().fromArray(flow,3*id)
   const extent=width*(.073+.98*sin(PI*r)+.066*cos(r*12))
   const lift=rise*(.67*smoothstep(r,.17,.79)+.23*r)
   prev=ring(5,k=>{
    const [x,h,s]=[[-.98,-.32,-.71],[-.55,.49,.13],[.36,1,.55],[.84,.73,.11],[1,-.12,-.52]][k]
    const run=r>.76?(k===2?.68:k===3?.19:-.22)*width*Math.sign(end-start):0
    const v=o.clone().addScaledVector(across,(x+.26*r)*extent).addScaledVector(f,run)
    v.addScaledVector(axis,h*lift-.274*width*(1.-r))
    const n=axis.clone().addScaledVector(across,x*.86).normalize()
    point(v,grain[2*id]+extent*x,grain[2*id+1]+run,tone+s*.56,0,n,0,f)
   },prev,end<start)
   if(j&&j<span)continue
   const mid=o.clone().addScaledVector(axis,lift*.33)
   const n=f.clone().multiplyScalar((j?1:-1)*Math.sign(end-start))
   const a=point(mid,0,0,.44,0,n,.82,across)
   close(5,prev,a,j===0)
  }
 }

 function sweep(path,{n=18,steps=17,tear=0,root=false,ripple=1,heart=0,side,slips=[],shape=root?plate:plank}={}){
  const count=n
  const divisions=max(6,round(count*detail))
  const density=count<25 ? .72 : .86
  steps=max(path.length-1,round(steps*detail*density))
  const phase=turn*rand(),offset=36*rand(),bias=rand()*24
  const last=path.length-1
  const axis=V(...path[last]).sub(V(...path[0]))
  const across=side?V(...side):V(axis.z,0,-axis.x).normalize()
  const radius=path[0][3]*.39+path[last>>1][3]*.61
  const width=max(.42,turn*radius)
  // Changes to sample density must not reroll the next limb.
  const spokes=Array.from({length:count},(_,i)=>{
   const a=i*turn/count-(root?PI/2:PI)
   return [a+.49*(rand()-.5)*turn/count,rand()-.5,rand()-.5]
  })
  // A check is a narrow V-section between two raised, unequal lips.
  // It follows the twisting bundle and dies out at both ends. The extra
  // rails use the same chart as the surface before it was split.
  const profile=[]
  for(let i=0;i<divisions;i++){
   const [a,k,s]=spokes[round(i*count/divisions)]
   const cleft=shape!==apron&&divisions>=16&&(!root||sin(a)>-.1)
    &&(i+Math.floor(phase))%(root?12:17)===1
   // Split only one cheek of the forward buttress. Insert the two lips
   // in the same rings as the wood, so the scar can pinch shut at both ends.
   if(shape===apron&&i===round(divisions*.307)){
    for(const [shift,bite] of [[-.009,.09],[0,-1],[.014,.16]])
     profile.push([a+turn*shift,k,s,i/divisions+shift,bite])
    continue
   }
   const spread=.328*turn/divisions
   if(cleft)profile.push([a-spread,k,s,(i-.32)/divisions,.45+s])
   profile.push([a,k,s,i/divisions,cleft?-1:0])
   if(cleft)profile.push([a+spread,k,s,(i+.32)/divisions,.46-s])
  }
  n=profile.length
  const hardness=shape===apron ? .37 : root ? .83 : .842
  const p=t=>V(...section(path,t,hardness))
  const rings=[]
  let row,prev,length=0
  for(let j=0;j<=steps;j++){
   const t=j/steps,[x,y,z,w,h]=section(path,t,hardness),centre=V(x,y,z)
   if(j)length+=prev.distanceTo(centre)
   prev=centre
   const span=shape===apron ? .061 : .018
   const dir=p(t+span).sub(p(t-span)).normalize()
   // Follow the horizontal tangent through a root bend. An end-to-end
   // axis twists the whole cross section over on itself at the fork.
   const right=root&&hypot(dir.x,dir.z)>.001?V(dir.z,0,-dir.x).normalize():across
   const up=dir.clone().cross(right).normalize(),lateral=up.clone().cross(dir)
   const adapt=root?smoothstep(t,.05,.63):0
   const jag=tear*smoothstep(t,.63,1)
   const earth=root?smoothstep(t,.1,.71):0
   const buttress=shape===fin||shape===ledge||shape===apron
   const bank=buttress?smoothstep(t,.18,.58):0
   const roll=shape===apron ? -.08+.16*smoothstep(t,.58,.71)
    : buttress ? .34*sin(phase+8.9*t)+.19*cos(13.1*t-.6*phase) : 0
   // Keep the backs of the large splinters within the wall of the hollow.
   // Narrow each in its own radial plane rather than flattening the bowl.
   const inner=y>3.5&&hypot(x,z)<9?V(x,0,z).normalize():null
   const taper=inner ? .14+.86*smoothstep(t,0,min(.27,1.08/last)) : 1
   function collar(v){
    if(!inner)return
    const inset=4.27+1.08*smoothstep(v.y,6.4,19)-v.dot(inner)
    if(inset>0)v.addScaledVector(inner,.87*inset*smoothstep(v.y,3.6,6.37))
   }
   const previous=row
   row=ring(n,(i,wrap)=>{
    const [a,k,sliver,u,relief]=profile[i]
    const b=a+.13*sin(phase+4.6*t)+.054*cos(phase+9.6*t+a*3)
    const cuts=sin(5*a+phase+.51*sin(t*6))
    const ridge=root?max(0,sin(b)):0
    const r=1+.072*cuts+.081*cos(3*a-phase+t*2.3)+.102*k+.049*sin(11*t+phase+7*a)
    const notch=jag*(.41*sin(a+phase)+.14*cuts+.81*sliver)
    const hold=root?1+.145*ripple*cos(3*b+phase+.83*cos(t*7.1)):1
    let dx,dy
    let station=u
    if(shape===apron){
     const drift=.014*sin(12*t+.54)+.021*smoothstep(t,.59,.72)
     station+=drift*(1-smoothstep(Math.abs(u-.307),.032,.167))
    }
    const [px,py,nx,ny]=crossSection(shape,station)
    const twist=.113*sin(phase+t*6.1)+.051*cos(phase+3.8*t)
    const lift=1+.078*cos(phase+7*t+2*a)+.051*sliver
    if(shape===apron){
     // A local fracture takes a bite out of the long upper edge. The
     // two adjacent planes share one contour, with no raised strips.
     const cut=(1-smoothstep(Math.abs(t-.569+.109*px),.004,.061))*max(0,py)
     const split=(1-smoothstep(Math.abs(t-.62),.032,.099))*max(0,1-17*Math.abs(u-.314))
     dx=w*(px*(.97+.08*cuts)-roll*py-.17*cut-.12*split)
     dy=h*(py*lift+roll*px-.315*cut+.052*k-.08*split)
    }else if(root){
     const tilt=.15*sin(phase+4.1*t)+.068*sin(phase+10*t)
     const ridge=max(0,py)
     // A short side shear breaks the ridge in its own grain direction.
     const nick=Math.abs(t-(.49+.164*sin(phase))+.071*px)
     const chip=(1-smoothstep(nick,.014,.118))*(.62+.38*cos(phase+a))
     dx=w*(px*(1+.138*earth)*hold+.074*(k+.56*cuts)*ridge+tilt*py-.16*chip*ridge-roll*py)
     dy=h*(py*lift+.052*cuts*ridge+.051*k-.105*earth-.38*chip*ridge+roll*px)
    }else{
     const tip=1-.184*smoothstep(t,.27,.96)
     dx=(px-twist*py)*w*r*tip
     dy=(py+twist*px)*h*lift*(1-.14*t)
    }
    const v=centre.clone().addScaledVector(lateral,dx*taper).addScaledVector(up,dy*taper).addScaledVector(dir,notch)
    const open=smoothstep(t,.04,.25+.29*(.5+k))*(1-smoothstep(t,.77+.17*sliver,1))
    const gap=shape===apron ? smoothstep(t,.393,.53)*(1-smoothstep(t,.63,.793)) : open
    const bite=relief*gap*min(h*.29,.12+.125*(.5+k))*(.84+.28*sin(phase+21*t+3*a)+.19*cos(t*37+a))
    v.addScaledVector(lateral,cos(b)*bite).addScaledVector(up,sin(b)*bite)
    if(root){
     // Stretch the buried skirt down to the slope without stretching
     // the dry top of the root or flattening its broken tip.
     v.y-=bank*(1-smoothstep(py,-.79,.06))*max(0,y-.43)*.09
     const arch=shape===fin ? smoothstep(t,.22,.44)*(1.-smoothstep(t,.52,.68)) : 0
     v.y+=min(0,sin(b))*earth*(.61+.36*h-arch*(.51+.29*h))
     const sink=shape===apron ? .39 : 1
     v.y-=sink*earth*(.36+min(h,.89)*(.22*sliver+.19*sin(17*t+phase+2*a)+.133*cos(21*t-4*a)))
     const edge=smoothstep(t,.47,.82)
     v.y-=sink*edge*(.21+.31*cos(17*t+phase)+.113*sin(5*a+phase))
     if(j===steps)v.y=min(v.y,-.12-.19*(.5+sliver))
    }
    collar(v)
    const axis=lateral.clone().multiplyScalar((nx-roll*ny)*h).addScaledVector(up,(ny+roll*nx)*w).normalize()
    // Below the crest a plate turns down abruptly into a shaded undercut.
    // Keep that break even when neighbouring face normals are averaged.
    if(root)axis.y-=.097*smoothstep(t,.15,.49)*(1-smoothstep(ridge,.27,.95))
    const radial=V(v.x-.03*y,.085+earth*3.72,v.z).normalize()
    const stem=1-smoothstep(hypot(x,z),6,11.4)
    const branch=1-smoothstep(y,17.76,21.72)
    const weight=root ? .098+.167*(1-earth) : .087+.132*branch+.128*stem
    axis.lerp(radial,weight).normalize()
    const weather=heart+.042*k+.46*smoothstep(t,.87,1)*min(tear,1)+gap*min(0,relief)*.67
    point(v,offset+(wrap===1?1+u:u)*width,bias+length+notch,weather,adapt,axis,0,dir)
   },row)
   rings.push(row)
   if(j>1&&j<steps&&count>=13)barkFlake(n,previous,row,phase,j,root)
   if(!j){
    const back=dir.clone().negate(),base=centre.clone()
    collar(base)
    endGrain(n,row,base,back,lateral,up,adapt,0,true)
   }
   if(j===steps){
    centre.addScaledVector(dir,-.19*tear)
    if(root)centre.y=min(-.31,centre.y-.47)
    collar(centre)
    endGrain(n,row,centre,dir,lateral,up,adapt,tear)
   }
  }
  // Give each flute its share of the real perimeter. Even the steep
  // walls of a groove retain visible grain at walking distance.
  if(root){
   const a=V(),b=V()
   let u=offset
   for(let i=0;i<=n;i++){
    let arc=0
    for(const ring of rings){
     grain[2*(ring+i)]=u
     if(i<n)arc+=a.fromArray(points,3*(ring+i)).distanceTo(b.fromArray(points,3*(ring+i+1)))
    }
    u+=arc/rings.length
   }
  }
  for(const split of slips)peel(rings,profile,split)
 }

 function geometry(){
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(grain,2))
  g.setAttribute('wood',new T.Float32BufferAttribute(wood,3))
  g.setAttribute('growth',new T.Float32BufferAttribute(mass,3))
  g.setAttribute('flow',new T.Float32BufferAttribute(flow,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  const normal=g.attributes.normal,v=V(),w=V()
  for(const [a,b] of weld){
   v.fromBufferAttribute(normal,a).add(w.fromBufferAttribute(normal,b)).normalize()
   normal.setXYZ(a,v.x,v.y,v.z);normal.setXYZ(b,v.x,v.y,v.z)
  }
  return g
 }
 return {rand,sweep,ring,point,close,endGrain,peel,geometry}
}

// A ragged, hollow perimeter. Split heights wrap around the full tree so
// the near teeth conceal a lower, scooped-out bowl, including on a flyover.
const breakLine=[
 [-90,12],[-81,13],[-71,11],[-61,15.9],[-58,14],[-51,17],[-43,13],
 [-36,15],[-21,16],[-12,13],[-5,15],[6,12.9],[15,15.1],[22,14],
 [30,19.1],[36,17.1],[45,18],[51,16],[56,19.5],[62,19.9],[67,19.3],
 [70,19.68],[76,20.28],[79,19.73],[86,21.47],[90,21.11],[97,19.35],
 [100,18.4],[103,18.22],[106,16.76],[112,13.41],[119,11.37],[126,16.4],
 [131,19.82],[135,19.6],[140,17.66],[144,19.2],[149,16.61],[151,15.7],
 [156,17.98],[161,16.31],[165,17.61],[169,15.51],[176,16.9],[183,13.8],
 [188,14.8],[201,12.1],[213,14.3],[219,11.7],[225,12.9],[238,15.1],
 [248,13.4],[255,16.7],[258,15.8],[263,11.3],[270,12]
]

function bole({ring,point,rand,close,endGrain},detail){
 const n=round(156*detail),steps=round(28*detail)
 const phase=turn*rand()
 const rays=Array.from({length:156},(_,i)=>{
  const angle=-90+360*i/156
  const k=breakLine.findIndex(([a])=>a>angle)
  const [a,low]=breakLine[k-1],[b,high]=breakLine[k]
  return [angle*PI/180,lerp(low,high,(angle-a)/(b-a))+.75*(rand()-.5),
   rand()-.5,rand()-.5,rand()]
 })
 const spokes=Array.from({length:n},(_,i)=>rays[Math.round(i*156/n)])
 // Broad longitudinal flutes grow out of the buttresses. A narrow groove
 // inside a flute carries the split down the grain, well below its lip.
 // The same long folds shape the wall and turn its normals. Keep a
 // short bevel at the crest and broader, quieter faces between crests.
 const bevel=.414,peak=1/hypot(1,bevel)
 const fold=(a,y)=>11*a-.06*y+phase
 const surface=(i,t)=>{
  const [a,tip,k,b,groove]=spokes[i]
  const y=lerp(-.68,tip,t)
  const twist=.036*sin(y*.26-.2)+.06*smoothstep(y,10,23)
  const phi=a+twist+.018*cos(9*a+y*.47)+.018*k
  const ridge=cos(fold(a,y))
  const radial=6.12+2.07*(1-smoothstep(y,-4,8))+.26*sin(y*.37)
    +.49*sin(a*5+phase+y*.07)+.38*Math.asin(peak*ridge)
    +.089*sin(19*a+phase+.21*y)
    +.15*k-.26*max(0,1-8*groove)+.048*sin(y*1.3+23*a)
  const lean=-1.19+.073*y+.61*sin(.3*y-1.3)+.18*max(y-16,0)
  const x=lean+cos(phi)*radial+.55*b*smoothstep(y,11,19)
  const z=-.34+.41*sin(y*.37)+sin(phi)*radial*1.15
  return V(x,y,z)
 }
 let top
 for(let j=0;j<=steps;j++){
  top=ring(n,(i,u)=>{
   const v=surface(i,j/steps)
   const a=spokes[i][0],s=sin(fold(a,v.y))
   // Use the slope of asin(peak*cos(fold)) for the broad face.
   const face=a+.235*s/hypot(bevel,s)
   point(v,u*turn*6,v.y,.45*smoothstep(j/steps,.94,1),1-smoothstep(v.y,0,6),V(cos(face),.04,sin(face)))
  },top,true)
  if(!j)close(n,top,point(V(0,-.8,0),0,0,0,0,V(0,-1,0)))
 }
 // A separate band follows the rough edge across the thickness of the
 // shell. Do not stretch a single row of bark over a horizontal split.
 const lip=(i,a,k,b)=>{
  const v=surface(i,1),d=.71+.47*k+.13*cos(a*4)
  v.x-=d*cos(a)
  v.z-=d*sin(a)
  v.y-=.25+.56*b
  return v
 }
 let edge
 for(let k=0;k<2;k++){
  edge=ring(n,i=>{
   const [a,,noise,b]=spokes[i]
   const v=k?lip(i,a,noise,b):surface(i,1)
   point(v,v.x,v.z,.63,0,V(.17*cos(a),1,.17*sin(a)),1)
  },edge,true)
 }
 top=undefined
 for(let j=1;j<=11;j++){
  const t=(j-1)/10
  top=ring(n,(i,u)=>{
   const [a,,k,b]=spokes[i]
   const v=lip(i,a,k,b)
   const y=lerp(v.y,6.4+.27*sin(9*a),t)
   v.lerp(surface(i,(y+.68)/(spokes[i][1]+.68)),t*.45)
   v.y=y; v.x*=1-.51*t; v.z*=1-.49*t
   point(v,u*turn*6,v.y,lerp(.6,-1.16,smoothstep(t,0,.76)),0,V(-cos(a),.4,-sin(a)))
  },top,true)
 }
 // Spalled wood collects on the sloping sides, above a small core.
 for(let j=1;j<=3;j++){
  const t=j/3
  top=ring(n,(i,u)=>{
   const [a,,k,b]=spokes[i]
   const r=3.21-1.92*t+.15*sin(9*a)+.21*k
   const h=6.24+.38*sin(3*a+2*t)+.25*b+.81*max(0,sin(8*a))*sin(t*PI)-.84*t
   point(V(-.31+cos(a)*r,h,sin(a)*r*1.04),u*turn*6,h-1.6*t,-.81,0,V(-cos(a),1,-sin(a)))
  },top,true)
 }
 endGrain(n,top,V(-.3,5.21,0),V(0,1,0),V(1,0,0),V(0,0,1),0,.3,true,true)
}

function crown({sweep}){
 const tine=(path,n,tear,heart=0)=>sweep(path,{n,tear,heart,side:[0,0,1],steps:2*path.length+4})
 // The rear wall comes away in three planks. Keep the highest one offset
 // from the front teeth so the opening reads from the far bank too.
 tine([[1.8,8,-2,3.5,4.1],[3.2,12.8,-2.6,3.76,3.65],[4.6,17,-2.9,3.28,3.22],
       [6.41,19.73,-2,2.16,2.49],[9.16,21.84,-1.42,1.76,1.78],[11.29,24.76,-.91,1.29,1.24]],33,1.35)
 tine([[3.4,11,-2.8,2.9,3.2],[6.2,17.3,-1.7,2.27,1.85],[9.4,20.8,-1.6,1.87,1.43],
       [12.68,23.48,-1.48,.83,.49]],19,.73)
 tine([[2.2,13,-.8,2.1,1.89],[4.7,18.5,.35,1.45,1.25],[7.18,20.83,.24,1.1,.89],
       [9.36,22.94,.48,.66,.44]],18,.95,.28)
 // Broken bough with the underside scalloped out and a narrow second fork.
 tine([[2.2,8.72,.6,3.1,3.45],[5.4,11.76,1.2,2.81,2.7],[7.25,13.31,.45,2.44,1.97],
       [10.98,14.76,.63,1.83,1.69],[15.02,15.62,.66,1.49,1.51],[18.87,18.37,.8,1.07,.97]],30,1.28)
 tine([[10,14.7,.67,1.41,1.21],[13.7,15.32,1.14,1.39,1.07],[15.78,15.17,1.37,1.08,.89],
       [16.28,14.61,1.55,.75,.58],[17.89,14.4,1.69,.6,.41],[19.67,13.42,1.87,.44,.27]],17,.81)
 tine([[11.4,15.39,.42,.61,.89],[13.66,16.56,.93,.83,.68],[14.85,17.53,.98,.39,.37]],11,.49)
 tine([[12.24,15.85,.09,.84,.95],[16.27,17.21,-.51,.86,.78],[19.89,18.03,-.82,.61,.48]],13,.62)
 tine([[4.71,10.11,2.33,1.79,1.71],[6.7,12.53,2.9,1.23,1.34],[9.6,14.37,2.33,.96,.77],
       [11.04,14.91,1.86,.64,.53],[11.68,15.75,1.57,.39,.29]],15,.51)
 // Uneven front lips. A small split interrupts the high central bastion.
 tine([[-5.37,9,2.11,2.23,1.85],[-5.32,14,2.52,2.05,1.66],[-4.46,17.13,3.13,1.41,1.2],
       [-3.71,19.49,3.12,1.19,.88]],22,1.36,.14)
 tine([[-5.4,10,2.63,1.32,1.17],[-5.3,15.7,3.79,.86,.68],[-4.57,18.46,3.65,.57,.52]],12,.7,.31)
 tine([[-6.02,8.2,1.69,1.81,1.34],[-6.64,11.23,2,1.53,1.16],[-6.71,14.8,1.8,.86,.81],
       [-6.39,16.35,1.81,.74,.78]],15,.69,.22)
 tine([[-.33,7.03,4.38,1.44,1.21],[-.34,13.4,5.64,1.73,1.52],[.21,17.7,5.46,1.52,1.61],
       [.46,20.14,5,1.31,1.42],[.88,21.85,5.23,1.36,1.27],[1.23,22.44,5.31,1.19,1.04]],24,1.48,.07)
 tine([[.51,10.11,5.61,1.19,.96],[1.19,16.3,6.09,1.41,.96],[1.47,19,5.62,1.18,1.06],[2.04,20.82,5.52,.81,.72]],15,.65)
 tine([[3.7,4,-3,2.81,2.5],[4.98,10.6,-4.28,1.66,1.86],[6.8,14.19,-6.83,1.07,.93],
       [7.9,15.4,-7.86,.42,.48]],15,1.1)
}

function fractures({sweep}){
 const lip=(path,n=11,tear=.49)=>sweep(path,{n,steps:12,tear,heart:.36,side:[0,0,1]})
 lip([[-5.88,10.4,-1,1.37,1.33],[-6.42,13.1,.41,.87,.81],[-6.28,16.61,.53,.47,.57],
      [-6.21,17.45,.68,.26,.24]],13,.61)
 lip([[-3.12,10.3,3.43,1.11,1.21],[-2.99,14.6,4.74,.97,.95],[-2.44,14.79,4.74,.59,.61],
      [-2.51,16.08,4.68,.38,.32]],13,.54)
 lip([[1.65,13.8,3.18,1.64,1.17],[2.86,17.23,4.14,1.23,.91],
      [3.03,18.46,4.11,.69,.58],[3.21,19.8,3.7,.46,.44]],12,.57)
 lip([[4.72,11.89,2.11,1.8,.96],[5.34,14.87,2.24,1.46,1.23],[5.41,16.6,1.78,1.04,1.26],
      [6.37,18.81,1.42,.74,.41],[7.09,19.91,1.26,.29,.24]],16,.67)
 lip([[7.43,20.4,-.95,.83,.82],[8.84,21.71,-.41,.68,.71],
      [10.44,22.75,.45,.47,.57],[11.04,22.95,.41,.31,.27]])
 lip([[13.08,15.2,.13,.74,.51],[14.82,16.33,1.41,.53,.31],[15.26,17.08,1.49,.28,.27]])
 lip([[14.69,15.43,1.13,.8,.71],[16.71,15.21,1.97,.53,.49],[17.37,14.87,2.46,.38,.27]])
 lip([[7.45,12.92,1.44,1.13,.95],[9.53,13.68,1.84,.77,.67],[12.86,14.1,2.39,.17,.16]])
 lip([[3.32,6.32,5.17,1.43,1.03],[2.88,11.15,5.59,1.15,1.34],
      [2.94,15.73,5.84,1.23,1.05],[3.27,18.26,5.12,.79,.73],[3.57,21.18,4.81,.87,.86]],19,.72)
 lip([[-2.86,6.94,4.66,1.51,1.12],[-2.79,10.61,6.14,1.17,1.33],[-2.27,12.2,6.21,.84,.85],
      [-1.91,13.15,6.19,.66,.51]],14,.81)
 // Small remnants of the fork break the outer silhouette on both sides.
 lip([[6.13,14.37,.74,1.08,.74],[8.14,15.39,1.51,.88,.67],[9.17,15.91,1.08,.44,.36]],10,.45)
 lip([[10.64,14.62,1,.93,.77],[12.11,16.4,1.31,.41,.41],[12.38,17.18,1.46,.31,.34]],9,.39)
 lip([[13.62,15.99,1.12,.79,.65],[14.99,17.03,1.57,.47,.38],[16.51,17.86,1.83,.37,.29]],10,.53)
 lip([[14.34,15.83,1.09,.79,.65],[15.96,15.89,1.46,.52,.53],[17.34,15.34,1.76,.29,.25]],9,.47)
 lip([[16.41,14.79,1.41,.57,.42],[17.77,14.56,2.09,.43,.37],[18.1,14.36,1.96,.36,.29]],8,.44)
 lip([[11.18,14.43,.51,.64,.45],[12.13,13.82,.87,.63,.24],[12.83,13.33,1,.19,.13]],8,.39)
 lip([[6.55,20.34,-.11,.92,.74],[7.47,21.62,.21,.87,.75],[7.68,22.21,.17,.32,.43]],10,.59)
 lip([[-3.36,5.82,7.24,1.04,.72],[-3.93,7.61,8.04,.88,.74],[-3.53,8.91,7.62,.34,.21]],12,.41)
 lip([[-6.91,5.01,5.27,.98,.64],[-6.54,6.89,6.08,.56,.47],[-6.06,8.64,6.17,.31,.33]],11,.61)
 lip([[-6.43,7.41,1.1,1.38,.88],[-7.29,10.31,1.53,.96,.79],[-7.25,13.43,1.47,.65,.48],
      [-7.01,15.66,1.53,.21,.22]],12,.52)
 lip([[-8.21,5.62,3.86,1.07,.76],[-8.33,7.01,4.58,.77,.51],[-8.03,8.73,4.32,.26,.18]],11,.45)
 lip([[-13.41,3.55,5.38,.85,.55],[-12.35,4.12,5.64,.52,.32],[-11.58,4.81,5.73,.17,.16]],9,.46)
 lip([[-3.24,2.82,8.61,.88,.93],[-2.82,4.43,9.01,.61,.52],[-2.76,5.96,8.53,.28,.37]],11,.36)
 lip([[-.24,16.81,5.51,1.42,.97],[.19,19.11,5.62,.87,.59],[.69,21.45,5.31,.32,.29]],11,.43)
 lip([[1.41,14.6,5.46,1.04,.81],[1.19,16.67,6.69,.74,.51],[1.54,19.13,6.81,.41,.38],
      [1.79,19.8,6.71,.18,.14]],11,.51)
}

// Root plates double as the outside flutes of the trunk. The high point
// of each plate belongs to the wood above the break in slope, not its toe.
const buttresses=[
 [[-5.12,13.68,1.62,1.43,1.08],[-6.39,8.76,2.04,2.29,1.61],[-9.14,5.26,3.36,2.54,1.81],
  [-11.16,4.32,4.17,2.79,1.51],[-14.74,2.91,5.82,2.6,1.53],[-18.45,2.44,7.66,2.49,1.33],
  [-22.73,1.67,8.29,2.67,1.14],[-26.48,.95,9.76,1.72,.83],[-33.71,-.53,13.86,.75,.51]],
 [[-3.89,14.82,3.53,.86,1.08],[-5.64,9.54,4.54,1.78,1.26],[-6.76,5.01,5.79,1.87,1.46],
  [-9.82,2.74,7.61,2.19,1.09],[-12.11,1.78,8.44,2.28,1.07],[-16.43,1.03,8.97,1.82,.79],
  [-22.74,-.61,6.73,.66,.41]],
 [[-1.42,13.47,4.64,1.41,1.17],[-2.39,10.11,5.68,1.84,1.38],[-3.71,7.33,7.48,1.91,1.47],
  [-5.32,5.06,9.74,1.99,1.81],[-8.42,3.78,11.53,2.23,1.52],[-11.32,1.92,13.69,1.92,1.21],
  [-13.82,1.02,15.62,1.45,.78],[-15.83,.61,17.43,.87,.49],[-20.71,-.52,18.61,.33,.34]],
 [[.34,15.51,4.59,1.55,.93],[-.03,10.78,5.53,1.77,1.12],[-.58,7.48,6.4,1.97,1.09],
  [-.73,3.73,8.42,1.67,1.17],[.94,2.25,11.48,2.4,1.04],[2.16,1.71,14.29,2.01,.92],
  [4.21,.72,16.8,1.41,.55],[9.71,-.51,18.49,.32,.33]],
 [[2.91,12.5,3.41,1.42,.87],[3.43,9.27,4.84,2.13,1.42],[3.77,5.72,5.43,2.21,1.45],
  [6.84,2.69,7.15,2.88,1.61],[9.46,1.31,8.61,2.26,1.16],[13.79,.66,11.23,1.25,.84],
  [16.11,-.71,12.5,.58,.53]],
 [[4.48,12.26,.81,2.11,1.27],[5.94,10.37,.78,2.7,1.46],[6.42,8.52,1.06,2.87,1.41],
  [7.73,5.88,3.07,2.62,1.32],[11.28,3.5,4.38,2.77,1.46],[15.71,1.59,5.65,1.78,1.17],
  [18.29,.81,6.32,1.34,.94],[24.64,-.62,6.08,.59,.42]],
 [[3.48,13.41,-1.8,3.28,.97],[5.52,8.75,-2.24,3.05,1.78],[7.42,5.97,-3.87,2.71,2.14],
  [12.31,3.01,-4.68,3.02,1.67],[18.9,1.13,-1.9,2.17,1.16],[23.7,.26,1.3,1.13,.78],
  [26.9,-.35,-.35,.46,.61]],
 [[2.54,12,-3.9,1.86,1.29],[3.1,6.72,-6.36,2.3,2.24],[5.8,4.28,-10.2,2.53,1.61],
  [6.61,2.92,-12.46,2.32,1.56],[10.74,1.27,-14.76,1.77,1.14],[14.25,-.39,-17.7,.47,.56]],
 [[.31,10.92,-4.17,1.62,1],[-.51,7.55,-6.11,2.27,1.94],[.31,4.23,-9.21,2.14,1.43],
  [-2.91,2.49,-13.51,2.27,1.51],[-4.93,1.23,-17.42,1.36,1.18],[-5.21,-.43,-22.72,.52,.71]],
 [[-2.93,12.4,-3.3,2.43,1.08],[-3.8,9.3,-4.9,2.64,2.46],[-6.11,6.32,-7.23,2.41,2.56],
  [-9.88,3.13,-10.37,2.64,2.12],[-11.12,1.76,-14.3,1.72,1.72],[-15.82,-.41,-18.79,.42,.46]],
 [[-4.99,12.1,-1.23,1.92,1.61],[-6.47,7.88,-1.86,2.44,2.04],[-9.83,5.82,-3.36,2.23,2.01],
  [-13.67,1.1,-2.97,2.21,.87],[-15.76,.41,-3.11,1.42,.61],[-20.16,.36,-4.11,1.05,.65],
  [-24.63,-.35,-8.62,.61,.74]]
]

function roots({sweep,rand}){
 const splinters={
  0:[[.42,.14,.36,.28,.34,.13],[.34,.53,.401,.29,.31,.21],[.55,.8,.62,.18,.26,.11]],
  2:[[.412,.11,.41,.33,.32,.18],[.327,.487,.604,.151,.372,.146],[.598,.48,.26,.33,.36,.08]],
  3:[[.593,.15,.43,.28,.37,.27]],
  4:[[.583,.32,.64,.24,.52,.25]],
  6:[[.381,.24,.51,.41,.42,.14]],
  8:[[.411,.51,.22,.39,.44,.27]],
  10:[[.629,.62,.32,.34,.41,.06]]
 }
 for(const [i,path] of buttresses.entries()){
  const shape=[ledge,plate,fin,plate,ledge,fin,ledge,plate,fin,ledge,plate][i]
  sweep(path,{n:i<6?32:24,steps:path.length*4,root:true,shape,slips:splinters[i],ripple:i===3 ? .44 : .74})
  if(i<6)continue
  const tail=path.at(-1),d=hypot(tail[0],tail[2]),dx=tail[0]/d,dz=tail[2]/d
  for(const sign of [-1,1]){
   if(sign===1&&(i===6||i===10))continue
   const spread=(2.4+2.72*rand())*sign
   const fork=path.slice(-4).map(([x,y,z,w,h],k)=>{
    const cross=[0,.38,.82,1][k]*spread
    const travel=[0,.05,.53,1.61][k]
    return [x+cross*dz+travel*dx,[y*.93,.74*y,.57*y,-.61][k],z-cross*dx+travel*dz,
     [.22,.55,.58,.43][k]*w,[.31,.76,.72,.35][k]*h]
   })
   sweep(fork,{n:12,steps:12,root:true,ripple:.63})
  }
 }
 // A fork divides the apron in front. One toe goes into the turf early,
 // the other follows the earth much further towards the ford.
 const foot=(path,n=15,heart=.13,shape=plate)=>sweep(path,{n,steps:path.length*(shape===apron?5:3),root:true,heart,shape,ripple:.51})
 // Flare out at ground contact. The lower edge sinks first so the
 // crest can lose its width without forming a rounded tip.
 foot([[-2.25,8.96,4.66,.81,.72],[-2.28,5.38,7.13,1.28,1.31],
       [-2.41,3.85,9.19,1.31,1.21],[-2.36,2.61,11.81,1.54,1.31],[-3.61,1.93,14.42,1.38,1.29],
       [-5.02,1.32,16.22,1.66,1.09],[-6.93,.85,17.64,1.21,.81],[-8.12,.45,18.43,.77,.61],
       [-9.42,.28,19.12,.79,.34],[-11.46,-.56,19.94,.23,.21]],26,.13,apron)
 foot([[.13,2.73,10.26,.96,.82],[.47,2.24,12.25,.98,.98],[.68,1.82,14.03,.91,.76],
       [1.07,1.34,16.06,.69,.66],[1.84,.63,17.65,.65,.49],[3.95,-.46,19.75,.27,.43]])
 foot([[2.81,1.14,15.11,.61,.46],[4.63,1.03,16.51,.81,.79],
       [6.43,.56,16.41,.67,.56],[8.49,-.46,17.84,.34,.3]])
 foot([[-7.77,3.47,10.51,.94,.57],[-9.73,1.98,11.34,1.24,.97],
       [-13.45,1.13,11.75,.94,.87],[-15.63,.55,13.78,.73,.68],[-18.7,-.49,14.88,.32,.29]])
 foot([[-12.28,1.36,14.27,.55,.42],[-13.75,.63,15.65,.67,.54],
       [-15.77,.66,16.92,.68,.64],[-19.26,-.47,18.4,.35,.26]])
 foot([[-16.47,2.06,7.11,1.41,.93],[-19.83,1.95,9.83,1.52,1.25],
       [-21.83,1.49,10.92,1.59,1.19],[-24.81,1.18,12.71,1.14,.87],[-31.28,-.37,14.2,.61,.39]])
 foot([[5.57,3.69,6.75,1.15,.77],[7.28,1.92,9.17,1.24,1.06],
       [9.77,1.08,11.47,.93,.77],[10.67,.59,13.36,.71,.45],[13.52,-.63,15.64,.52,.31]])
 foot([[9.49,3.93,3.8,1.42,.72],[12.28,2.26,5.18,1.26,1.01],
       [15.17,1.12,6.93,1.11,.78],[19.89,.73,8.77,.91,.59],[23.14,-.78,8.95,.44,.33]])
 // Two slim ledges branch into the sheltered gap between the front plates.
 foot([[-3.32,5.19,7.75,.59,.61],[-4.66,3.39,9.41,.88,.86],[-5.13,1.82,11.62,1.04,.84],
       [-6.36,.97,13.48,.96,.73],[-10.28,-.36,15.97,.52,.34]],13,.06,ledge)
 foot([[-1.91,4.86,8.23,.61,.67],[-1.24,3.31,10.31,.79,.82],[.48,2.31,12.81,.96,.73],
       [1.89,1.66,14.04,.83,.64],[3.73,.89,15.48,.76,.62],[5.89,-.6,16.62,.39,.28]],17,.24)
 // Snapped fibres rise out of the foreground spur. Their bases penetrate
 // the upper plate so the narrow gap stays believable from either bank.
 const shard=path=>sweep(path,{n:9,steps:8,tear:.34,heart:.22,side:[1,0,0]})
 shard([[.91,1.23,14.19,.32,.29],[.61,2.13,13.61,.43,.32],
        [.62,2.78,12.71,.26,.23],[.67,3.09,12.23,.13,.079]])
 // The two smaller fibres fork at different heights and sink into turf.
 foot([[-2.49,1.46,13.86,.63,.61],[-2.56,1.09,15.26,1.06,.57],
       [-3.46,.53,16.23,.85,.44],[-4.36,.11,17.02,.66,.26],[-6.87,-.37,17.95,.25,.18]],14,.14,plate)
 foot([[-3.41,1.43,13.83,.41,.62],[-5.72,.71,14.93,.98,.51],
       [-7.12,.45,15.51,.87,.49],[-8.04,.38,16.06,.53,.42],[-9.62,-.42,16.46,.22,.16]],16,.18,fin)
}

// The silhouette is drawn in stations. The long grain follows the run of
// the wood. Each cheek has its own taper, with the fibres separating only
// at a break. Slivers share the same atlas as the main tree.
function shaft({point,ring,endGrain,rand,peel},detail,path,outline,{upright=false,angle=0,base=false,slips=[]}={}){
 const n=outline.length,last=path.length-1
 const steps=max(last,round(last*2.9*detail))
 const along=upright?V(0,1,0):V(1,0,0)
 const side=upright?V(cos(angle),0,sin(angle)):V(0,0,-1)
 const up=along.clone().cross(side)
 const phase=turn*rand(),offset=rand()*18
 const rails=outline.map(([x,y,low,high])=>[x,y,low,high,rand()-.5,rand()-.5])
 const centre=t=>{
  const [d,h,z]=section(path,t,.44)
  return along.clone().multiplyScalar(d).addScaledVector(up,h).addScaledVector(side,-z)
 }
 const axis=t=>centre(t+.023).sub(centre(t-.023)).normalize()
 const cross=(i,t)=>{
  const [u,v,low,high,r,k]=rails[i]
  const [run,h,z,w,top,bottom,shear]=section(path,t,.44)
  const end=t*t,start=(1-t)*(1-t)
  const distance=run+(low+.17*k)*start+(high+.22*r)*end
  const slope=.037*cos(phase+5.87*t+i*.74)+.056*sin(phase*.51+13.6*t+.96*i)
  const chip=1-smoothstep(Math.abs(t-(.51+.43*r)),.018,.181)
  const flute=1+slope+.094*k-(.059+.17*max(0,-k))*chip
  const foot=upright?1-smoothstep(run,-.56,1.81):0
  const spur=(i%4===2?1.04:i%4===1?.33:-.19)*foot
  const split=upright?smoothstep(t,.4,.87)*(.28+.08*k)*max(0,cos(2.13*i)):0
  const width=w*(flute+spur+split)
  const x=width*(u-shear*v)+.074*r*top
  const brokenLip=base?smoothstep(t,.59,.94)*max(0,v)*(.36*sin(i*2.51)-.15*k):0
  const y=(v<0?bottom:top)*(v+shear*u)*(flute+spur*.78+split)+brokenLip
  const p=along.clone().multiplyScalar(distance).addScaledVector(up,h+y).addScaledVector(side,x-z)
  const follow=upright?1-smoothstep(p.y,-.3,1.68):base?(1-smoothstep(p.y,-.24,1.42))*(1-smoothstep(v,-.36,.48)):0
  return {p,follow,tone:.18*r-.37*chip*max(0,-k)+.22*(start+end)}
 }
 const rings=[]
 let row,span=0
 for(let j=0;j<=steps;j++){
  const t=j/steps,d=axis(t)
  if(j)span+=centre(t).distanceTo(centre((j-1)/steps))
  const line=rails.map((_,i)=>cross(i,t))
  const normals=line.map(({p},i)=>{
   const delta=line[(i+1)%n].p.clone().sub(p)
   return delta.cross(d).normalize()
  })
  const bevel=line.map((_,i)=>normals[(i+n-1)%n].clone().add(normals[i]).normalize())
  row=ring(n*2,(index,u)=>{
   const i=index>>1,k=(i+1)%n
   const a=line[i],b=line[k]
   const blend=index%2?.49:0
   const v=a.p.clone().lerp(b.p,blend)
   const normal=index%2?normals[i]:bevel[i].clone().lerp(normals[i],.481).normalize()
   point(v,offset+u*6.76,span+phase,lerp(a.tone,b.tone,blend),lerp(a.follow,b.follow,blend),normal,0,d)
  },row)
  rings.push(row)
  if(!j||j===steps){
   const inset=j?(upright?1.03:.69):.38
   endGrain(n*2,row,centre(t).addScaledVector(d,j?-inset:inset),d.clone().multiplyScalar(j?1:-1),
    side,up,!j&&upright?1:0,.81,!j)
  }
 }
 if(slips.length){
  const profile=Array.from({length:2*n},(_,i)=>[0,0,0,i/(2*n)])
  for(const slip of slips)peel(rings,profile,slip)
 }
}

// Key frames are [run, height, transverse shift, width, rise, drop, roll].
// Each perimeter point also specifies the lengths of the two broken ends.
const timberEdge=[
 [-.83,-.43,.26,-.89],[-.57,-.82,.92,-.51],[-.21,-.96,.55,.13],
 [.36,-.87,-.27,.51],[.81,-.58,-.93,-.34],[.94,.09,.93,.57],
 [.77,.59,.29,1.21],[.33,.94,.19,1.17],[.06,.77,.58,.26],
 [-.21,.48,-.26,-1.59],[-.49,.9,.29,.32],[-.83,.64,-.43,-.31],
 [-.978,.51,-.42,-.46],[-.767,.235,-.18,-1.23],[-1.03,.087,-.84,-.12],
 [-.923,-.17,-1.02,.12]
]
function log(frame,detail){
 const fork=frame.rand()>.5
 // An eroded foot spreads along the ground at the high end. Its upper
 // lip rises in broken planes, while the lower lip rests on the bank.
 const bed=fork?[
  [-7.24,-.47,.13,1.09,1.04,1.12,-.089],[-5.48,-.112,.08,1.08,1.013,1.22,.018],
  [-3.63,.282,-.127,1.19,1.182,1.29,-.072],[-1.13,.696,-.17,1.26,1.096,1.36,-.118],
  [1.72,1.19,.132,1.37,1.267,1.71,.047],[3.67,1.562,.21,1.64,1.208,2.189,.063],
  [5.28,1.82,.11,1.86,1.34,2.431,.066],[8.08,2.25,-.31,2.11,1.43,3.31,-.132]
 ]:[
  [-5.79,-.78,-.31,1.01,1.04,1.27,-.128],[-4.12,.013,-.19,1.09,1.12,1.23,-.03],
  [-2.41,.38,.023,1.137,1.01,1.26,.059],[.34,.926,.09,1.17,1.224,1.38,-.033],
  [2.72,1.27,.26,1.39,1.27,1.57,.052],[4.18,1.38,.18,1.49,1.32,1.51,.176],
  [5.61,1.72,.14,1.84,1.63,2.07,.078],[6.82,2.008,-.173,1.89,2.04,2.89,-.094]
 ]
 const slips=fork?[
  [.719,.47,.19,.153,.221,.16],[.583,.64,.49,.097,.173,.02],
  [.835,.72,.56,.21,.264,.09],[.675,.75,.93,.209,.24,.27],
  [.404,.23,.35,.116,.144,.22]
 ]:[
  [.738,.14,.29,.128,.174,.19],[.635,.38,.62,.152,.192,.01],
  [.817,.48,.34,.107,.161,.11],[.593,.67,.91,.177,.213,.1],
  [.433,.8,.97,.192,.251,.29]
 ]
 // Split the raised end on the left bank. The bottom cheek stays in
 // the turf while the two top ridges shear off at different lengths.
 const outline=fork?timberEdge:[
  ...timberEdge.slice(0,5),[.94,.09,.93,.08],[.77,.514,.29,1.03],
  [.33,1.14,.19,1.43],[.06,.62,.58,.04],[-.21,.48,-.26,-1.49],
  [-.49,1.09,.29,-.16],[-.83,.61,-.43,-.72],[-.978,.51,-.42,-.91],
  ...timberEdge.slice(13)
 ]
 shaft(frame,detail,bed,outline,{base:true,slips})
 if(fork){
  // The knot widens into the shaft. Only a short, torn shoulder projects
  // above it. Taper into the wood so the join disappears on either side.
  // A short diagonal break has two unequal ears separated by a bite.
  // Both lips grow out of the same section so no square peg sits on top.
  const edge=[
   [-.84,-.32,-.36,0],[-.43,-.78,-.15,0],[.09,-.87,.31,0],[.76,-.52,.23,0],
   [.97,.07,-.05,0],[.64,.45,-.28,.1],[.34,.56,-.44,.08],[.17,.51,.17,-.04],
   [-.07,.62,.02,-.06],[-.23,1.16,-.34,.09],[-.41,1.18,-.23,0],
   [-.48,.91,-.32,0],[-.53,.51,.21,0],[-.83,.39,-.38,0],
   [-1,.24,-.44,0],[-.93,.08,-.16,0]
  ]
  shaft(frame,detail,[[-3.25,2.645,-.51,.68,.745,.64,.03],[-2.56,2.23,-.47,.89,.65,.93,-.04],
   [-1.77,1.61,-.385,1.13,.69,.94,-.169],[-.39,1.25,-.219,.96,.59,.96,-.103],
   [.97,1.17,.04,.76,.14,.43,.15]],edge,{slips:[[.683,.65,.08,.125,.171,.12]]})
 }else{
  const spur=timberEdge.map(([x,y,l,h])=>[x,y,l*.28,h*.23])
  shaft(frame,detail,[[3.1,.82,.62,.34,.4,.53,-.17],[4.74,.946,.99,.43,.56,.71,-.35],
   [5.69,.67,1.71,.61,.69,.88,-.23],[7.37,.41,1.83,.54,.45,.51,.18],
   [8.71,-.27,1.81,.19,.343,.45,.21]],spur,{base:true})
 }
}

function snag(frame,detail){
 const {rand}=frame
 const r=.84+.24*rand(),angle=turn*rand(),h=.91+.15*rand()
 const rim=[
  [-1.02,-.23,0,.37],[-.78,-.69,0,.77],[-.69,-.79,0,-1.38],
  [-.31,-.92,0,.31],[.18,-.87,0,.62],[.44,-.89,0,-.63],
  [.79,-.59,0,-1.33],[.84,-.39,0,-1.5],[.92,.29,0,-.74],
  [.51,.77,0,-2.19],[.19,.91,0,.49],[-.26,.83,0,.92],
  [-.34,.76,0,.85],[-.57,.42,0,-1.16],[-.97,.28,0,.71]
 ]
 const path=[
  [-.51,0,0,2.85,2.43,2.48,-.07],[.38,0,0,1.99,1.78,1.96,.108],
  [1.56,.036,-.041,1.59,1.61,1.52,.131],[3.41,.107,.047,1.35,1.39,1.25,.03],
  [5.93,.246,.22,1.04,1.11,1.05,-.14],[7.13,.174,.14,.963,1.139,1.05,-.04],
  [8.59,-.042,-.14,.927,1.035,1.1,.13],[9.61,-.39,-.282,.892,.89,1,.039]
 ].map(([d,x,z,w,a,b,s])=>[d*h,x,z,w*r,a*r,b*r,s])
 shaft(frame,detail,path,rim,{upright:true,angle,slips:[
  [.179,.49,.737,.113,.162,.09],[.44,.7,.95,.146,.129,.14],
  [.735,.65,.85,.178,.22,.03],[.818,.58,.35,.106,.152,.19]
 ]})
}

/** Root collar at (0,0,0). heightAt returns the local ground offset in metres. */
export function rivenStump({seed=4711,variant='hero',heightAt,detail=1}={}){
 const quality=T.MathUtils.clamp(detail,.38,1)
 const frame=timber(seed,heightAt,quality,variant)
 if(variant==='snag')snag(frame,quality)
 else if(variant==='log')log(frame,quality)
 else {bole(frame,quality);crown(frame);roots(frame);fractures(frame)}
 const root=new T.Group(),wood=new T.Mesh(frame.geometry(),rivenWood(variant,!!heightAt))
 wood.name=variant==='snag'?'风化残桩':variant==='log'?'劈裂倒木':'断裂巨木'
 wood.userData.solidOccluder=true
 wood.userData.treePart='trunk'
 root.add(wood)
 if(variant==='hero'){
  const tips=new T.Mesh(edgeStrokes(wood.geometry,seed,quality),rivenWood(variant,!!heightAt,true))
  tips.name='木质与苔衣的干笔'
  root.add(tips)
 }
 return root
}
