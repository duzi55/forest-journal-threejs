// A pruned habit of the maple study. Internodes are in metres for a 4.52 m
// tree. The accepting bough owns the fork position, even after resizing.
import {scaffold,attachment,shoot,laterals} from './shoots.js'
import {alleyMaple} from './alley-maple.js'
import {V,r,TAU,tri,woodTone} from '../../src/materials/batches.js'
import {wood,barks} from './trees.js'

const bark=barks.maple
// Narrow strips follow the same ring centres as the coarse bark. A separate
// stream keeps the grain from changing the subsequent forks and leaf pairs.
function fissures(rings,thickness){
 let seed=21441
 const pick=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const n=thickness>.07?55:24
 for(let j=0;j<n;j++){
  let angle=TAU*(j+pick()*.6)/n
  const value=pick()<.62?-.07:.86
  let prev
  for(const [x,y,z,w] of rings){
   angle+=.28*(pick()-.45)
   const center=V(x,y,z),axis=V(Math.cos(angle),0,Math.sin(angle))
   const tangent=V(axis.z,0,-axis.x)
   const middle=center.addScaledVector(axis,w*(1.002+.105*pick()))
   const width=w*(j%3?.036:.072)*(.26+pick())
   const a=middle.clone().addScaledVector(tangent,width),b=middle.clone().addScaledVector(tangent,-width)
   const color=woodTone(bark,value+pick()*.12,axis,.36)
   if(prev&&w>.017&&pick()<.56){
    tri(prev.a,prev.b,a,prev.color,prev.color,color)
    tri(prev.b,b,a,prev.color,color,color)
   }
   prev={a,b,color}
  }
 }
}
export function courtyardMaple(foot,{height,radius,density,courtyard},stamp){
 const h=height/4.52,w=radius/2.22,k=Math.min(h,w)
 const point=([x,y,z])=>foot.clone().add(V(x*w,y*h,z*w))
 const seats=new Map(),tips=[]
 function draw(path,sides,grain){
  const rings=path.map(([p,w])=>[...p,w])
  wood(rings,false,sides,grain,bark)
  return rings
 }
 // Preserve the short, angular outline of buttresses and old pruning
 // scars. Only the load-bearing framework carries new shoots.
 function relief(root,thickness,...nodes){
  const path=[[root,thickness*k],...nodes.map(node=>[point(node),node[3]*k])]
  const rings=draw(path,thickness>.07?16:8,.093)
  if(thickness>.034)fissures(rings,thickness)
 }
 function branch(root,thickness,...nodes){
  const knots=nodes.map(node=>[point(node),node[3]*k])
  if(root)knots.unshift([root,thickness*k])
  const {path,joints}=scaffold(knots,.094*k)
  const rings=draw(path,thickness>.07?24:thickness>.027?9:5,.093)
  if(thickness>.034)fissures(rings,thickness)
  for(let i=1;i<knots.length;i++){
   seats.set(knots[i][0],{path,from:joints[i-1],to:joints[i],buds:[]})
  }
  return knots.map(([p])=>p)
 }
 function spray(start,end,width,bias=0,tilt=0){
  seats.get(start).buds.push({target:point(end),size:width*k,bias,tilt})
 }
 function twig(start,end,bias=.01){spray(start,end,0,bias)}
 function flush(){
  for(const {path,from,to,buds} of seats.values()){
   if(!buds.length)continue
   // Targets describe where the foliage belongs. Give the outward one
   // the distal node and release the others farther back on its bough.
   const tangent=path[to][0].clone().sub(path[from][0]).normalize()
   buds.sort((a,b)=>a.target.dot(tangent)-b.target.dot(tangent))
   for(const [i,{target,size,bias,tilt}] of buds.entries()){
    const terminal=to===path.length-1&&i===buds.length-1
    const f=terminal?1:.1+.82*(i+r(.22,.78))/buds.length
    const base=attachment(path,from+f*(to-from))
    const goal=target.clone().sub(base.point)
    if(size)goal.addScaledVector(base.axis,size*.52).add(V(0,size*(.14+tilt*base.axis.x),0))
    const length=Math.max(goal.length(),.48*size,.074*k)
    const head=shoot(base,goal.normalize(),length,(size ? .012 : .0075)*k,(size ? .0017 : .00087)*k,
     Math.max(5,Math.ceil(length/(.091*k))))
    draw(head,5,.055)
    const branches=[head],count=size?Math.round(1.65+size/k*6):length>.45*k?3:2
    laterals(head,count,size ? .84*size : .36*length,(base,dir,span)=>{
     const child=shoot(base,dir,span,(size ? .0048 : .0029)*k,.00074*k,4)
     draw(child,4,.048)
     branches.push(child)
     if(size&&span>.173*k&&r()<.68){
      laterals(child,1,span*.57,(base,dir,len)=>{
       const spur=shoot(base,dir,len,.0022*k,.00057*k,3)
       draw(spur,3,.035)
       branches.push(spur)
      })
     }
    })
    tips.push({branches,size,bias})
   }
  }
  // Foliage density must never alter the winter silhouette. Draw the
  // entire skeleton before consuming a single random number for leaves.
  for(const {branches,size,bias} of tips){
   const count=size?Math.round(11+size/k*29):branches.length
   for(let i=0;i<count;i++){
    const path=branches[i%branches.length],extent=path.length-1
    const s=size?Math.min(size*.49,k*.102)*r(.74,1.15):k*r(.031,.052)
    const tone=r(-.09,.1)+bias,at=r(.31,.89)
    const pairs=Math.max(1,Math.round(density*(size?r(4,8):r(2,5))))
    for(let j=0;j<pairs;j++){
     const {point,axis}=attachment(path,extent*(at+(1-at)*j/pairs))
     const v=V(r(-1,1),r(-.79,.8),r(-1,1)).normalize()
     for(const sign of [-1,1]){
      const side=v.clone().multiplyScalar(sign)
      const p=point.clone().addScaledVector(side,s*r(.13,.86))
      const normal=axis.clone().addScaledVector(side,.81).normalize()
      stamp(p,normal,s*r(.54,1.08),tone+r(-.043,.042),side,0)
     }
    }
   }
  }
 }
 if(courtyard===2){
  alleyMaple(branch,spray,twig,relief)
  return flush()
 }
 const t=branch(null,.13,[0,-.035,0,.18],[.035,.123,.008,.137],[.087,.41,.02,.112],
  [.146,.68,.052,.113],[.229,.931,.071,.099],[.252,1.18,.102,.092],[.19,1.35,.09,.083],
  [.118,1.61,.053,.081],[.135,1.76,.049,.07],[.209,2.013,.085,.064],
  [.161,2.26,.085,.058],[.09,2.475,.13,.045],[.066,2.68,.155,.039],
  [.15,2.96,.155,.031],[.078,3.29,.22,.017],[.026,3.48,.27,.009])
 for(let i=0;i<7;i++){
  const a=i*TAU/7+.28,x=Math.cos(a),z=Math.sin(a),L=r(.18,.34)
  relief(t[1],.087,[.13*x,.047,.1*z,.058],[L*x,-.014,L*.8*z,.028],[1.32*L*x,-.047,L*z,.006])
 }
 const right=branch(t[7],.052,[.238,1.8,.09,.044],[.385,2.02,.18,.039],[.454,2.25,.27,.034],
  [.604,2.49,.31,.027],[.8,2.76,.37,.02],[1.16,2.98,.62,.013],[1.46,3.17,.76,.006])
 const low=branch(t[10],.043,[-.011,2.43,.075,.038],[-.108,2.69,.064,.033],
  [-.353,2.88,-.02,.026],[-.651,2.99,-.067,.019],[-.98,3.025,-.055,.016],
  [-1.32,3.089,-.031,.012],[-1.58,3.158,.026,.007])
 const arch=branch(low[3],.022,[-.571,3.135,.046,.018],[-.752,3.376,.118,.015],
  [-.925,3.58,.13,.011],[-1.221,3.73,.15,.006])
 const far=branch(t[11],.03,[.011,2.78,-.043,.023],[-.128,3.14,-.288,.021],
  [-.285,3.43,-.65,.014],[-.529,3.602,-.924,.009])
 const crown=branch(t[12],.028,[.27,2.83,.326,.021],[.442,3.09,.409,.017],
  [.68,3.34,.356,.014],[.791,3.71,.275,.011],[.954,3.96,.223,.006])
 const fore=branch(t[13],.027,[-.005,3.084,.48,.022],[-.179,3.19,.729,.017],
  [-.426,3.24,.968,.013],[-.595,3.37,1.153,.006])

 const sprays=[
  [low[7],-1.84,3.096,.043,.28,.056,.31],[low[7],-1.53,3.303,.055,.34,.02,.31],
  [low[6],-1.405,2.989,-.018,.32,-.057,.26],[low[6],-1.45,2.88,.219,.24,.159,.48],
  [low[6],-1.557,2.747,.161,.161,.108,.55],
  [arch[4],-1.05,3.96,.131,.192,.175,.31],
  [fore[1],-.508,3.428,.64,.304,.117,.24],
  [low[5],-1.346,3.006,.176,.253,.035],
  [low[2],-.312,2.943,.254,.285,-.086],
  [fore[1],-.279,3.025,.535,.355,.051],
  [low[5],-1.093,3.318,.205,.388,.027,.35],[low[5],-.962,3.02,.087,.334,-.154,.1],
  [low[4],-.716,3.116,-.421,.33,-.186],[low[3],-.404,3.06,.063,.36,-.19],
  [arch[4],-1.154,3.687,.039,.31,.088],[arch[3],-.989,3.548,.305,.351,.057],
  [arch[2],-.733,3.659,.167,.43,.076],[arch[2],-.549,3.451,.204,.446,.004],
  [t[15],-.16,4.106,.116,.46,.139],[t[15],-.313,3.702,.312,.383,.039],
  [t[15],.139,3.731,.178,.405,.066],[t[14],.278,3.422,.287,.407,-.013],
  [crown[3],.678,3.577,.226,.49,.025],[crown[5],.929,3.912,.05,.372,.076],
  [crown[4],1.185,3.511,.113,.435],[crown[3],1.453,3.197,.654,.359,-.064],
  [right[5],.868,3.121,.704,.41,-.091],[right[7],1.746,3.253,.892,.44,.041],
  [right[6],1.183,2.869,.859,.37,-.114],[right[4],.632,2.84,.567,.344,-.162],
  [t[13],.239,2.978,.503,.36,-.155],[fore[2],-.154,3.129,.905,.374,-.09],
  [fore[3],-.379,3.269,1.21,.352,.026],[fore[4],-.654,3.312,1.289,.33,.043],
  [fore[2],.152,3.311,1.187,.399,.042],[crown[2],.508,3.153,1.095,.455,.012],
  [far[4],-.955,3.639,-.965,.445],[far[4],-.465,3.894,-1.074,.45,.067],
  [far[3],.024,3.826,-.543,.438],[far[3],.548,3.512,-.442,.4,-.02],
  [low[5],-1.328,3.281,-.633,.372],[low[4],-.645,3.404,-.676,.449]
 ]
 for(const [parent,x,y,z,...rest] of sprays)spray(parent,[x,y,z],...rest)
 twig(low[7],[-2.178,2.789,.076],.077)
 twig(low[6],[-1.94,2.408,.033],.223)
 twig(low[6],[-1.73,2.562,.145],.165)
 twig(low[7],[-2.094,2.978,.128],.192)
 twig(low[6],[-1.343,2.626,.182],-.024)
 twig(low[5],[-1.249,2.523,-.209],-.295)
 twig(low[3],[-.977,2.56,.154],-.275)
 twig(low[3],[-1.085,2.757,.015],-.157)
 twig(low[4],[-1.51,2.786,.125],.033)
 twig(low[4],[-.518,2.414,-.188],-.179)
 twig(low[2],[-.289,2.476,.202],-.041)
 twig(arch[4],[-1.415,4.206,.106],.149)
 twig(arch[4],[-.932,4.321,.152],.123)
 twig(arch[4],[-1.166,4.397,.098],.107)
 twig(arch[2],[-1.504,3.773,-.04],.118)
 twig(arch[3],[-.784,4.261,-.105],.097)
 twig(t[15],[.368,4.494,.175],.135)
 twig(t[14],[.725,4.198,.121],.051)
 twig(right[3],[.91,2.609,.682],-.147)
 twig(right[6],[2.03,3.013,.947],.04)
 twig(crown[5],[1.523,4.192,.243],.103)
 twig(fore[1],[-.12,2.451,.812],-.202)
 twig(t[10],[.365,2.795,.226],-.114)
 twig(t[11],[-.086,2.897,.244],-.102)
 twig(right[2],[.251,2.843,.247],-.189)
 twig(low[7],[-2.096,2.802,.192],.103)
 twig(arch[4],[-1.285,4.047,.351],.137)
 twig(arch[2],[-1.429,3.802,.269],.126)
 twig(fore[3],[-.81,2.943,1.39],-.028)
 flush()
}
