import {Vector3,MathUtils} from 'three'

const {smoothstep,clamp,lerp}=MathUtils
const up=new Vector3(0,1,0)

// Recover the root axes from the permanent tree plan, before loading any
// higher detail. A strip of rock can pass underneath only part of a root.
export function pineFooting(heightAt,chart){
 const fits=new WeakMap()
 function surface(x,z){
  return Math.max(heightAt(x,z),chart.surface(x,z)?.y??-Infinity)
 }
 function planRoots({origin,position,scale,yaw,data}){
  const roots=[]
  for(const path of data.wood){
   if(path.at(-1)[1]>=path[0][1]||path.at(-1)[1]>data.size[1]*.04)continue
   const nodes=path.map(([x,y,z,r])=>{
    const p=new Vector3(x,y,z).multiplyScalar(scale).applyAxisAngle(up,yaw).add(position)
    return {p,r:r*scale}
   })
   // A distant template can skip an elbow retained by the close mesh.
   // Resolve long gaps on the stone only, leaving the buried collar fixed.
   for(let j=nodes.length-1;j>1;j--){
    const a=nodes[j-1],b=nodes[j]
    if(Math.hypot(b.p.x-a.p.x,b.p.z-a.p.z)<.78)continue
    const p=a.p.clone().lerp(b.p,.5)
    if((chart.surface(p.x,p.z)?.y??-Infinity)>heightAt(p.x,p.z))nodes.splice(j,0,{p,r:.5*(a.r+b.r)})
   }
   // The crown compiler sorts the thicker parent first. Quantization
   // nudges the two ring centres apart by a few millimetres.
   const join=roots.flat().find(q=>q.p.distanceTo(nodes[0].p)<.04)
   const tip=nodes.at(-1).p,span=Math.hypot(tip.x-origin.x,tip.z-origin.z)
   // A rising ledge covers the uphill roots. Do not force a root that
   // entered a cleft to emerge again on top as isolated wooden stubs.
   const buried=smoothstep(surface(tip.x,tip.z)-origin.y,.45,1.05)
   for(const [k,node] of nodes.entries()){
    const {p,r}=node
    const t=Math.hypot(p.x-origin.x,p.z-origin.z)/span
    const bed=surface(p.x,p.z)
    // Keep the collar in the bole and let the underside settle first.
    // The thin outer ring disappears into the soil or a fissure.
    const reveal=k===nodes.length-1?-(.05+r+.13*buried):lerp(r*(.68-.57*t),-r-.13,buried)
    const lift=bed+reveal-p.y
    node.dy=clamp(lift,-1.42,1.85)*smoothstep(t,.13,.56)
    if(!k&&join){
     node.dy=join.dy
     node.fork=true
    }
    node.seat=new Vector3(p.x,p.y+node.dy,p.z)
   }
   roots.push(nodes)
  }
  return roots
 }
 function fitWood(mesh,group,plan){
  if(!fits.has(plan))fits.set(plan,planRoots(plan))
  const roots=fits.get(plan)
  mesh.userData.rootPaths=roots
  // Only the wood at this planting is deformed. The pooled tree, leaves
  // and all other scenes keep their original immutable buffers.
  const g=mesh.geometry.clone(),pos=g.attributes.position,norm=g.attributes.normal
  const color=g.attributes.color
  group.updateMatrix()
  const world=group.matrix.clone().multiply(mesh.matrix)
  const inv=world.clone().invert(),p=new Vector3(),n=new Vector3()
  const {origin}=plan
  for(let i=0;i<pos.count;i++){
   p.fromBufferAttribute(pos,i).applyMatrix4(world)
   if(p.y>origin.y+2.1)continue
   const d=Math.hypot(p.x-origin.x,p.z-origin.z)
   if(d<.55||d>3.5)continue
   let best=Infinity,dy=0,dx=0,dz=0
   for(const line of roots)for(let j=1;j<line.length;j++){
    const a=line[j-1],b=line[j],u=b.p.x-a.p.x,v=b.p.z-a.p.z
    const x=p.x-a.p.x,z=p.z-a.p.z,len=u*u+v*v
    if(len<1e-7)continue
    const t=clamp((x*u+z*v)/len,0,1)
    const gap=(x-u*t)**2+(z-v*t)**2+(p.y-lerp(a.p.y,b.p.y,t))**2
    if(gap>=best||gap>(lerp(a.r,b.r,t)*1.38+.06)**2)continue
    best=gap
    dy=lerp(a.dy,b.dy,t)
    dx=(b.dy-a.dy)*u/len
    dz=(b.dy-a.dy)*v/len
   }
   if(!Number.isFinite(best))continue
   const w=smoothstep(d,.55,1.12)
   // Keep the sun response, but soften relief at the transition from
   // a vertical trunk to the upward-facing root shoulders.
   color.setZ(i,color.getZ(i)*(1-.62*w))
   color.setY(i,color.getY(i)-.035*w)
   p.y+=w*dy
   p.applyMatrix4(inv)
   pos.setXYZ(i,p.x,p.y,p.z)
   // Inverse transpose of the height shear. Preserve the radial bark
   // normals instead of faceting every triangle of the source model.
   n.fromBufferAttribute(norm,i).transformDirection(world)
   n.set(n.x-w*dx*n.y,n.y,n.z-w*dz*n.y).normalize().transformDirection(inv)
   norm.setXYZ(i,n.x,n.y,n.z)
  }
  g.computeBoundingBox()
  g.computeBoundingSphere()
  mesh.geometry=g
  const original=mesh.userData.draft
  if(original){
   const draft=original.clone()
   draft.setAttribute('position',pos)
   draft.setAttribute('normal',norm)
   draft.setAttribute('color',color)
   draft.boundingBox=g.boundingBox
   draft.boundingSphere=g.boundingSphere
   mesh.userData.draft=draft
  }
  return ()=>{g.dispose();mesh.userData.draft?.dispose()}
 }
 return {fitWood,surface}
}
