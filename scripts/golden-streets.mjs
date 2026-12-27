// Inspect the rendered soil, not a survey height or the smoothed eye
// ramp. The latter could conceal a drop right beside a sound centre line.
import {Raycaster,Vector3} from 'three'
import {town,lanes,ascent,strandPath} from '../src/scenes/golden-field/village.js'
import {blocked} from '../src/scenes/golden-field/landscape.js'

export function inspectStreets(scene,masonry,floor){
 const g=scene.getObjectByName('手绘地表').geometry
 const p=g.attributes.position,{widthSegments:nx,heightSegments:nz}=g.parameters
 const x0=p.getX(0),z0=p.getZ(0),sx=nx/(p.getX(nx)-x0),sz=nz/(p.getZ(p.count-1)-z0)
 function soil(x,z){
  const u=(x-x0)*sx,v=(z-z0)*sz,i=Math.floor(u),j=Math.floor(v),t=u-i,s=v-j
  const a=j*(nx+1)+i,b=p.getY(a+1),c=p.getY(a+nx+1)
  return t+s<=1?p.getY(a)*(1-t-s)+b*t+c*s:p.getY(a+nx+2)*(t+s-1)+b*(1-s)+c*(1-t)
 }
 const masonrySteps=masonry.find(o=>o.name==='围墙')
 const graph=new Map(),here=([x,z])=>x+','+z,ray=new Raycaster()
 const count={flights:0,treads:0,cuts:0,lanes:0,grade:0,side:0,shore:0}
 for(const line of [...lanes,ascent.slice(0,4)]){
  for(let i=1;i<line.length;i++){
   const from=line[i-1],to=line[i]
   for(const [a,b] of [[from,to],[to,from]]){
    if(!graph.has(here(a)))graph.set(here(a),new Set())
    graph.get(here(a)).add(here(b))
   }
   const [a,b]=from,[u,v]=to,len=Math.hypot(u-a,v-b),dx=(u-a)/len,dz=(v-b)/len
   const f=town.flights.find(q=>q.from===from&&q.to===to)
   if(f){
    count.flights++
    if(f.rise/f.n>.175||f.n>12||f.run/f.n<.299||f.width<1.5)throw Error('Bad stair: '+here(from))
    for(let j=0;j<f.n;j++){
     const t=f.run*(j+.5)/f.n,x=f.a+dx*t,z=f.b+dz*t,h=f.y+f.rise*(j+1)/f.n
     if(Math.abs(floor(x,z)-h)>.11)throw Error('Eye leaves stair '+[x,z])
     ray.set(new Vector3(x,h+.204,z),new Vector3(0,-1,0))
     ray.far=.255
     if(!ray.intersectObject(masonrySteps,false).length)throw Error('Missing tread '+[x,z])
     for(const d of [-.39,0,.39]){
      const side=d*f.width
      if(soil(x-dz*side,z+dx*side)>h+.015)throw Error('Buried step '+[x,z])
     }
     count.treads++
    }
   }else count.lanes++
   const n=Math.ceil(len/.05)
   for(const offset of [-.43,0,.43]){
    for(let j=0;j<=n;j++){
     const x=a+dx*len*j/n-dz*offset,z=b+dz*len*j/n+dx*offset
     if(blocked(x,z,floor(x,z)+1.655))throw Error('Narrow footpath '+[x,z])
     if(f)continue
     const drop=soil(x+dx*.096,z+dz*.096)-soil(x-dx*.096,z-dz*.096)
     const grade=Math.abs(drop)/.192
     const key=line===strandPath?'shore':offset?'side':'grade'
     count[key]=Math.max(grade,count[key])
     if(!Number.isFinite(grade)||grade>(line===strandPath?.1:.085))throw Error('Steep '+key+' at '+[x,z,grade])
    }
   }
   if(line===strandPath)continue
   // The lintel, porch beams and rail ends must clear the actual
   // approach. A broad collision proxy alone cannot see these.
   for(const h of [1.655,2.085]){
    const P=new Vector3(a,floor(a,b)+h,b),Q=new Vector3(u,floor(u,v)+h,v)
    ray.far=P.distanceTo(Q)
    ray.set(P,Q.sub(P).normalize())
    const hit=ray.intersectObjects(masonry,false)[0]
    if(hit)throw Error('Headroom '+here(from)+' -> '+here(to)+' blocked by '+hit.object.name+' at '+hit.point.toArray())
    count.cuts++
   }
  }
 }
 const seen=new Set([here(strandPath.at(-1))])
 for(const node of seen)for(const other of graph.get(node))seen.add(other)
 if(graph.size!==seen.size||town.lots.some(q=>q.door&&!seen.has(here(q.mouth(.04)))))throw Error('Disconnected doorstep')
 if(count.flights!==8||count.treads!==83)throw Error('Incomplete stair chain')
 return count
}
