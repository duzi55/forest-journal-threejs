import {courtyardMaple,vermilion} from './courtyard.js'
import {paletteRow} from '../../src/lighting/light.js'
import {resetSeed,branchOwner,V,TAU,cos,sin,sqrt,floor,exp,r,max,min,solids} from '../../src/materials/batches.js'
import {wood,pome,apple,barks} from './trees.js'
import {renderMarks,canopyAtlas} from '../../src/materials/brush.js'

import {palettes} from '../../src/materials/tree-colours.js'
import {grove} from '../../library/scenes.js'
import {growth} from '../../library/models/tree-habits.js'
export {grove}

// Sample the polyline that was actually extruded. An analytic curve can
// miss a slender stem between rings, especially with a wide, short tree.
function onStem(line,y){
 for(let i=1;i<line.length;i++){
  const a=line[i-1][0],b=line[i][0]
  if(y<=b.y)return a.clone().lerp(b,max(0,(y-a.y)/(b.y-a.y)))
 }
 return line.at(-1)[0].clone()
}
const picks=[]
// The thin shoots under a needle pad need no random bark flecks. Keep
// their geometry independent of the seed sequence of the rest of the grove.
const evenBark=(lo=0,hi=1)=>(lo+hi)*.5
export function identify(ndc,camera){
 const probe=V()
 let best=1,tree=null
 for(const [point,id] of picks){
  probe.copy(point).project(camera)
  if(probe.z>=-1&&probe.z<best&&Math.hypot((probe.x-ndc.x)*innerWidth,(probe.y-ndc.y)*innerHeight)<28){
   best=probe.z;tree=grove[id][0]
  }
 }
 return tree
}
export function forestTrees(ground,rows=grove,upright=false,atlas){
 const grove=rows,modelOnly=rows.length===1
 const fruitSites=[]
 const orchardTree=i=>grove[i][5].id==='tree.apple'
 // Fixed sprays belong to the original field trees. The painted variants
 // share the woodland projection at every distance and in the gallery.
 const single=modelOnly&&grove[0][5]
 const rooted=upright||modelOnly&&!single.foliage&&['tree.apple','tree.oak','tree.juniper'].includes(single.id)
 const shoots=[],forks=[]
 const habits=grove.map(row=>growth[row[5].foliage])
 const owner=[],side=[],points=[],axes=[],scales=[],kinds=[],tones=[],dirs=[],species=[]
 if(!modelOnly)picks.length=0
 let id,ramp,foot,H,W,name,phase
 function stamp(p,n,size,value,dir,kind){
  if(!modelOnly&&points.length%7===0)picks.push([p,id])
  owner.push(id)
  side.push((p.x-grove[id][1])/grove[id][4],(p.z-grove[id][2])/grove[id][4])
  points.push(p);axes.push(n);scales.push(size);tones.push(value);dirs.push(dir);kinds.push(kind);species.push(ramp)
 }
 // Nested clusters, with independent tilt, taper, lobes and edge scale.
 function mass(center,w,h,d,a,pitch,bias=0,needle=false,detail=1){
  const u=V(cos(a)*cos(pitch),sin(pitch),sin(a)*cos(pitch)),v=V(-sin(a),0,cos(a))
  const up=v.clone().cross(u)
  const form=habits[id],solid=form&&!needle
  const seed=r(0,TAU)
  detail*=grove[id][5].density
  if(form)detail*=form.density
  const area=w*h+w*d+h*d
  // Scale the brush down with a narrow crown. Otherwise a sapling
  // shows rows of full-sized leaves even from across the trail.
  const cap=form?.dab?min(.262,W*form.dab):.262
  const count=floor((5+area*(needle?45:63))*detail)
  const size=min(cap,.098+.163*sqrt(area))/sqrt(detail)
  const first=points.length
  for(let j=0;j<count;j++){
   const lat=r(-1,1),phi=j*2.39996+seed,t=sqrt(1-lat*lat)
   const x=t*cos(phi),z=t*sin(phi)
   const reach=(.94+.111*sin(phi*4+seed+lat*3)+.08*sin(lat*7+phi*3))*r(.64,1.18)
   // Compress outliers within a pad, keeping the gaps between pads.
   const radius=form?form.inset+form.scatter*reach:reach
   const p=center.clone().addScaledVector(u,x*w*radius).addScaledVector(up,h*lat*radius).addScaledVector(v,d*z*radius)
   const norm=V().addScaledVector(u,x).addScaledVector(up,lat).addScaledVector(v,z)
   if(solid){
    // The whole pad shares a tilt. Only the rim needs individual tips.
    const tangent=u.clone().addScaledVector(norm,.32).normalize()
    norm.y+=.32
    norm.normalize()
    if(form.dab){
     // Pull one sector of each pad towards its core. The overlapping
     // tufts leave staggered windows through to the parent bough.
     const notch=max(0,(cos(phi+seed+.65*lat)-.87)/.13)
     p.lerp(center,.41*notch)
     // Short, broken strokes at the perimeter. Use a subset of the
     // existing marks so extra edge detail costs no extra instances.
     const fringe=j%7===0&&radius>.87&&notch===0
     if(fringe)p.addScaledVector(norm,.44*size)
     const scale=r(.81,1.48)*(fringe?.59:1-.17*notch)
     // Trapped light falls off inside both the pad and the crown.
     // Move down the species ramp rather than multiplying it by black.
     const edge=min(1,Math.hypot(p.x-foot.x,p.z-foot.z)/W)
     const recess=.14*max(0,1-radius*radius)+.093*(1-edge)**2
     const tone=bias+form.pigment+.077*lat+r(-.05,.05)-recess
     stamp(p,norm,size*scale,tone,tangent,0)
    }else stamp(p,norm,size*r(1.02,1.34),bias+.038*lat+r(-.017,.017),tangent,0)
    continue
   }
   if(needle&&form){
    // Needles read as a layer, with the needles at the tips silhouetted.
    if(form.tiers){
     // Round the local branch pads around a common conical envelope.
     const mantle=V(p.x-foot.x,0,p.z-foot.z).normalize()
     mantle.y=.31
     norm.multiplyScalar(.66).addScaledVector(mantle,.84)
     norm.y+=.17
    }else norm.y+=.48
    stamp(p,norm.normalize(),size*r(.82,1.32),bias+.048*lat+r(-.023,.023),u,1)
    continue
   }
   stamp(p,norm,size*r(.69,1.27),bias+.064*lat+r(-.045,.045),u,needle?1:0)
   // On broad crowns, fine branching and smaller dabs connect the outer
   // tufts to the main mass when viewed from below.
   if(!needle&&radius>.91&&j%3===0)shoots.push({center,p,norm,u,size,ramp,id,bias})
  }
  if(!needle&&grove[id][5].fruit){
   const outer=points.slice(first).filter(p=>p.y<center.y).sort((a,b)=>b.distanceToSquared(foot)-a.distanceToSquared(foot))[0]
   if(outer)fruitSites.push([id,center,outer])
  }
  if(!needle&&!solid&&!orchardTree(id)){
   // Connect outlying dabs by short forks, sharing the nearest inner
   // shoot. Omit spans already completely buried in pigment.
   const cluster=points.slice(first).map(p=>({p,d:p.distanceToSquared(center)}))
   cluster.sort((a,b)=>a.d-b.d)
   for(let i=0;i<cluster.length;i++){
    const {p,d}=cluster[i]
    let parent=center,gap=d
    for(let k=0;k<i;k++){
     const q=cluster[k].p,dist=p.distanceToSquared(q)
     if(dist<gap){gap=dist;parent=q}
    }
    if(gap>size*size*.36)forks.push([parent,p,name==='白桦',id])
   }
  }
 }
 function limb(path,birch=false,sides=5){
  const orchard=orchardTree(id),line=[]
  for(const [i,[p,w]] of path.entries()){
   if(orchard&&w>.013&&i>0&&i+1<path.length){
    // Round the crooks of a fruiting bough, preserving the fork points
    // and leaving the thin bearing shoots inside the painted crown.
    for(const j of [i-1,i+1]){
     const [q,v]=path[j]
     line.push([...p.clone().lerp(q,.208),w+.208*(v-w)])
    }
   }else line.push([...p,w])
  }
  const form=habits[id]
  const bark=orchard?barks.orchard:form&&!birch?barks[grove[id][5].foliage]:null
  wood(line,birch,sides,form?.rough??.06,bark)
 }
 function trunk(t,lean=0){
  if(upright)return foot.clone().add(V(0,H*t,0))
  return foot.clone().add(V(W*(.047*sin(t*7+phase)*t+lean*t),H*t,W*(.054*sin(t*9)*t+lean*t*.32)))
 }
 function stem(lean,width,birch=false){
  const chain=[-.025,.028,.105,.201,.349,.47,.55,.67,.79,.89,1].map(t=>[trunk(t,lean),width*(1.02-t*.93)*(t<.04?1.39:1)])
  limb(chain,birch,9)
  for(let i=0;i<5;i++){
   const a=i*TAU/5+phase
   limb([[trunk(.052,lean),width*.69],[foot.clone().add(V(cos(a)*width*1.7,.033,sin(a)*width*1.7)),width*.48],[foot.clone().add(V(cos(a)*width*3.47,-.057,sin(a)*width*3.47)),width*.09]],birch)
  }
  return chain
 }
 function spire(){
  const larch=name==='落叶松',blue=name==='蓝杉',silver=name==='冷杉'
  const levels=habits[id]?(H<2.5?5:habits[id].tiers):H<2.5?6:silver?9:larch?11:12
  const lean=r(-.09,.10)
  const form=habits[id],line=stem(lean,(form?.girth??.02)*H)
  for(let i=0;i<levels;i++){
   const f=i/levels,t=(larch?.226:silver?.155:.121)+f*(larch?.719:silver?.764:.793)
   const length=W*(1-f)**(silver?1.09:blue?.91:.84)*(1+.066*sin(phase+3*i))
   const branches=floor((larch?6:8)-f*3)
   for(let j=0;j<branches;j++){
    const angle=j*TAU/branches+phase+i*2.39+r(-.22,.22)
    const u=V(cos(angle),0,sin(angle)),v=V(-u.z,0,u.x)
    const drift=sin(phase+1.73*i+2.13*j)
    const joint=t+r(-.014,.014)+(form?.023*drift:0)
    // Shorten one sector on some whorls, leaving a notch between tiers.
    const notch=form&&i%3!==1&&j===(i*3+1)%branches
    const w=length*r(.71,1.14)*(notch?.54:form?1+.11*drift:1)
    const start=form||larch?onStem(line,foot.y+joint*H):trunk(joint,lean)
    const tip=start.clone().addScaledVector(u,w)
    let mid
    if(larch){
     // Larix gmelinii has spreading limbs. Give each branch one overall
     // bearing, then a shallow bow relative to that line. Do not force
     // every midpoint below its socket and every tip above it.
     const habit=form??growth.larch
     tip.y+=w*(habit.lift*f**1.6-.035+r(-.09,.09))
     mid=start.clone().lerp(tip,.52+.083*drift)
     mid.y+=w*(.022*drift-habit.sag*(1-f))
     mid.addScaledVector(v,.042*w*drift)
    }else{
     const lift=form?.lift??(silver?-.081:blue?.035:-.014)
     const droop=form?form.sag+.053*(1+drift):.12
     mid=start.clone().addScaledVector(u,w*.57).add(V(0,-w*droop,0))
     if(form)mid.addScaledVector(v,.103*w*drift)
     tip.y+=w*(lift+r(-.106,.146))
    }
    limb([[start,w*.032],[mid,w*.02],[tip,.004]],false,4)
    if(larch){
     // A few slender sprays alternate along longer, older arms. Start
     // exactly on the two real wood segments, even after changing height.
     const count=w>W*.63?3:w>W*.32?2:1
     for(let k=0;k<count;k++){
      const bend=sin(angle*3+2.8*k+i),side=(j+k)%2?1:-1
      const t=.67+.12*bend-.22*k
      const p=t>.5?mid.clone().lerp(tip,2*t-1):start.clone().lerp(mid,2*t)
      const q=p.clone().addScaledVector(u,w*(.22+.068*drift)).addScaledVector(v,side*w*(.17+.064*bend))
      q.y+=w*(.083+.12*bend+.13*f)
      wood([[...p,w*.011],[...q,w*.002]],false,3,0,form?barks.larch:null,evenBark)
     }
    }
    const massH=(larch?.145:silver?.156:.176)*W*(1-.63*f)
    const shade=r(-.067,.068)
    for(let k=0;k<3;k++){
     const p=k===0?start.clone().lerp(mid,.57):k===1?mid:tip
     const b=(1-.20*k),radius=.51*w+.036
     mass(p,radius*b,massH*b,radius*(larch?.69:.72)*b,angle,-.11+k*(silver?.12:.20),shade,true)
     if(k===2||larch)continue
     for(const s of [-1,1]){
      const bud=p.clone().addScaledVector(v,s*radius*.51).addScaledVector(u,radius*.19)
      mass(bud,radius*.66,massH*.47,radius*.30,angle+s*.71,.29,shade+.046,true)
     }
    }
   }
  }
  for(let k=0;k<15;k++){
   const t=.46+.035*k
   const radius=W*(.32-.018*k)
   mass(trunk(t,lean),radius*1.41,radius*.79,radius*.76,k*2.4,.91,r(-.07,.08),true)
  }
  // A single tapering leader keeps the tip sharp even on small trees.
  for(let j=0;j<92;j++){
   const f=j/92,a=phase+2.4*j,q=V(cos(a),0,sin(a))
   const p=trunk(.854+f*.155,lean).addScaledVector(q,W*(1-f)*r(.035,.142))
   stamp(p,q.clone().setY(.38),(.062+.098*(1-f))*min(1,W),.06+f*.1,q.clone().setY(1.34+f*4).normalize(),1)
  }
 }
 function column(){
  if(habits[id])return scaleCrown(habits[id])
  const lean=r(-.21,.13)
  stem(lean,.019*H)
  for(let i=0;i<38;i++){
   const t=.106+i*.0228,a=i*2.4+phase
   const w=W*(.704+.32*sin(t*Math.PI))*(1-.48*t)*min(1,(1.13-t)*3.5)
   const p=trunk(t,lean).add(V(w*.42*cos(a),0,w*.42*sin(a)))
   mass(p,w*r(.82,1.41),w*.57,w*.64,a,1.25,r(-.084,.095),true)
  }
 }
 // Low, ascending fans stay close to the main axis. Narrower sprays
 // continue up the outer side of each bough, merging into one spire.
 function scaleCrown(form){
  const line=leader(form),radius=form.girth*H
  for(let i=0;i<18;i++){
   const f=i/18,t=.055+.793*f,a=phase+2.4*i
   const u=V(cos(a),0,sin(a)),v=V(-u.z,0,u.x)
   const w=W*(.82+.225*sin(Math.PI*f))*(1-.56*f*f)*(.925+.13*sin(4*i+phase))
   const y=t+.168*(1-.41*f)
   const base=onStem(line,foot.y+H*t)
   const elbow=onStem(line,foot.y+H*(t+.038)).addScaledVector(u,.42*w)
   const tip=onStem(line,foot.y+H*y).addScaledVector(u,.643*w).addScaledVector(v,.091*w)
   const thick=radius*(.31-.19*f)
   limb([[base,thick],[elbow,thick*.67],[tip,thick*.103]],false,5)
   const pad=elbow.clone().lerp(tip,.48)
   const tone=r(-.062,.061)
   mass(pad,w*.825,w*.56,w*.577,a,1.24,tone,true)
   mass(tip,w*.79,w*.36,w*.364,a,1.395,tone+.027,true)
  }
  mass(line.at(-2)[0],.093*H,.255*W,.23*W,phase,1.52,.04,true)
 }
 // Fruit trees branch into a handful of spreading, weight-bearing
 // scaffolds. Follow those arms out to the short bearing shoots instead
 // of attaching a full spoke to the trunk for every tuft.
 function scaffolds(point,radius){
  const arms=[]
  for(let i=0;i<5;i++){
   const a=phase+2.4*i+.14*sin(4*i),u=V(cos(a),0,sin(a)),v=V(-u.z,0,u.x)
   const low=.196+.054*i,high=.43+.044*i+.026*sin(i*7)
   const start=point(low),end=point(high).addScaledVector(u,W*(.42+.067*cos(7*i)))
   const bend=start.clone().lerp(end,.417).addScaledVector(v,.054*W*sin(i+1))
   bend.y+=H*(.042-.018*i)
   const turn=bend.clone().lerp(end,.56).addScaledVector(v,-.041*W*cos(i*.7))
   turn.y-=H*.027
   const w=radius*(.663-.048*i)
   limb([[start,w],[bend,w*.78],[turn,w*.643],[end,w*.476]],false,8)
   arms.push({end,bend,u})
  }
  return arms
 }
 // Block in each crown from the ends of its main branches. The small
 // volumes break the contour without adding a wooden spoke per brush mark.
 function head(center,width,height,tone,tilt=.08,branch=null){
  const w=W*width,h=H*height
  mass(center,w,h,w*.92,phase,tilt,tone)
  for(let k=0;k<4;k++){
   const a=phase+TAU*k/4+r(-.29,.29),size=r(.42,.65)
   const q=center.clone().add(V(w*.76*cos(a),h*r(-.36,.38),w*.73*sin(a)))
   // The lowest birch sprays arch back over their bough. Keep the
   // gap below them, breaking the round clump at a bare branch tip.
   if(branch&&k<2){
    q.lerp(center,.7).addScaledVector(branch,-w*(k?.46:.99))
    q.y+=h*(k?1.05:.45)
   }
   mass(q,w*size,h*size,w*size*.89,a,tilt,tone+r(-.026,.036))
  }
 }
 // Short buttress roots descend into the actual slope. Keep the first
 // ring buried in the stem and each last ring under the soil surface.
 function rootFlare(line,radius,birch){
  const start=onStem(line,foot.y+radius*1.95)
  for(let i=0;i<4;i++){
   const a=phase+TAU*i/4+.23*sin(i*3.7)
   const run=radius*(3.18+.55*cos(phase+5*i))
   const point=(t,h)=>{
    const x=foot.x+run*t*cos(a),z=foot.z+run*t*sin(a)
    return V(x,ground(x,z)+radius*h,z)
   }
   limb([[start,radius*.68],[point(.32,.53),radius*.58],
    [point(.64,.065),radius*.31],[point(1,-.21),radius*.057]],birch,6)
  }
 }
 function leader(form,lean=V(),birch=false){
  const radius=H*form.girth
  // Let adjacent birches lean away from one another without displacing
  // their roots. Bound the lean as a fraction of height, even for wide trees.
  const heading=.42*sin(phase),c=cos(heading),s=sin(heading)
  const drift=birch?.016*sin(phase*2)-.086*lean.z:0
  const line=form.stem.map(([t,x,z,taper])=>{
   const f=max(0,t)
   const offset=V(x*c-z*s+drift*f,t,x*s+z*c).addScaledVector(lean,f*.165)
   return [foot.clone().addScaledVector(offset,H),radius*taper]
  })
  limb(line,birch,form===growth.oak?11:10)
  rootFlare(line,radius,birch)
  return line
 }
 function broadCrown(form){
  const cherry=form===growth.cherry,fan=form===growth.ginkgo,birch=form===growth.birch
  // In a close birch stand the leaders turn towards the open side.
  // Only overlapping crowns compete. Leave the original feet in place.
  const lean=V()
  if(birch)for(const [,x,z,,width] of grove){
   const away=V(foot.x-x,0,foot.z-z),d=away.length()
   if(d>0&&d<W+width)lean.addScaledVector(away,(1-d/(W+width))/d)
  }
  lean.clampLength(0,.54)
  const line=leader(form,lean,birch),radius=H*form.girth
  const count=form.arms,turn=birch||fan?phase:.42*sin(phase)
  for(let i=0;i<count;i++){
   // The birch starts with two opposing low branches. Higher limbs
   // spiral around the leader to fill the crown from every angle.
   const bearing=birch&&i<2?.22*sin(phase)-.27+(i+1)*Math.PI:turn+i*2.4
   const f=i/count,a=bearing+r(-.27,.27),u=V(cos(a),0,sin(a)),v=V(-u.z,0,u.x)
   const level=form.base+f*form.range+r(-.025,.025)
   const joint=level-form.rise*(1-.48*f)
   const start=onStem(line,foot.y+H*joint)
   const reach=fan?.44+.25*sin(3.9*f):birch?.8-.59*f*f:.91-.37*f
   const length=W*reach*r(.83,1.08)*(birch&&i<2?1.1:1)
   const end=onStem(line,foot.y+H*level).addScaledVector(u,length)
   const mid=start.clone().lerp(end,form.knee).addScaledVector(v,form.turn*W*sin(phase+i))
   const curl=sin(phase+2.7*i)
   mid.y+=H*(form.bend+.024*curl)
   const elbow=mid.clone().lerp(end,.56).addScaledVector(v,-.043*W)
   elbow.y+=H*(cherry?.016:birch?-.008:-.022)
   // Ease the branch out along the trunk before turning it towards
   // the crown. The thick collar starts inside the parent stem.
   const collar=start.clone().lerp(mid,.32)
   collar.y+=H*form.rise*.086
   const w=radius*(birch?.42:fan?.41:.55)*(1-.68*f)
   limb([[start,w*1.19],[collar,w*.86],[mid,w*.57],[elbow,w*.27],[end,w*.058]],birch,7)
   // Low forks break away from a connected upper crown. The small
   // inside pad grows from the elbow, keeping the bole visible below.
   const breadth=birch?.73+.48*sin(3.75*f):1-.19*f
   const width=form.width*breadth*(1+.087*curl)
   const depth=form.depth*(1-.22*f)*(1-.12*curl),tone=r(-.057,.048)
   const padWidth=width*(birch&&i<3?.92:1)
   head(end,padWidth,depth,tone,form.tilt,birch&&i<2?u:null)
   if(!birch||i>=3){
    const bud=mid.clone().lerp(elbow,.78).addScaledVector(v,W*width*.32)
    bud.y+=H*depth*.38
    mass(bud,W*width*.67,H*depth*.78,W*width*.57,a,.21,tone+.027)
   }
  }
  head(line.at(-1)[0],form.width*(fan?.76:birch?.97:1.09),form.depth,.055,form.tilt)
 }
 // A mature oak has a few weight-bearing limbs. Their ends carry whole
 // lobes of the crown, so there is no spoke or twig for each leaf.
 function oldOak(){
  const form=growth.oak,radius=form.girth*H,turn=.42*sin(phase)
  const line=leader(form)
  const point=(x,y,z)=>foot.clone().add(V(W*(x*cos(turn)-z*sin(turn)),H*y,W*(x*sin(turn)+z*cos(turn))))
  function bough(start,...rings){
   const path=rings.map(([x,y,z,w])=>[point(x,y,z),radius*w])
   path.unshift([start,path[0][1]*1.23])
   limb(path,false,8)
   return path.map(([p])=>p)
  }
  const left=bough(line[4][0],[-.21,.349,.055,.476],[-.432,.392,.118,.371],
   [-.645,.419,.14,.24],[-.815,.497,.117,.091])
  const right=bough(line[5][0],[.179,.428,.124,.473],[.392,.466,.176,.35],
   [.618,.514,.178,.235],[.799,.644,.16,.086])
  const back=bough(line[6][0],[-.041,.563,-.363,.34],[-.237,.664,-.638,.108])
  const high=bough(line[7][0],[.319,.696,-.148,.22],[.563,.778,-.216,.074])
  const front=bough(line[6][0],[.07,.588,.359,.289],[.129,.66,.671,.088])
  const shoulder=bough(left[2],[-.483,.572,-.11,.222],[-.523,.702,-.216,.077])
  head(left.at(-1),.411,.127,-.033)
  head(right.at(-1),.394,.139,.002)
  head(back.at(-1),.451,.161,-.039)
  head(shoulder.at(-1),.364,.14,.024)
  head(high.at(-1),.428,.141,.042)
  head(front.at(-1),.416,.14,-.012)
  head(line.at(-1)[0],.489,.147,.072)
 }
 // A low fruiting crown. Build the wood first so leaf density cannot
 // move a bearing limb. Each fork carries two pads and short fruit spurs.
 function orchardCrown(){
  const form=growth.apple,line=leader(form),radius=H*form.girth
  const pads=[]
  for(let i=0;i<6;i++){
   const f=i/6,a=phase+2.4*i+.17*sin(i*3),u=V(cos(a),0,sin(a)),v=V(-u.z,0,u.x)
   const start=line[4+i][0],width=radius*(.592-.331*f)
   const reach=W*(.896-.436*f*f)*r(.87,1.053)
   const tip=foot.clone().addScaledVector(u,reach)
   tip.y+=H*(.431+.356*f+.026*cos(i*4))
   const joint=start.clone().lerp(tip,.284).addScaledVector(v,.046*W)
   joint.y+=.068*H
   const fork=joint.clone().lerp(tip,.473).addScaledVector(v,.025*W)
   fork.y+=H*(.014+.023*sin(i))
   const bud=fork.clone().addScaledVector(v,-.327*W).addScaledVector(u,.087*W)
   bud.y+=.108*H
   limb([[start,width],[joint,.772*width],[fork,.518*width],[tip,.092*width]],false,7)
   limb([[fork,.348*width],[bud,.068*width]],false,5)
   pads.push([tip,a,.343-.043*f,.105-.014*f],[bud,a-.615,.279,.086])
  }
  pads.push([line.at(-1)[0],phase,.401,.132])
  // Six potential fruit sites per pad allow up to 72 apples.
  for(const [p,a,size,depth] of pads){
   const w=size*W,h=depth*H,tint=r(-.056,.042)
   mass(p,w,h,.83*w,a,.06,tint)
   for(let k=0;k<5;k++){
    const b=a+TAU*k/5+r(-.22,.22)
    const q=p.clone().add(V(.792*w*cos(b),h*r(-.56,.38),.716*w*sin(b)))
    mass(q,.568*w,.623*h,.499*w,b,-.08,tint+r(-.019,.046))
   }
  }
 }
 function deciduous(){
  if(habits[id]===growth.apple)return orchardCrown()
  if(habits[id]===growth.oak)return oldOak()
  if(habits[id])return broadCrown(habits[id])
  const birch=name==='白桦',fan=name==='银杏',oak=name==='栎树',red=name==='红枫'
  const lean=birch?.12:fan?-.07:red?.24:oak?-.13:.12
  const radius=H*(birch?.018:fan?.024:oak?.052:.037)
  const whorls=birch?24:fan?30:oak?27:23
  const orchard=orchardTree(id)
  const trunkTip=birch||fan?1:orchard?.807:.885
  const stemPoint=t=>trunk(t,lean).add(V(lean*W*.47*sin(7*t),0,.08*W*sin(t*10)))
  limb([-.042,.015,.069,.19,.28,.38,.51,.6,.7,orchard?.754:.83,trunkTip].map(t=>[stemPoint(t),radius*(1.05-t)*(t<.03?1.48:1)]),birch,10)
  const arms=orchard?scaffolds(stemPoint,radius):null
  for(let i=0;i<whorls;i++){
   const f=i/whorls,a=phase+2.4*i+r(-.24,.29),u=V(cos(a),0,sin(a))
   const height=birch?.352+.63*f:fan?.414+.584*f:.497+.454*f
   const spread=fan?(.36+.74*sin(f*2.66)):(birch?.72+.28*sin(f*Math.PI):1)*sqrt(1-f**1.8)
   const w=spread*W*r(.52,.92)
   let start=stemPoint((.183+f*.48)*r(.88,1.08))
   if(arms&&f<.755){
    const arm=arms.reduce((best,arm)=>u.dot(best.u)>u.dot(arm.u)?best:arm)
    start=i%4===1?arm.bend:arm.end
   }
   const end=stemPoint(height).addScaledVector(u,w)
   end.y+=H*r(-.044,.054)
   const mid=start.clone().lerp(end,.49).add(V(.14*cos(a+1.7),H*(fan?.052:orchard?.023*cos(i*3.7):-.042),.14*sin(a+1.7)))
   const elbow=mid.clone().lerp(end,.54).add(V(r(-.118,.116),H*.021,r(-.12,.12)))
   if(orchard){
    const w=radius*(.28-.159*f)
    limb([[start,w],[mid,.714*w],[elbow,.402*w],[end,.004]],false,6)
   }else limb([[start,radius*(birch?.377:.418)*(1-f*.70)],[mid,radius*.214],[elbow,radius*.112],[end,.006]],birch)
   const size=W*(birch?.309:oak?.397:fan?.281:.319)*r(.74,1.17)*(1-.25*f)
   const depth=size*(red?.36:fan?.68:oak?.78:birch?.94:.55)
   const tone=r(-.09,.078)
   mass(end,size,depth,size*.91,a,fan?.71:.13,tone)
   for(let k=0;k<6;k++){
    const b=TAU*k/6+a
    const q=end.clone().add(V(cos(b)*size*r(.57,1.09),r(-.45,1.03)*depth,sin(b)*size*r(.65,1)))
    const s=r(.36,.72)
    if(orchard){
     const base=k%2?end:elbow
     const joint=base.clone().lerp(q,.439)
     joint.y-=.024
     limb([[base,.0062],[joint,.0041],[q,.0022]],false,4)
    }else if(!(k%2))limb([[elbow,radius*.094],[q,.004]],birch,4)
    else forks.push([end,q,birch,id])
    mass(q,size*s,depth*s,size*s*.92,b,fan?.72:.21,tone+r(-.04,.06))
   }
  }
 }
 // Sunlit pine fans grow from long woody arms. Two forks support the
 // silhouette of a whole pad, rather than one spoke per needle cluster.
 function pineCrown(){
  const form=habits[id],line=leader(form),radius=H*form.girth
  const pads=[]
  for(let i=0;i<6;i++){
   const f=i/6,a=phase+i*2.4+r(-.15,.15)
   const u=V(cos(a),0,sin(a)),v=V(-u.z,0,u.x)
   const start=onStem(line,foot.y+H*(.389+.438*f))
   const reach=W*(.986-.453*f)*r(.831,1.05)
   const w=radius*(.47-.221*f)
   const fork=start.clone().addScaledVector(u,.507*reach).addScaledVector(v,.068*W)
   fork.y+=H*(.042+.024*cos(i))
   const elbow=fork.clone().addScaledVector(u,.292*reach).addScaledVector(v,-.062*W)
   elbow.y+=H*(.016+.027*sin(i))
   const tip=elbow.clone().addScaledVector(u,.201*reach)
   tip.y+=H*(.09-.028*f)
   const side=fork.clone().addScaledVector(v,.353*reach).addScaledVector(u,.096*reach)
   side.y+=.076*H
   limb([[start,w],[fork,.69*w],[elbow,.451*w],[tip,.109*w]],false,7)
   limb([[fork,.426*w],[side,.103*w]],false,5)
   pads.push([tip,a,.456-.078*f],[side,a+.922,.339-.06*f])
  }
  pads.push([line.at(-1)[0],phase,.575])
  for(const [p,a,size] of pads){
   const w=W*size,tint=r(-.061,.047)
   mass(p,w,.368*w,.92*w,a,.115,tint,true,1.4)
   for(let j=0;j<5;j++){
    const b=a+TAU*j/5+r(-.223,.223),gain=r(.41,.718)
    const q=p.clone().add(V(.739*w*cos(b),w*r(-.17,.129),.791*w*sin(b)))
    mass(q,gain*w,.343*gain*w,.886*gain*w,b,.224,tint+r(-.031,.061),true,1.29)
   }
  }
 }
 function umbrella(){
  if(habits[id])return pineCrown()
  const P=t=>foot.clone().add(V(W*(.31*sin(4.8*t)-.08*t),H*t,.12*W*sin(6*t)))
  const line=[-.06,.025,.12,.23,.39,.50,.66,.78,.94].map(t=>[P(t),H*.051*(1.08-t)*(t<.03?1.53:1)])
  limb(line,false,10)
  const layers=12
  for(let i=0;i<layers;i++){
   const f=i/layers,t=.334+.564*f,a=phase+i*2.4,u=V(cos(a),0,sin(a))
   const p=P(t),w=W*(1-f*.72)*r(.68,1.08)
   const mid=p.clone().addScaledVector(u,.53*w).add(V(0,-.056*H,0))
   const end=p.clone().addScaledVector(u,w).add(V(0,.063*H,0))
   const base=P(t-.114)
   limb([[base,.024*H],[mid,.016*H],[end,.006*H]])
   for(let k=0;k<7;k++){
    const b=k*2.4+a,size=W*r(.25,.42)*(1-.28*f)
    const crest=end.clone().add(V(cos(b)*size,.034*H+r(-.085,.149),sin(b)*size*.66))
    limb([[mid,.011*H],[end.clone().lerp(crest,.53),.004*H],[crest,.008]],false,4)
    mass(crest,size,size*.373,size*.69,b,.094,r(-.08,.105),true,1.16)
    mass(crest.clone().add(V(0,.146*size,0)),size*.57,size*.36,size*.621,b,.21,.08,true)
   }
  }
  mass(P(.927),W*.517,W*.211,W*.46,.27,.13,.08,true)
 }
 for(id=0;id<grove.length;id++){
  branchOwner(id)
  let x,z
  ;[name,x,z,H,W]=grove[id]
  const spec=grove[id][5]
  if(spec.ownSeed)resetSeed(spec.seed)
  foot=V(x,ground(x,z)-.014,z);phase=r(0,TAU);ramp=palettes[name]
  if(spec.courtyard){
   ramp=vermilion
   courtyardMaple(foot,spec,stamp)
  }else ({spire,column,umbrella,broad:deciduous})[spec.form]()
 }
 // Use a separate pass to leave the silhouettes and planting seed intact.
 for(const shoot of shoots){
  const {center,p,norm,u,size,bias}=shoot
  ramp=shoot.ramp;id=shoot.id;branchOwner(id)
  const fork=center.clone().lerp(p,.55).addScaledVector(u,.037)
  if(center.distanceTo(p)>.245){
   const fruitTree=orchardTree(id)
   const tip=fruitTree?fork.clone().lerp(p,.52):p
   limb([[center,fruitTree?.006:.011],[fork,fruitTree?.004:.007],[tip,fruitTree?.0017:.002]],grove[id][0]==='白桦',3)
  }
  for(let k=0;k<4;k++){
   const q=fork.clone().lerp(p,.22+.22*k)
   q.x+=size*r(-.25,.25);q.y-=size*r(.04,.39);q.z+=size*r(-.32,.32)
   stamp(q,norm,size*r(.42,.71),bias+r(-.09,.08),u,0)
  }
 }
 for(const [root,tip,birch,index] of forks){
  id=index;branchOwner(index)
  // A short fork curls up towards the leaf. Finish inside the dab so the
  // stem stays attached when the wind offsets its tips.
  const joint=root.clone().lerp(tip,.54)
  joint.y-=.017
  limb([[root,.0054],[joint,.0039],[tip,.0021]],birch,3)
 }
 const fruit=[]
 // Attach apples at the outer lower edge of distinct leaf clusters.
 for(const [index,row] of grove.entries()){
  const amount=row[5].fruit
  if(!amount)continue
  id=index;branchOwner(index)
  const sites=fruitSites.filter(([i])=>i===index)
  const taken=[]
  // Pick overhanging spurs in several tiers, with a little space for
  // the fruit below each one, avoiding pairs that cut into one another.
  const choices=sites.map(([,root,tip])=>{
   const radial=V(tip.x-row[1],0,tip.z-row[2])
   return {root,tip,reach:radial.length(),dir:radial.normalize()}
  })
  for(let j=0;j<Math.min(amount,sites.length);j++){
   const guide=choices[Math.floor(j*sites.length/Math.min(amount,sites.length))]
   let best=-Infinity,site
   for(const q of choices){
    if(q.used)continue
    const delta=guide.tip.distanceTo(q.tip)
    let space=.483
    for(const p of taken)space=min(space,p.distanceTo(q.tip))
    const score=q.reach-.62*delta+.68*space-7*max(0,.24-space)
    if(score>best){site=q;best=score}
   }
   site.used=true
   const {root,tip,dir}=site
   taken.push(tip)
   const size=row[3]*(.0159+.00251*cos(5*j))
   const center=tip.clone().addScaledVector(dir,.537*size)
   center.y-=size*(2.39+.423*sin(7*j))
   fruit.push([...center,size])
   const spur=pome(center,size)
   const joint=root.clone().lerp(tip,.66)
   joint.y+=size*.41
   limb([[root,.007],[joint,.0055],[spur,.0032]],false,4)
  }
 }
 branchOwner(null)
 const woodBatch=solids(true,fruit.length?apple:null)
 if(single?.courtyard)woodBatch.material.defines.RIDGED_BARK=1
 if(atlas&&!modelOnly){
  woodBatch.material.defines.WOODLAND_BARK=1
  woodBatch.material.uniforms.treeFoot={value:grove.map(([,x,z])=>ground(x,z))}
 }
 if(rooted){
  woodBatch.material.defines.RIGID_BOLE=1
  if(modelOnly)woodBatch.userData.preserveStructure=true
 }
 if(fruit.length)woodBatch.userData.fruit=fruit
 // Keep only local pigment, normals and crown offsets. The shader samples
 // the current light-space depth of this tree and all its neighbours.
 const offsets=[],ink=[],directions=[],shape=[],normals=[]
 for(let i=0;i<points.length;i++){
  const p=points[i],n=axes[i],k=kinds[i],s=scales[i]
  normals.push(...n,owner[i])
  ink.push(paletteRow(species[i]),.188+.09*p.y/7+.038*n.y+.86*tones[i],r(-.018,.018))
  const dir=orchardTree(owner[i])?dirs[i].clone().addScaledVector(n,.365).normalize():dirs[i]
  offsets.push(...p);directions.push(...dir,k)
  shape.push(s*(k?1.61:1.27),s*r(.64,1.05),r(-.44,.44),floor(r(0,16)))
 }
 return renderMarks(offsets,ink,directions,shape,atlas||canopyAtlas(),true,true,normals,side,rooted)
}
