import {Vector3,MathUtils} from 'three'

const {smoothstep,clamp}=MathUtils
const {min,max,sqrt,floor,sin,cos}=Math
const v=()=>new Vector3()
const sat=x=>clamp(x,0,1)

// Ecological cues, not day-to-day weather. In particular, dragging the
// sun must never move vegetation. The three scores are deliberately
// different: mineral crust needs no soil, a grass root or a fern does.
export function rockNiche(radius,up,cover,root=0,shelter=0,water=Infinity){
 const wet=Number.isFinite(water)
 const depth=smoothstep(up,.42,.91)
 const stable=smoothstep(radius,.33,1.24)
 const wash=wet?1-smoothstep(water,.085,.45):0
 const humid=sat(.73*cover+.34*root+.26*shelter+(wet?.44:0))
 const soil=sat(.54*cover+.49*root+.47*shelter)
 const retained=depth*stable*(1-wash)
 const moss=humid*smoothstep(up,.25,.76)*smoothstep(radius,.25,.88)*(1-.87*wash)
 const grass=soil*retained*(wet?.45:1)
 const fern=grass*smoothstep(humid,.49,.88)*max(root,shelter)
 return {moss,grass,fern}
}

// Index upward-facing triangles, including the caps of the moss beds.
// Sampling the topmost surface rejects buried shelves and the inside of
// overlapping rock groups. Only used during construction.
export function rockSurfaces(root){
 const cells=new Map(),faces=[]
 const key=(x,z)=>x*65536+z
 root.updateWorldMatrix(true,true)
 root.traverse(mesh=>{
  const g=mesh.geometry
  if(!g?.attributes.bedding||!g.index)return
  const {position,bedding,retention,tint,load}=g.attributes
  const wet=!retention&&!!tint
  if(!wet&&!retention)return
  const point=i=>v().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
  const ids=g.index.array
  for(let i=0;i<ids.length;i+=3){
   const a=ids[i],b=ids[i+1],c=ids[i+2]
   const p=point(a),q=point(b),r=point(c)
   const u=q.clone().sub(p),w=r.clone().sub(p)
   const n=v().crossVectors(u,w)
   if(n.y<1e-8)continue
   const area=.5*n.length(),up=n.y/(2*area)
   const cover=wet?(tint.getZ(a)+tint.getZ(b)+tint.getZ(c))/3:retention.getX(a)
   // The brook has a gradient. Evaluate the splash line at the actual
   // foothold, even on a single facet that crosses the water.
   const water=wet?[a,b,c].map(i=>tint.getY(i)):null
   const mat=wet?tint.getW(a)>=.5:load.getY(a)>.5
   const face={p,u,w,area,det:-n.y,up,cover,water,radius:bedding.getW(a),mat,
    slopeX:-n.x/n.y,slopeZ:-n.z/n.y}
   faces.push(face)
   const x0=floor(min(p.x,q.x,r.x)),x1=floor(max(p.x,q.x,r.x))
   const z0=floor(min(p.z,q.z,r.z)),z1=floor(max(p.z,q.z,r.z))
   for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
    const k=key(x,z)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push(face)
   }
  }
 })
 function surface(x,z){
  let y=-Infinity,hit=null,clearance=Infinity
  const list=cells.get(key(floor(x),floor(z)))
  if(!list)return null
  for(const face of list){
   const {p,u,w,det}=face
   const dx=x-p.x,dz=z-p.z
   const a=(dx*w.z-dz*w.x)/det,b=(dz*u.x-dx*u.z)/det
   if(a<0||b<0||a+b>1)continue
   const h=p.y+a*u.y+b*w.y
   if(h>y){
    y=h;hit=face
    const t=face.water
    clearance=t?t[0]*(1-a-b)+t[1]*a+t[2]*b:Infinity
   }
  }
  return hit?{face:hit,y,clearance}:null
 }
 return {faces,surface}
}

// Use the bottom of the real trunk and spreading roots. Branches
// passing high overhead cannot seed tufts on the stone below.
function rootsOf(root){
 // Shelves may have been indexed before the trees were placed.
 root.updateWorldMatrix(true,true)
 const cells=new Map()
 root.traverse(o=>{
  if(!['wood','trunk'].includes(o.userData.treePart)||!o.geometry?.attributes.position)return
  const g=o.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  const box=g.boundingBox.clone().applyMatrix4(o.matrixWorld)
  const ceiling=box.min.y+max(1,(box.max.y-box.min.y)*.24)
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i+=2){
   const p=v().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld)
   if(p.y>ceiling)continue
   const key=floor(p.x/2)*65536+floor(p.z/2)
   if(!cells.has(key))cells.set(key,[])
   cells.get(key).push(p)
  }
 })
 return (p,nearest)=>{
  const base=floor(p.x/2)*65536+floor(p.z/2)
  let d=4
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const roots=cells.get(base+i*65536+j)
   if(roots)for(const q of roots){
    const dist=p.distanceToSquared(q)
    if(dist>=d)continue
    d=dist
    nearest?.copy(q)
   }
  }
  return 1-smoothstep(sqrt(d),.16,2)
 }
}

// Both stream stones and dry ledges feed the same undergrowth batches.
// The colony has to find purchase at every individual root, including
// at a broken edge. It can span a joint, but not an unsupported gap.
export function plantRockShelves(root,herbs,heightAt,chart=rockSurfaces(root)){
 const {faces,surface}=chart,nearRoot=rootsOf(root)
 const nearest=v(),footprint=v()
 const beds=[]
 const count={turf:0,fern:0,herb:0}
 for(const f of faces){
  const {area,up,water,radius,cover,p,u,w}=f
  if(up<.61||(water&&max(...water)<.18)||radius<.43||area<.00001)continue
  let seed=Math.imul(Math.round(p.x*931),1664525)^Math.round((p.z+p.y)*17931)^Math.round(u.z*9138+w.x*65739)
  const rand=()=>(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const carpet=f.mat&&radius>1.15&&cover>.45
  const tries=floor(area*(carpet?193:2.82)+rand())
  for(let i=0;i<tries;i++){
   const a=sqrt(rand()),b=rand()*a
   const q=p.clone().addScaledVector(u,a-b).addScaledVector(w,b)
   const roots=nearRoot(q,nearest)
   if(cover<.31&&roots<.16)continue
   const here=surface(q.x,q.z)
   if(here?.face!==f||here.clearance<.18)continue
   const soil=heightAt(q.x,q.z)
   if(soil==null||soil>q.y-.007)continue
   // Look for a retaining lip, shelter from adjacent rocks or a short
   // step up from the meadow. A bare convex crest has no such support.
   let shelter=f.mat?.62:0
   if(q.y-soil<.21)shelter=max(shelter,.34)
   const angle=rand()*Math.PI*2
   // Follow a retaining wall, a root, or the contour of the shelf.
   // A fan diagonal on an inclined plane has zero residual rise.
   let bank=roots>.49?Math.atan2(nearest.z-q.z,nearest.x-q.x)+Math.PI*.5:
    Math.atan2(f.slopeX,-f.slopeZ)
   for(let j=0;j<6;j++){
    const t=angle+j*Math.PI/3
    const dx=.31*cos(t),dz=.31*sin(t)
    const next=surface(q.x+dx,q.z+dz)
    if(!next||next.face===f)continue
    const rise=next.y-q.y
    if(rise<=.068||rise>=.91)continue
    const lip=smoothstep(rise-f.slopeX*dx-f.slopeZ*dz,.068,.35)
    if(lip>shelter){
     shelter=lip
     bank=t+Math.PI*.5
    }
   }
   const site=rockNiche(radius,up,cover,roots,shelter,here.clearance)
   if(carpet){
    // Taper the sward into the ends of a thin, raised moss bed.
    const density=.74+.19*sin(q.x*4+q.z*3)+.12*cos(6*q.z-q.x*2)
    if(rand()>density*min(1,1.85*site.grass))continue
    const h=(.061+.051*roots+.101*density)*(.5+.76*rand())
    const value=.217+.082*rand()+.106*density+.023*roots
    q.y-=.011+.137*h
    if(rand()<.023*site.fern){
     herbs.rosette(q,value,h*1.81,true)
     count.fern++
    }else{
     herbs.turf(q,value,h)
     count.turf++
    }
    continue
   }
   // Deep root pockets take priority over a convex or exposed ridge.
   // One long, ragged colony shares soil instead of widely scattered
   // identical tufts across a plane.
   if(roots<.49&&shelter<.89)continue
   if(site.grass<.24||rand()>site.grass*(.031+.81*roots+.079*shelter))continue
   const span=.28+.33*site.grass+.32*roots+.29*rand()
   if(beds.some(b=>b.q.distanceToSquared(q)<(.65*(span+b.span))**2))continue
   beds.push({q,span})
   bank+=.53*(rand()-.5)
   const width=span*(.18+.18*rand())
   const seedHeight=.09+.052*site.grass+.045*roots
   const plants=Math.ceil(201*span*width+21*roots+8)
   for(let k=0;k<plants;k++){
    const d=Math.sqrt(k/plants),a=k*2.4+angle+rand()*.32
    const along=span*d*cos(a),across=width*(d*sin(a)+.23*sin(d*cos(a)*4.6))
    const x=q.x+cos(bank)*along-sin(bank)*across
    const z=q.z+sin(bank)*along+cos(bank)*across
    const hit=surface(x,z)
    if(!hit||hit.face.up<.61||hit.face.radius<.43||hit.clearance<.18)continue
    const delta=hit.y-q.y-f.slopeX*(x-q.x)-f.slopeZ*(z-q.z)
    if(Math.abs(delta)>.11+.09*d)continue
    const localRoots=nearRoot(footprint.set(x,hit.y,z))
    if(roots>.49&&localRoots<.18)continue
    const ledge=hit.face
    const local=rockNiche(ledge.radius,ledge.up,ledge.cover,localRoots,shelter,hit.clearance)
    if(local.grass<.17)continue
    const foot=heightAt(x,z)
    if(foot==null||foot>hit.y-.007)continue
    const value=.26+.091*rand()+.065*localRoots+.073*(1-d)
    const h=seedHeight*(1.29-.52*d)*(.63+.77*rand())*min(1,local.grass/.37)
    const point=new Vector3(x,hit.y-.011-.127*h,z)
    if(k===0&&rand()<.58*local.fern){
     herbs.rosette(point,value+.06,h*1.68,true)
     count.fern++
    }else if(k===2&&rand()<.53*local.moss){
     herbs.sorrel(point,value+.06,h*.91)
     count.herb++
    }else{
     herbs.turf(point,value,h)
     count.turf++
    }
   }
  }
 }
 return count
}
