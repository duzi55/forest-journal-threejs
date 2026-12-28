import {leafFall} from './leaf-fall.js'
import {paletteRow,paletteSource} from '../../src/lighting/light.js'
import {palette} from '../../src/materials/batches.js'

// Reuse the actual branch paths emitted with the wood triangles. Each
// attachment has a fixed position along its parent segment, independent
// of time and camera. Never reseed the tree when seeking through a study.
const clamp=t=>Math.min(1,Math.max(0,t))
function ease(t,start,end){
 const f=clamp((t-start)/(end-start))
 return f*f*(3-2*f)
}
const mix=(a,b,t)=>a+(b-a)*t
const phase=i=>i*.61803398875%1
const firstAge=(t,mark)=>t+(mark<3 ? .073 : 0)-.24*(mark/120)**.66

// Three adjacent rows in the linearly sampled pigment atlas. Each bud
// can move from fresh to summer green, then to its own original colours.
// Register each ramp only once. No light, opacity or shader changes.
const spring=palette('173c31 245538 387238 539037 75ad40 94c650 aedb69 c8ed8b')
const summer=palette('132f2a 1e4431 2d5c36 437636 5e903c 7aaa47 9cc55d b9df7b')
const golden=palette('4b3323 775222 9e721f bf9324 e5b431 f3ce4b f7dc80 fceda5')
const bronze=palette('392520 50312a 70412e 875234 a16740 b98056 d1a477 e2c088')
const frosty=palette('182830 253639 314541 415b4c 566c50 78875c 9ba675 c1c688')
const petal=palette('5a2e3c 7b4153 a3626b c67b79 e79a94 f4b8a9 f5d8bf fff2df')
const flushRows=new Map()
function flushRow(row){
 if(!flushRows.has(row)){
  const target=paletteSource(row)
  const first=paletteRow(t=>spring(t))
  paletteRow(t=>summer(t))
  paletteRow(t=>target(t))
  flushRows.set(row,first)
 }
 return flushRows.get(row)
}

// Relative timing for the illustrated life stages, not ages in years.
// start of lateral growth, opening of the crown, thickening, flush shape
const habits={
 'redwood':[.16,.53,1.56,.73],
 'sun-pine':[.11,.46,1.18,.92],
 'mist-fir':[.04,.36,1.12,.68],
 'pine':[.08,.41,1.18,.85],
 'silver-birch':[.12,.46,1.02,.82],
 'ginkgo':[.17,.55,1.28,.67],
 'spruce':[.04,.36,1.15,.81],
 'maple':[.09,.42,1.14,1.17],
 'blue-spruce':[.035,.33,1.22,.86],
 'cherry':[.085,.43,1.16,1.14],
 'apple':[.055,.37,1.11,1.24],
 'oak':[.11,.51,1.39,1.23],
 'honey-crown':[.065,.37,1.21,1.18],
 'fir':[.05,.35,1.18,.79],
 'birch':[.16,.52,1.08,.76],
 'larch':[.075,.39,1.13,.82],
 'juniper':[.025,.32,1.04,.62],
 'black-pine':[.135,.54,1.38,.87],
 'longleaf':[.155,.54,1.08,.82],
 'windswept-pine':[.11,.5,1.48,.77]
}

function nearest(edges,x,y,z){
 let parent,along,best=Infinity
 for(const e of edges){
  const dx=x-e.a.x,dy=y-e.a.y,dz=z-e.a.z
  const t=clamp((dx*e.x+dy*e.y+dz*e.z)*e.inv)
  const d=(dx-t*e.x)**2+(dy-t*e.y)**2+(dz-t*e.z)**2
  if(d<best){best=d;parent=e;along=t}
 }
 const {a,b,x:u,y:v,z:w}=parent
 return {a,b,t:along,x:x-a.x-along*u,y:y-a.y-along*v,z:z-a.z-along*w,
  birth:mix(a.birth,b.birth,along)}
}

// Keep each ring and its small painted bark marks on the same section.
function bindWood(nodes,src,start,end){
 const bindings=[]
 for(let i=start*3;i<end*3;i+=3){
  let closest=Infinity,node
  for(const p of nodes){
   const d=(src[i]-p.x)**2+(src[i+1]-p.y)**2+(src[i+2]-p.z)**2
   if(d<closest){node=p;closest=d}
  }
  bindings.push(node)
 }
 return bindings
}
export function treeGrowth(model,asset){
 const key=(asset.baseId||asset.id).slice(5)
 if(!habits[key])throw Error(asset.id+' 缺少树种生长参数')
 const [lateral,spread,thickness,fan]=habits[key]
 const wood=model.content.children.find(o=>o.userData.treePart==='wood')
 const crown=model.content.children.find(o=>o.userData.treePart==='crown')
 const {position}=wood.geometry.attributes
 const {anchor,shape,ink,direction}=crown.geometry.attributes
 const bark=position.array.slice(),leaves=anchor.array.slice(),sizes=shape.array.slice()
 // Stagger young deciduous shoots up the stem. Maple and our ash-like
 // reference grow in opposite pairs, firs and pines in tiers of sprays.
 const tiers=['mist-fir','pine','sun-pine','spruce','blue-spruce','fir','larch','black-pine','windswept-pine'].includes(key)
 const spokes=tiers?4:key==='maple'||key==='longleaf'?2:1
 const levels=tiers?4:spokes===2?5:7
 const shoots=1+spokes*(levels-1)
 // Borrow a few marks throughout the canopy so no single adult bough
 // disappears as a side effect of supplying the first leaves.
 const stride=Math.max(6,Math.ceil(anchor.count/120))
 const handover=key==='longleaf' ? .68 : .61
 const pigment=ink.array.slice(),axes=direction.array.slice()
 const evergreen=tiers&&key!=='larch'||key==='juniper'||key==='redwood'
 const lateColour=evergreen ? .52 : .79
 const yellow=paletteRow(golden),dry=paletteRow(bronze),cold=paletteRow(frosty),pink=paletteRow(petal)
 const yellowInFall=['cherry','honey-crown','birch','silver-birch','apple'].includes(key)||
  key==='longleaf'&&model.recipe.params.green
 const fallRow=key==='oak'?dry:yellowInFall?yellow:null
 const paths=wood.userData.branchPaths
 const stem=paths[0].line
 const [x0,,z0]=stem[0],base=-model.content.position.y-wood.position.y
 const h=stem.at(-1)[1]-base
 // The campsite pair was painted in shared local coordinates, then separated.
 const offset=wood.position.clone().sub(crown.position)
 const edges=[],limbs=[]
 for(const [index,{line,start}] of paths.entries()){
  const [x,y,z,w]=line[0],fruit=line.length===1
  const root=index>0&&line.at(-1)[1]<base+.059*h&&y<base+.24*h
  const parent=index?nearest(edges,x,y,z):null
  const delay=phase(index*13)*.067
  const birth=fruit ? .69+delay : root||!parent ? 0 : Math.min(.67,Math.max(lateral,parent.birth)+.025+delay)
  const nodes=line.map(([x,y,z],j)=>{
   const f=j/(line.length-1||1)
   // Nodes form in order up the leader, then outward along lateral shoots.
   const born=index?birth+f*Math.min(.15,.73-birth):Math.max(0,(y-base)/h-.16)*.48
   return {x,y,z,birth:born,u:x,v:y,w:z,radius:1}
  })
  const end=paths[index+1]?.start??position.count
  const bindings=bindWood(nodes,bark,start,end)
  // Small unconnected paint accents should disappear with the foliage.
  const accent=parent&&!root&&!fruit&&w<.003*h&&Math.hypot(parent.x,parent.y,parent.z)>w*3
  limbs.push({parent,root,fruit,accent,nodes,bindings,start:start*3,birth})
  // The many painterly outer twigs attach to the scaffold. Excluding them
  // as parents also prevents shoots reaching back into neighbouring sprays.
  if(!index||!root&&(w>=h*.003||key==='larch'&&nodes.length===3)){
   for(let i=1;i<nodes.length;i++){
    const a=nodes[i-1],b=nodes[i]
    const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
    edges.push({a,b,x,y,z,inv:1/(x*x+y*y+z*z||1)})
   }
  }
 }
 const buds=[]
 for(let i=0;i<anchor.count;i++){
  const j=3*i
  const bud=nearest(edges,leaves[j]-offset.x,leaves[j+1]-offset.y,leaves[j+2]-offset.z)
  // Leaf cohorts share a supporting segment, but break bud in waves.
  bud.start=Math.min(.695,Math.max(lateral,bud.birth)+.016+.132*phase(i*7))
  bud.row=flushRow(pigment[j])
  bud.colour=lateColour+.05*clamp(1-(leaves[j+1]-offset.y-base)/h)+.03*phase(i*13)
  buds.push(bud)
 }
 const fall=leafFall(model,crown,wood,{buds,h,dry,yellow,evergreen,key,limbs})
 // Hold the scaffold at the chosen age. Season changes which organs it
 // carries. All edits below read a newly sampled pose, never the last season.
 function seasonalPose(t,season,p,s){
  const winter=season==='winter',autumn=season==='autumn',springTime=season==='spring'
  const fruitScale=autumn?1:season==='summer' ? .48 : 0
  for(const limb of limbs){
   if(limb.fruit&&fruitScale<1){
    const j=limb.start
    // At zero each apple and its petiole collapse onto one point.
    for(let i=j+3;i<j+limb.bindings.length*3;i+=3){
     for(let k=0;k<3;k++)p[i+k]=mix(p[j+k],p[i+k],fruitScale)
    }
   }else if(winter&&!evergreen&&limb.accent){
    const j=limb.start
    for(let i=j+3;i<j+limb.bindings.length*3;i++)p[i]=p[j+i%3]
   }
  }
  for(let i=0;i<buds.length;i++){
   const j=i*3,k=i*4,bud=buds[i]
   if(s[k]===0)continue
   const flush=phase(i*7),young=i%stride===0
   const age=young&&t<handover?firstAge(t,i/stride):t-Math.max(young?handover:0,bud.start)
   const full=ease(age,.06,.205)
   let colour=bud.row+full,length=1,width=1
   if(winter){
    if(evergreen){
     colour=cold;length=.955;width=.92
    }else{
     // Some young oaks keep a few dry leaves low down over winter.
     colour=dry;length=width=.74
    }
   }else if(evergreen){
    // Last year's needles surround the pale current flush.
    if(!springTime||flush>.32)colour=bud.row+full*(1+ease(age,.15,.265))
    else{length=.77;width=.72}
   }else if(springTime){
    const opening=ease(flush,.035,.86)
    colour=bud.row+.56*full*opening
    length=.43+.52*opening;width=length*(.51+.46*opening)
    if(t>.56&&full>.86&&(key==='cherry'||key==='apple')&&flush<(key==='cherry' ? .72 : .075)){
     colour=pink;length=width=key==='cherry' ? .91 : .48
    }
   }else if(autumn){
    const changed=ease(age,.145,.261)*ease(t,.24,.53)
    // Some recipes already have an autumn palette. On the fruit tree
    // keep green leaf clusters around the ripening apples at harvest.
    if(fallRow!==null&&changed*(key==='apple' ? .44 : 1)>flush)colour=fallRow
    else if(fallRow===null)colour+=changed
    if(flush<.14*changed)length=width=.38
   }
   ink.array[j]=colour
   s[k]*=length;s[k+1]*=width
  }
 }
 function pose(t,season){
  const p=position.array,c=anchor.array,s=shape.array
  direction.array.set(axes)
  if(t===1){
   p.set(bark);c.set(leaves);s.set(sizes);ink.array.set(pigment)
  }else{
   const height=.145+.855*(1-(1-t)**1.47)
   const girth=.086+.914*t**thickness
   const reach=.07+.93*ease(t,0,1)
   for(const limb of limbs){
    const {parent,root,fruit,bindings,nodes,birth}=limb
    if(!parent){
     // The tip advances up the existing leader. Unformed rings stay
     // closed at the advancing tip, while older rings continue to thicken.
     let prev
     for(const n of nodes){
      const f=(n.y-base)/h
      if(f<=height){
       n.u=x0+(n.x-x0)*reach;n.v=n.y;n.w=z0+(n.z-z0)*reach
      }else{
       const a=prev??n
       const q=clamp((base+height*h-a.v)/(n.y-a.v||1))
       n.u=mix(a.u,x0+(n.x-x0)*reach,q);n.v=base+height*h;n.w=mix(a.w,z0+(n.z-z0)*reach,q)
      }
      n.radius=girth*mix(ease(height-f,0,.147),1,ease(t,.8,1))
      prev=n
     }
    }else{
     const {a,b,t:q}=parent
     const age=clamp((t-birth)/(1-birth))
     const stretch=fruit?ease(age,0,.96):1-(1-age)**(2.65-spread)
     const x=mix(a.u,b.u,q),y=mix(a.v,b.v,q),z=mix(a.w,b.w,q)
     const opening=fruit?1:mix(.55,1,ease(t,lateral,spread+.32))
     let prev
     for(const n of nodes){
      if(root){
       // A young buttress joins much closer to the ground. Growing it
       // from the final, high socket would leave the outer end in midair.
       n.u=x0+(n.x-x0)*girth;n.v=base+(n.y-base)*girth;n.w=z0+(n.z-z0)*girth
       n.radius=girth
       continue
      }
      const k=fruit?stretch:stretch*ease(t,n.birth-.055,n.birth+.145)
      // Grow each internode from its advancing predecessor. Scaling
      // different-aged rings about the socket can pull the tip backwards.
      const radial=k*opening
      n.u=prev?prev.u+(n.x-prev.x)*radial:x+parent.x*radial
      n.v=prev?prev.v+(n.y-prev.y)*k:y+parent.y*k
      n.w=prev?prev.w+(n.z-prev.z)*radial:z+parent.z*radial
      n.radius=fruit?k:Math.min(k,age**.84)
      prev=n
     }
    }
    let j=limb.start
    for(const n of bindings){
     p[j]=n.u+(bark[j]-n.x)*n.radius
     p[j+1]=n.v+(bark[j+1]-n.y)*n.radius
     p[j+2]=n.w+(bark[j+2]-n.z)*n.radius
     j+=3
    }
   }
   const leader=limbs[0].nodes,tip=leader.at(-1)
   // Small lower shoots emerge along the advancing leader. They are shed
   // in turn as the permanent scaffold takes over the canopy.
   const whorls=[]
   for(let m=0;m<levels;m++){
    const y=base+(tip.v-base)*(1-m*(tiers ? .68 : .55)/(levels-1))
    let j=1
    while(j<leader.length-1&&leader[j].v<y)j++
    const a=leader[j-1],b=leader[j],f=clamp((y-a.v)/(b.v-a.v||1))
    const flush=1-ease(t,handover-.23-m*.018,handover-m*.016)
    whorls.push({x:mix(a.u,b.u,f),y,z:mix(a.w,b.w,f),flush})
   }
   for(let i=0;i<buds.length;i++){
    const j=i*3,k=i*4,{a,b,t:q,x,y,z,start,row,colour}=buds[i]
    const young=i%stride===0
    let length,unfold,shade
    if(young&&t<handover){
     const mark=i/stride,shoot=mark%shoots,m=Math.ceil(shoot/spokes)
     const layer=phase(11*mark),bud=whorls[m]
     // Begin with a tip and a pair of blades. The remaining buds
     // appear progressively rather than filling every tier at frame zero.
     const age=firstAge(t,mark)
     unfold=ease(age,.022,.133)
     const size=h*(.032+.074*t)*bud.flush*ease(age,0,.089)
     const angle=m*(spokes===2?1.57:2.4)+shoot*(2*Math.PI/spokes)+phase(mark)*(tiers ? .74 : 1.24)
     const radius=size*fan*layer*(m===0 ? .6 : tiers ? 1.05+.42*m : 1.58)
     c[j]=bud.x+offset.x+Math.cos(angle)*radius
     c[j+1]=bud.y+offset.y+size*(layer*.65-.26)
     c[j+2]=bud.z+offset.z+Math.sin(angle)*radius
     length=size*1.63
     shade=ease(age,.066,.29)*.81
    }else{
     const open=young?Math.max(handover,start):start
     const age=t-open
     // The folded tip lengthens before the blade widens. Opening and
     // colour both depend on time since this bud emerged, not tree size.
     const elongate=ease(age,0,.135)
     unfold=ease(age,.044,.195)
     const expand=elongate*(.22+.78*unfold)*(.17+.83*ease(t,lateral,spread+.42))
     c[j]=mix(a.u,b.u,q)+x*expand+offset.x
     c[j+1]=mix(a.v,b.v,q)+y*expand+offset.y
     c[j+2]=mix(a.w,b.w,q)+z*expand+offset.z
     length=sizes[k]*elongate*(.38+.62*ease(t,.09,.85))
     const mature=ease(age,.06,.205)
     const turn=Math.max(colour,open+.199)
     shade=mature*(1+ease(t,turn,Math.min(.995,turn+.147)))
    }
    ink.array[j]=row+shade
    s[k]=buds[i].length=length
    s[k+1]=length*(sizes[k+1]/sizes[k])*(.135+.865*unfold)
    s[k+2]=sizes[k+2]+(1-unfold)*(i%2?-.64:.64)
    direction.array[k+1]=axes[k+1]+(1-unfold)*.84
   }
  }
  if(season!=='auto')seasonalPose(t,season,p,s)
 }
 function set(t,season='auto',decline=0,transition,settled){
  if(transition){
   pose(t,transition.from)
   fall.save()
  }
  pose(t,season)
  fall.apply(t,season,decline,transition,settled)
  position.needsUpdate=anchor.needsUpdate=shape.needsUpdate=ink.needsUpdate=direction.needsUpdate=true
 }
 return {set,dispose(){set(1)}}
}
