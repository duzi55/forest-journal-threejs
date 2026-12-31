// Centre lines shared by the wood mesh, bud attachments and growth preview.
// A knot is [position, radius]. Walk the actual ring edges, including the
// last interval before a fork, rather than aiming all the shoots at a blob.
import {V,r} from '../../src/materials/batches.js'

function direction(a,b){return b.clone().sub(a).normalize()}

export function scaffold(knots,step){
 const tangent=knots.map(([p],i)=>{
  const left=i?direction(knots[i-1][0],p):V()
  const right=i+1<knots.length?direction(p,knots[i+1][0]):V()
  return left.add(right).normalize()
 })
 const path=[knots[0]],joints=[0]
 for(let i=1;i<knots.length;i++){
  const [a,w]=knots[i-1],[b,v]=knots[i]
  const length=a.distanceTo(b),n=Math.max(2,Math.ceil(length/step))
  const u=tangent[i-1],z=tangent[i]
  // Interpolate through each painted knot, keeping a continuous tangent.
  // One shallow bow per interval preserves the bark's asymmetric outline.
  const drift=V(r(-1,1),r(-.38,.38),r(-1,1)).multiplyScalar(Math.min(.04*length,.32*v))
  for(let j=1;j<n;j++){
   const t=j/n,s=1-t
   const p=a.clone().lerp(b,t*t*(1+2*s))
    .addScaledVector(u,length*t*s*s).addScaledVector(z,-length*s*t*t)
    .addScaledVector(drift,16*t*t*s*s)
   path.push([p,w*s+v*t])
  }
  path.push(knots[i])
  joints.push(path.length-1)
 }
 return {path,joints}
}

export function attachment(path,t){
 const i=Math.min(path.length-2,Math.floor(t)),f=t-i
 const [p,w]=path[i],[q,v]=path[i+1]
 return {point:p.clone().lerp(q,f),axis:direction(p,q),radius:w+(v-w)*f}
}

// A stable pair of local axes even on nearly vertical shoots.
function lateral(axis,roll){
 const u=V().crossVectors(axis,Math.abs(axis.y)<.96?V(0,1,0):V(0,0,1)).normalize()
 return u.applyAxisAngle(axis,roll)
}
function within(axis,toward,angle){
 const cos=Math.cos(angle),d=axis.dot(toward)
 if(d>=cos)return toward
 const side=toward.clone().addScaledVector(axis,-d)
 const v=side.lengthSq()<1e-8?lateral(axis,0):side.normalize()
 return axis.clone().multiplyScalar(cos).addScaledVector(v,Math.sin(angle))
}

// Place one extension at a time. No independent XYZ noise at each elbow.
// The side pull and upward recovery change smoothly over the whole shoot.
export function shoot(base,toward,length,radius,tip,steps){
 const axis=within(base.axis,toward,1.12)
 const turn=lateral(axis,r(0,Math.PI*2)).multiplyScalar(r(.17,.45))
 const lift=r(-.18,.41)
 const reach=within(axis,toward,.57)
 const start=Math.min(radius,.78*base.radius)
 tip=Math.min(tip,.42*start)
 const path=[[base.point,start]]
 let p=base.point,previous=axis
 for(let i=1;i<=steps;i++){
  const t=(i-.5)/steps
  const aim=axis.clone().lerp(reach,t)
   .addScaledVector(turn,Math.sin(4.2*t-.72))
  aim.y+=lift*(2*t-1)
  const dir=within(previous,within(base.axis,aim.normalize(),1.38),.43)
  p=p.clone().addScaledVector(dir,length/steps)
  const w=tip+(start-tip)*(1-i/steps)**.88
  path.push([p,w])
  previous=dir
 }
 return path
}

// Opposite buds need not both break. Change the plane between pairs and
// leave intervals unoccupied. Each lateral has its own real attachment.
export function laterals(path,n,scale,emit){
 const roll=r(0,Math.PI*2),extent=path.length-1
 for(let i=0;i<n;i++){
  const t=.18+.73*(i+r(.15,.85))/n
  const base=attachment(path,t*extent)
  const side=lateral(base.axis,roll+Math.floor(i/2)*Math.PI/2+i*Math.PI+r(-.33,.33))
  const dir=base.axis.clone().multiplyScalar(r(.44,1.35)).add(side).normalize()
  const span=scale*(1.24-.58*t)*r(.64,1.16)
  emit(base,dir,span)
 }
}

// One bearing shoot per foliage pad, with a separate seat along the
// supporting limb. Return the real tip to the caller for leaf placement.
export function bearingShoot(path,fraction,target,width){
 const base=attachment(path,fraction*(path.length-1))
 const d=target.clone().sub(base.point),length=Math.max(.025,d.length())
 return shoot(base,d.normalize(),length,width,.0016,5)
}
