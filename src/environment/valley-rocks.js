import {writeRock} from './valley-facets.js'
import {rockNiche} from './rock-habitat.js'
import {Vector2,Vector3,ShapeUtils,Float32BufferAttribute} from 'three'

// Faces have separate vertex colours and normals, but share their
// corner objects. A second normal lets an individual stroke carry the
// light across an edge. Never join the moss cap to the stone below.
export function brushNormals(){
 const shared=new Map(),corners=[]
 return {
  add(p,n,moss){
   if(moss){corners.push(n);return}
   if(!shared.has(p))shared.set(p,new Vector3())
   corners.push(shared.get(p).add(n))
  },
  attribute(){
   const data=new Float32BufferAttribute(corners.length*3,3)
   for(const n of shared.values())n.normalize()
   corners.forEach((n,i)=>data.setXYZ(i,n.x,n.y,n.z))
   return data
  }
 }
}

// Measured in the bedding frame of the existing valley cuts. Each
// landmark is [along, across, height]. The two sides of a rock can
// have completely different rhythms, without rings or a radial fan.
const slab={
 rim:[
  [-.79,.53,.954],[-.755,.226,.989],[-.691,-.071,1.004],[-.606,-.521,1.014],
  [-.564,-.561,1.021],[-.443,-.537,1.016],[-.208,-.572,1.01],
  [-.138,-.548,1.005],[-.054,-.492,1.01],[.143,-.47,.99],
  [.36,-.435,.965],[.424,-.47,.96],[.517,-.422,.948],
  [.693,-.412,.924],[.879,-.37,.902],[.937,-.046,.82],
  [.864,.278,.773],[.74,.22,.798],[.612,.117,.84],
  [.592,.058,.892],[.426,-.047,.942],[.367,.084,.957],
  [.355,.159,.936],[.313,.205,.95],[.24,.552,.946],
  [.162,.485,.963],[.105,.46,.97],[.041,.5,.976],
  [-.09,.615,.945],[-.148,.584,.961],[-.224,.52,.976],
  [-.282,.55,.975],[-.328,.542,.985],[-.417,.467,.983],
  [-.497,.461,.984],[-.522,.409,.993],[-.558,.443,.99],
  [-.654,.495,.985],[-.715,.48,.978]
 ],
 // Ridge, broad back, broken lip and the slumped right toe.
 inner:[[-.498,.154,1.011],[-.246,.131,1.002],[.066,.105,.986],
   [.241,.126,.972],[.494,-.275,.955],[.018,-.253,1.001]],
 plates:[
  [0,1,2,3,4,39,36,37,38],
  [4,5,6,7,8,44,40,39],
  [8,9,10,11,12,43,44],
  [12,13,14,43],
  [14,15,16,17,18,19,20,43],
  [20,21,42,41,40,44,43],
  [21,22,23,24,25,26,41,42],
  [26,27,28,29,30,31,32,40,41],
  [32,33,34,35,36,39,40]
 ],
 // Bedding ends at unequal depths. Only a few of the exposed corners
 // continue down to the buried foot.
 base:[[0,-.73,.64],[2,-.895,-.19],[4,-.67,-.74],[9,.159,-.79],
  [14,.869,-.64],[16,1.03,.535],[18,.785,.213],[20,.571,.17],[24,.448,.699],
  [28,.018,.79],[31,-.171,.69],[36,-.467,.536]]
}

const wedge={
 rim:[
  [-.975,.021,.584],[-.768,-.396,.713],[-.504,-.624,.831],
  [.025,-.804,.953],[.219,-.745,.985],[.614,-.552,1.026],
  [.846,-.204,.961],[.873,.165,.805],[.732,.49,.718],
  [.471,.587,.677],[.325,.546,.712],[.123,.681,.673],
  [-.035,.652,.678],[-.178,.709,.613],[-.337,.627,.63],
  [-.559,.641,.542],[-.786,.517,.485],[-.845,.279,.546]
 ],
 inner:[[-.579,.237,.752],[-.265,.208,.851],[.025,.296,.876],
  [.487,.068,.971],[.714,-.068,.981],[.113,-.212,.961]],
 plates:[
  [0,1,2,18,17],[2,3,4,23,19,18],[4,5,6,22,21,23],
  [6,7,8,22],[8,9,10,20,21,22],[10,11,12,13,20],
  [13,14,15,16,18,19,20],[16,17,18],[19,23,21,20]
 ],
 base:[[0,-.89,-.233],[2,-.59,-.78],[4,.27,-.778],[6,.774,-.176],
  [8,.85,.566],[11,.242,.765],[14,-.389,.853],[16,-.994,.431]]
}

// Build the visible plates and the buried shell together. All polygons
// use their whole area normal, so tessellating a plane cannot paint
// diagonals across it. The same vertices go to depth, picking and colour.
export function outcrop(kind,place,index,emit,niche){
 const {rim,inner,plates,base}=kind==='slab'?slab:wedge
 const coords=[...rim,...inner,...base.map(([,u,v])=>[u,v,0])]
 const points=coords.map(([x,z,h])=>place(x,h,z))
 const start=rim.length+inner.length
 function panel(ring,project,ink,reverse=false){
  const edges=ring.map((i,j)=>project(coords[i],j))
  const tris=ShapeUtils.triangulateShape(edges,[])
  const n=new Vector3(),u=new Vector3(),v=new Vector3()
  for(const [a,b,c] of tris){
   const p=points[ring[a]]
   n.add(u.subVectors(points[ring[c]],p).cross(v.subVectors(points[ring[b]],p)))
  }
  n.normalize()
  if(reverse)n.negate()
  // The crown uses the natural bedding frame. The front uses depth
  // from the rim so each chip starts at its actual corner.
  const ids=ring.map(i=>{
   const [x,z,h]=coords[i]
   let grain=null
   if(kind==='slab'&&!reverse){
    if(project===top)grain=[x,z,1]
    else if(ring[0]>=20)grain=[x,h===0?.9:-.9,-1]
   }
   return emit(points[i],n,ink,0,0,grain)
  })
  for(const [a,b,c] of tris)index.push(ids[a],ids[reverse?b:c],ids[reverse?c:b])
 }
 const top=([u,v])=>new Vector2(u,v)
 // A small, low bed in the recess of the broken lip. It finishes at
 // three actual corners of the ledge. There is no green on the dry plane.
 const lip=[
  [.327,.102,.96],[.307,.108,.962],[.296,.115,.964],[.278,.118,.966],
  [.269,.125,.967],[.245,.141,.969],[.231,.145,.971],[.204,.128,.974],
  [.182,.144,.975],[.193,.158,.976],[.149,.172,.978],[.157,.204,.978],
  [.19,.218,.974],[.208,.208,.974],[.202,.249,.971],[.235,.261,.968],
  [.247,.296,.965],[.279,.281,.96],[.274,.236,.961],[.299,.252,.954]
 ]
 function mossLip(ring){
  const seam=lip.map(([x,z,t])=>{
   coords.push([x,z,t])
   return points.push(place(x,t,z))-1
  })
  panel([21,...seam,...ring.slice(2)],top,0)
  const rim=[21,22,23,...seam.reverse()]
  const center=place(.249,.977,.181)
  const edge=rim.map(i=>emit(points[i],points[i].clone().sub(center).normalize()
    .multiplyScalar(.24).add(new Vector3(.155,1,.037)).normalize(),0,1,0))
  const raised=rim.map(i=>points[i].clone().lerp(center,.215))
  const cap=raised.map((p,i)=>{
   p.y+=.029+.012*Math.sin(4*i)
   return emit(p,new Vector3(.149+Math.sin(i)*.062,1,.028+.059*Math.cos(i)).normalize(),.072*Math.sin(i*1.65),1,1)
  })
  for(let i=0;i<edge.length;i++){
   const j=(i+1)%edge.length
   index.push(edge[i],cap[i],edge[j],edge[j],cap[i],cap[j])
  }
  for(const [a,b,c] of ShapeUtils.triangulateShape(rim.map(i=>top(coords[i])),[]))
   index.push(cap[a],cap[c],cap[b])
 }
 for(const ring of plates){
  if(kind==='slab'&&ring[0]===21&&niche.moss>.13)mossLip(ring)
  else panel(ring,top,0)
 }
 for(let j=0;j<base.length;j++){
  const k=(j+1)%base.length
  const a=base[j][0],b=base[k][0]
  const edge=[]
  for(let i=a;i!==b;i=(i+1)%rim.length)edge.push(i)
  edge.push(b,start+k,start+j)
  // Connect the rim to the foot even at an overhanging chip.
  const last=edge.length-3
  panel(edge,(_,j)=>j<=last?new Vector2(j/last,1):new Vector2(j===last+1?1:0,0),0)
 }
 panel(base.map((_,i)=>start+i),top,0,true)
}

// Rank possible soil pockets by support, available space, moisture
// and length of edge. Each face can carry at most one low bed.
function mossBeds(faces,cover,radius,seed,clearance){
 const beds=[]
 for(const [id,face] of faces.entries()){
  const water=clearance?Math.min(...face.corners.map(q=>clearance(q.p))):Infinity
  if(water<.18||face.triangles)continue
  const {moss}=rockNiche(radius,face.normal.y,cover,0,0,water)
  if(moss<.29||face.area<.24)continue
  // Water running down a broad face accumulates on its lower rim.
  // Keep the upper crest exposed. Prefer a break in slope over the
  // diagonal between two parts of a nearly flat shelf.
  const ledge=radius>2.1&&cover>.48&&face.area>1.1
  const mean=face.corners.reduce((s,v)=>s+v.p.y,0)/face.corners.length
  let best
  for(let edge=0;edge<face.corners.length;edge++){
   const a=face.corners[edge],b=face.corners[(edge+1)%face.corners.length]
   const length=a.p.distanceTo(b.p)
   if(length<.62||a.local.y+b.local.y<1.35)continue
   if(face.roof!==undefined&&(face.area/length<.25||Math.abs(a.p.y-b.p.y)>.58*length))continue
   const next=a.links.find(f=>f!==face&&f.corners.includes(b))
   const drop=mean-.5*(a.p.y+b.p.y)
   const toe=ledge&&drop>.12&&next?.normal.y<.5
   const rank=toe?2+drop+.093*Math.sqrt(length):
    moss*Math.sqrt(length)*(.51+.41*Math.sin((edge+1)*43+seed*8.191+id))
   if(!best||rank>best.rank)best={id,edge,rank,toe}
  }
  if(best)beds.push(best)
 }
 return beds.sort((a,b)=>b.rank-a.rank).slice(0,radius>2.25?4:1)
}

// Replace the selected plane in the stone's shell. Cut a single
// irregular footprint out of that plane and stitch its edge to a
// low crest. There is no second surface, alpha decal or green falloff.
function ledgeMoss(seed,faces,cover,radius,index,emit,clearance){
 for(const {id,edge,toe} of mossBeds(faces,cover,radius,seed,clearance)){
  const lo=toe?.016:.067+.117*Math.sin(id+seed)**2
  const hi=toe?.993:.917-.343*Math.cos(seed*.51+edge)**2
  const face=faces[id],pts=face.corners.map(q=>q.p),n=face.normal
  const a=pts[edge],b=pts[(edge+1)%pts.length]
  const center=pts.reduce((v,p)=>v.add(p),new Vector3()).divideScalar(pts.length)
  const e=b.clone().sub(a).normalize(),f=n.clone().cross(e)
  const flat=p=>new Vector2(e.dot(p)-e.dot(a),f.dot(p)-f.dot(a))
  // Limit the width in metres, even on a wide plane whose centroid
  // lies far off the end of a short edge. This keeps the moss on the lip.
  const length=(hi-lo)*a.distanceTo(b)
  const width=toe?Math.min(1.07,.4+.34*length):.15+.26*cover
  const relief=Math.min(toe?.032:.023,length*.03,flat(center).y*.091)
  if(relief<.009)continue
  // A single continuous profile, with an uneven heel and a torn outer lip.
  const line=[
   [0,.14,.19],[.064,.105,.32],[.103,.129,.27],[.159,.065,.481],
   [.224,.022,.538],[.249,.047,.453],[.306,.097,.641],[.363,.062,.775],
   [.424,.028,.713],[.48,.087,.987],[.57,.058,.902],[.596,.07,.749],
   [.659,.146,.774],[.699,.071,.489],[.731,.037,.517],[.79,.098,.461],
   [.828,.162,.293],[.864,.128,.312],[.903,.106,.417],[.958,.127,.263],[1,.17,.193]
  ]
  const rim=[],rows=[]
  for(const [u,x,y] of line){
   const origin=a.clone().lerp(b,lo+(hi-lo)*u)
   const swell=.74+.13*Math.sin(u*21+id)+.18*Math.cos(u*13+seed)
   const scale=Math.min(.8,width/origin.distanceTo(center))
   const at=t=>origin.clone().lerp(center,scale*(.008+(x*.98+t*.72)*swell))
   const left=at(x),right=at(y)
   if(!u||u===1){
    const tip=left.lerp(right,.5)
    rows.push([tip])
    rim.push(tip)
    continue
   }
   const h=Math.min(relief*(.84+.08*Math.sin(18*u+id)),.126*left.distanceTo(right))
   const p=left.clone().lerp(right,.23).addScaledVector(n,h)
   const q=left.clone().lerp(right,.78).addScaledVector(n,h*.94)
   rim.push(left)
   rows.push([left,p,q,right])
  }
  for(let i=rows.length-2;i>0;i--)rim.push(rows[i][3])
  // The grain on the cut plane uses the original object coordinates
  // on both banks of the seam, including on the small brook stones.
  const local=face.corners.map(v=>v.local)
  const mean=local.reduce((v,p)=>v.add(p),new Vector3()).divideScalar(local.length)
  const end=(edge+1)%local.length
  const frame=flat(center),span=a.distanceTo(b)
  function append(p,normal,mat=0,rise=0){
   const {x,y}=flat(p)
   const u=y/frame.y,v=(x-u*frame.x)/span
   const q=local[edge].clone().multiplyScalar(1-u-v)
   q.addScaledVector(mean,u).addScaledVector(local[end],v)
   return emit(p,normal,0,mat,rise,null,q)
  }
  const original=pts.map((p,i)=>emit(p,face.normals[i],0,0,0,null,local[i]))
  const ids=original.concat(rim.map(p=>append(p,n)))
  const tris=ShapeUtils.triangulateShape(pts.map(flat),[rim.map(flat)])
  for(const [i,j,k] of tris)index.push(ids[i],ids[j],ids[k])
  let last
  for(let i=0;i<rows.length;i++){
   const row=rows[i].map((p,j)=>{
    const slope=rows[i].length===1?0:[-.38,-.054,.047,.32][j]
    const normal=n.clone().addScaledVector(f,slope).normalize()
    return append(p,normal,1,j===1||j===2?1:0)
   })
   if(last)for(let k=0;k<3;k++){
    if(last.length===1)index.push(last[0],row[k],row[k+1])
    else if(row.length===1)index.push(last[k],row[0],last[k+1])
    else index.push(last[k],row[k],row[k+1],last[k],row[k+1],last[k+1])
   }
   last=row
  }
  faces[id]=null
 }
}

// Both dry and wet stones use the same shell operation. Preserve the
// brook's unmodified polygons for its foam and contact calculation.
export function writeValleyRock(faces,index,emit,{seed,cover,radius,clearance}){
 const shell=faces.slice()
 ledgeMoss(seed,shell,cover,radius,index,emit,clearance)
 writeRock(shell.filter(Boolean),index,({p,local},n)=>emit(p,n,0,0,0,null,local))
}
