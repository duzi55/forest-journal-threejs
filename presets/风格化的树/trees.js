import {paint,renderMarks,fir,autumn} from '../../src/materials/brush.js'
import {paletteRow} from '../../src/lighting/light.js'
import {V,C,sin,cos,pow,sqrt,abs,floor,exp,min,max,TAU,r,choose,sat,woodTone,palette,scene,tri,traceBranch,resetSeed,solids} from '../../src/materials/batches.js'
export const barks={
 birch:palette('493239 71535a 998184 bfa9a1 dfd0b9 f6e5c8 fff2d8'),
 pine:palette('311e23 442521 603227 80442a 9e5930 c08047'),
 cedar:palette('211f27 30262a 423131 604136 906043 de914c ffc571'),
 maple:palette('271e29 3d2a31 573634 714b3c 95674b c19064'),
 ginkgo:palette('29242a 433634 584b40 776451 978164 bfa579'),
 oak:palette('241e24 392c2b 514237 69503b 87684b af875b'),
 cherry:palette('281e2a 422530 613638 814c46 996759 c08c72'),
 fir:palette('23242b 353234 504942 6a5f53 8a7963 b4a485'),
 spruce:palette('231f27 392b2c 513837 704c3f 905f45 b9825e'),
 'blue-spruce':palette('1d212a 302f35 494447 615551 837265 a99075'),
 larch:palette('291f25 472c28 694033 89563a af7346 cf935f'),
 juniper:palette('241f29 402c30 5b3c34 7b5140 a57552 c8976f'),
 'black-pine':palette('161920 292427 3d3030 563e34 795744 aa7954'),
 orchard:palette('30262a 453432 5e4336 7c5640 a17a5e c19970'),
 longleaf:palette('2c252b 382f32 483634 574239 715040 8f674f')
}
// Apple skin is a separate, quieter pigment. Keep the small colour
// variations tied to the skin, leaving the solar response to the shader.
export const apple=palette('461e2f 722632 a42c30 c54131 de593a e88e53 f4c573')
const petiole=palette('28252b 40352b 695032 96704a')
const appleLeaf=palette('192f2b 2a4b31 466233 6b813c a3ab4d')
// Revolve the shoulder, dimple and narrower, lobed base. The same
// silhouette, radius and lean are used by all three geometric levels.
export function pome(center,size,n=13,rows=9){
 traceBranch([[...center,size]])
 const phase=1187*size,tilt=.17*sin(phase),cw=cos(tilt),sw=sin(tilt)
 const rotate=(x,y,z)=>V(x*cw-y*sw,y*cw+x*sw,z)
 const place=(x,y,z)=>center.clone().addScaledVector(rotate(x,y,z),size)
 const profile=[[0,-.69],[.34,-.817],[.608,-.738],[.824,-.451],[.97,-.086],
  [1,.329],[.863,.663],[.58,.846],[.295,.775],[0,.57]]
 const ring=[]
 for(let j=0;j<=rows;j++){
  const k=Math.round(9*j/rows),[radius,h]=profile[k],band=[]
  const [u,v]=profile[max(k-1,0)],[w,b]=profile[min(k+1,9)]
  for(let i=0;i<n;i++){
   const a=TAU*i/n,lobe=sin(5*a+phase)
   const width=radius*(1+.037*lobe+.028*sin(3*a-phase))
   const x=cos(a),z=sin(a)
   const p=place(width*x,h+radius*(.021*cos(a)+.051*h*lobe),width*z*.93)
   const normal=rotate((b-v)*x,u-w,(b-v)*z/.93).normalize()
   if(!radius)normal.set(0,j?1:-1,0)
   const streak=radius*(.072*sin(3*a+h*.73-phase)+.031*cos(a*7+1.43*h+phase))
   const tone=.418+.082*sin(phase*2.77)+.123*radius+streak
   band.push({p,dye:woodTone(apple,tone,normal,.274)})
  }
  if(j)for(let i=0;i<n;i++){
   const l=(i+1)%n,A=ring[i],B=ring[l],C=band[i],D=band[l]
   if(j>1)tri(A.p,B.p,C.p,A.dye,B.dye,C.dye)
   if(j<rows)tri(C.p,B.p,D.p,C.dye,B.dye,D.dye)
  }
  ring.splice(0,ring.length,...band)
 }
 const stem=place(.18,1.59,-.08)
 if(n<10)return stem
 const neck=place(.042,1.066,-.029)
 // A short bent stalk nested in the dimple and one folded, pointed leaf.
 const brown=woodTone(petiole,.41,rotate(0,.34,1).normalize(),.23)
 let last
 for(const [p,w] of [[place(0,.53,0),.059],[neck,.053],[stem,.038]]){
  const slice=[]
  for(let i=0;i<4;i++)slice.push(p.clone().addScaledVector(rotate(cos(i*TAU/4),0,sin(i*TAU/4)),size*w))
  if(last)for(let i=0;i<4;i++){
   const k=(i+1)%4
   tri(last[i],last[k],slice[i],brown)
   tri(slice[i],last[k],slice[k],brown)
  }
  last=slice
 }
 const ray=rotate(cos(phase),.24,sin(phase)),side=V(-sin(phase),.49,cos(phase))
 const base=neck.clone().lerp(stem,.37),mid=base.clone().addScaledVector(ray,.84*size)
 const end=base.clone().addScaledVector(ray,2.04*size)
 end.y-=.37*size
 for(const sign of [-1,1]){
  const edge=mid.clone().addScaledVector(side,sign*size*.415)
  edge.y-=.144*size
  const normal=edge.clone().sub(mid).cross(ray).multiplyScalar(sign).normalize()
  const pigment=woodTone(appleLeaf,.496+.052*sign,normal,.265)
  tri(base,mid,edge,pigment)
  tri(mid,end,edge,pigment)
 }
 return stem
}
const scar=palette('291d26 483036 66423a')
const marks=[]
// Tapered, curved branch segments with intermittent dark lenticels on the birch.
export function wood(line,birch,n=7,roughness=.06,finish=null,random=r,guide=line){
 traceBranch(line)
 let last,prior,lastHeights,axis=V(0,0,1)
 const bark=finish||(birch?barks.birch:barks.pine)
 const stripes=Array.from({length:n},()=>random(-.1,.1))
 for(let i=0;i<line.length;i++){
  const [x,y,z,w]=line[i],p=V(x,y,z)
  // On the signature birch, sample lenticels on the original layout.
  // Sliding a collar then changes neither the number of bark strokes nor
  // the following canopy and pine that share this seed.
  const tangent=V(...guide[min(i+1,guide.length-1)]).sub(V(...guide[max(0,i-1)])).normalize()
  const heights=birch?[]:null
  let side=V().crossVectors(axis,tangent).normalize()
  axis=V().crossVectors(tangent,side).normalize()
  let ring=[],cols=[]
  for(let j=0;j<n;j++){
   const a=j*TAU/n
   const normal=axis.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a))
   const grain=random(1-roughness,1+roughness)
   ring.push(p.clone().addScaledVector(normal,w*grain))
   if(birch)heights.push(guide[i][1]+normal.y*(guide[i][3]*grain))
   const light=.44+stripes[j]+random(-.07,.07)-max(0,y-2)*(finish?.005:.065)
   cols.push(woodTone(bark,light,normal))
  }
  if(last)for(let j=0;j<n;j++){
   const k=(j+1)%n,A=last[j],B=last[k],D=ring[j],E=ring[k]
   const t0=prior[j],t1=cols[j]
   tri(A,B,D,t0,t0,t1);tri(B,E,D,t0,t1,t1)
   if(!birch||guide[i][3]<.018)continue
   const dy=heights[j]-lastHeights[j]
   for(let m=0;m<dy*random(1,6);m++){
    if(random()<.37)continue
    const f=random(.02,.94),s=random(-.6,.65),h=min(.65,w*random(.15,.54)/max(.01,dy))
    const point=(u,v)=>A.clone().lerp(D,v).lerp(B.clone().lerp(E,v),u).sub(p).multiplyScalar(1.05).add(p)
    let c=woodTone(scar,r(.04,1),t0.axis,.14)
    const left=point(max(0,s),f),right=point(min(1,s+random(.28,1.15)),f+h*.35)
    tri(left,right,point(random(.24,.74),min(1,f+h)),c)
    if(random()<.33)tri(left,right,point(.48,f-h*.35),c)
   }
  }
  last=ring;prior=cols;lastHeights=heights
 }
}
// The volume of each tuft is an oriented ellipsoid. Each paint dab has a 3D anchor.
function tuft(center,extent,up,kind,bias=0){
 const [w,h,d]=extent
 const pine=kind===1
 const radial=V(up.x,0,up.z).normalize(),cross=V(-radial.z,0,radial.x)
 const dir=up.clone().normalize(),vert=V().crossVectors(cross,dir).normalize()
 const area=(w*h+h*d+d*w)
 const count=floor(16+area*(pine?78:93))
 const size=min(.238,(pine?.07:.089)+sqrt(area)*.127)
 const lumps=[]
 for(let j=0;j<9;j++)lumps.push(V(r(-1,1),r(-1,1),r(-1,1)).normalize())
 for(let j=0;j<count;j++){
  const a=r(0,TAU),t=r(-1,1),b=sqrt(1-t*t)
  const n=V(cos(a)*b,t,sin(a)*b)
  let f=0
  for(const l of lumps)f+=max(0,1-(1-l.dot(n))*4.7)**2
  const radius=pow(r(),.23)*(.95+.19*f)*r(.88,1.06)
  const point=center.clone().addScaledVector(dir,n.x*w*radius).addScaledVector(vert,n.y*h*radius).addScaledVector(cross,n.z*d*radius)
  const normal=dir.clone().multiplyScalar(n.x).addScaledVector(vert,n.y).addScaledVector(cross,n.z)
  let scale=size*r(.65,1.34)
  marks.push({point,normal,dir,bias:bias+r(-.045,.045),kind,scale})
 }
}
const birchCenter=V(-3.02,.462,-.61),pineCenter=V(2.95,.72,-1.76)
export {birchCenter,pineCenter}
function birch(){
 const local=(x,y,z,w)=>[x+birchCenter.x,y+birchCenter.y,z+birchCenter.z,w]
 const spine=[[0,-.06,0,.164],[.014,.17,-.012,.117],[.036,.49,-.018,.091],[.056,.92,0,.084],[.066,1.36,.015,.079],[.087,1.8,.028,.070],[.156,2.14,.015,.061],[.193,2.47,0,.059],[.145,2.85,-.03,.055],[.068,3.21,.005,.049],[.091,3.69,.04,.043],[.044,4.1,.08,.037],[.12,4.55,.03,.032],[.095,5.15,.02,.021],[.04,5.85,0,.006]].map(p=>local(...p))
 wood(spine,true,13)
 // Asymmetrical forks leave windows through the lower canopy.
 const sprays=[
 [4,-1.24,2.03,.11,.51,.34,.48],[5,1.35,2.05,.08,.48,.34,.48],
 [6,.52,2.77,1.10,.43,.30,.39],[5,-.35,2.53,-1.16,.54,.31,.43],
 [6,-1.12,2.56,-.71,.47,.39,.45],[6,1.09,2.82,-.69,.44,.37,.41],
 [7,-.88,3.18,.8,.63,.51,.52],[7,.94,3.58,.86,.55,.50,.5],
 [8,-1.22,3.85,-.09,.56,.48,.45],[8,1.12,3.76,-.36,.52,.51,.42],
 [8,-.68,3.60,-1.1,.52,.46,.46],[9,.41,3.92,-1.24,.58,.51,.53],
 [9,-.48,4.24,1.09,.61,.52,.53],[9,.57,4.46,.99,.54,.50,.48],
 [9,-1.03,4.51,.26,.55,.43,.46],[9,.96,4.70,-.16,.5,.48,.45],
 [10,-.66,4.91,-.62,.47,.48,.45],[10,.36,5.05,-.62,.54,.5,.51],
 [11,-.28,5.21,.48,.51,.53,.49],[11,.44,5.29,.17,.45,.44,.44],
 [12,.10,5.78,.01,.36,.41,.37]]
 for(const [i,[ix,x,y,z,w,h,d]] of sprays.entries()){
  const start=V(...spine[ix])
  const end=V(...local(x,y,z)),v=end.clone().sub(start)
  const main=v.clone().setY(0).normalize()
  let mid=start.clone().lerp(end,.47).add(V(r(-.06,.06),.095,r(-.09,.09)))
  if(ix>6)mid.y-=.11
  const knee=start.clone().lerp(mid,.56).add(V(.01,.04,-.04))
  const elbow=mid.clone().lerp(end,.58).add(V(.011,-.043,.02))
  const guide=[[...start,spine[ix][3]*.64],[...knee,.027],[...mid,.021],[...elbow,.014],[...end,.005]]
  const width=spine[ix][3]*.61
  const collar=start.clone().lerp(V(...spine[ix+1]),.05+.53*(i*.618034%1))
  const bend=collar.clone().lerp(mid,.56).add(V(.01,.04,-.04))
  const limb=[[...collar,width],[...bend,width*.76],[...mid,width*.55],[...elbow,width*.34],[...end,.004]]
  wood(limb,true,6,.06,null,r,guide)
  const bias=r(-.068,.068)
  tuft(end,[w,h,d],main.clone().setY(.2),0,bias)
  for(let k=0;k<6;k++){
   const angle=k*TAU/6+r(-.4,.4)
   const offset=V(cos(angle)*w,r(-.58,.85)*h,sin(angle)*d).multiplyScalar(r(.74,1.16))
   if(k===0)offset.set(0,h*.92,0)
   const tip=end.clone().add(offset)
   const m=r(.37,.74)
   if(k%2===1){
    const seat=bend.clone().lerp(mid,k/6)
    wood([[...seat,width*.33],[...seat.clone().lerp(tip,.72).add(V(.05,.03,.02)),width*.17],[...tip,.0019]],true,4)
   }
   tuft(tip,[w*m,h*m,d*m],main.clone().setY(.39),0,bias+r(-.055,.08))
  }
 }
}
function pine(){
 const origin=pineCenter,center=y=>V(origin.x+.045*sin(y*1.53),y+origin.y,origin.z+.026*sin(y*2))
 wood([[-.08,.22],[.16,.163],[.42,.136],[.83,.123],[1.35,.119],[2.25,.101],[3.26,.079],[4.41,.062],[5.33,.032],[5.94,.012]].map(([y,w])=>[...center(y),w]),false,11)
 let rotation=.1
 for(const [y,len,count] of [[1.14,1.46,9],[1.64,1.32,8],[2.19,1.26,8],[2.62,1.08,7],[3.16,.94,7],[3.67,.76,6],[4.05,.65,6],[4.46,.48,5],[4.82,.35,5],[5.16,.22,4],[5.44,.11,3]]){
  rotation+=r(1.5,3.4)
  const size=(.4+.62*(1-y/6))*min(1,(6.28-y)*.66)
  for(let j=0;j<count;j++){
   let a=rotation+j*TAU/count+r(-.23,.23)
   const u=V(cos(a),0,sin(a)),v=V(-sin(a),0,cos(a))
   const length=len*r(.73,1.23),rise=r(.115,.36)+.107*y/6
   const root=center(y+r(-.13,.13)),bend=r(-.24,.24)*length
   const pos=t=>root.clone().addScaledVector(u,length*t).addScaledVector(v,bend*t*t).add(V(0,rise*t*t-.08*t,0))
   wood([[...root,.049*size],[...pos(.44),.032*size],[...pos(.84),.016*size],[...pos(1),.005]],false,5)
   const tone=r(-.075,.07)
   for(let k=0;k<4;k++){
    const t=.15+.268*k,m=size*(1.03-.083*k)
    const up=u.clone().multiplyScalar(length).addScaledVector(v,bend*t*2).setY(.13+rise*t*1.19)
    tuft(pos(t),[.59*m,.275*m,.38*m],up,1,tone)
    for(let s of [-1,1]){
     const dir=up.clone().normalize().addScaledVector(v,s*r(.33,1.1)).add(V(0,r(.025,.50),0))
     const bud=pos(t).addScaledVector(dir.clone().normalize(),r(.24,.48)*m)
     tuft(bud,[r(.29,.50)*m,r(.1,.18)*m,.19*m],dir,1,tone+r(-.04,.07))
    }
   }
  }
 }
 tuft(center(5.69),[.44,.16,.21],V(.06,1,.03),1,.09)
}
// Single-tree studies use the same brush volumes and bark as the camp
// pair. Branches originate at actual trunk rings, including the low whorls.
function flaredStem(center,rings,silver){
 const spine=rings.map(([y,x,z,w])=>[center.x+x,center.y+y,center.z+z,w])
 wood(spine,silver,12)
 const radius=rings[1][3]
 for(let i=0;i<4;i++){
  const a=TAU*i/4+r(-.23,.23),u=V(cos(a),0,sin(a))
  const edge=t=>center.clone().addScaledVector(u,radius*t)
  wood([[...spine[1].slice(0,3),radius*.58],
   [...edge(1.04).setY(center.y+.036),radius*.42],
   [...edge(r(1.7,2.7)).setY(center.y-.03),.009]],silver,5)
 }
 return spine
}
// An open-grown silver birch carries a wide upper crown. The primary
// branches rise first, while the outer sprays trail down in loose groups.
function openBirch(){
 const axis=flaredStem(birchCenter,[
  [-.06,0,0,.181],[.13,.004,0,.121],[.58,.019,.013,.091],
  [1.46,.061,.024,.079],[1.76,.08,.032,.074],[2.17,.099,.034,.068],
  [2.52,.118,.025,.062],[2.91,.128,.019,.055],[3.35,.123,.007,.048],
  [3.86,.108,-.018,.039],[4.42,.104,-.036,.028],[5.13,.13,-.034,.019],
  [5.83,.17,-.013,.006]
 ],true)
 // Ring, azimuth, reach, rise, foliage scale. The low pair frame the
 // clear stem. Higher branches stagger in depth and join across the leader.
 for(const [index,a,length,rise,size] of [
  [3,3.08,1.56,1.08,.78],[4,.22,1.48,.98,.74],
  [5,-1.42,1.53,1.05,.89],[5,1.93,1.37,1.33,.8],
  [6,3.78,1.56,1.15,.97],[6,.94,1.63,1.26,.93],
  [7,-.36,1.59,1.12,1],[7,2.64,1.37,1.24,1.07],
  [8,-2.08,1.17,1.29,.96],[8,1.49,1.08,1.15,1],
  [9,-.7,1.05,1.27,.87],[9,2.87,.87,1.22,.97],
  [10,.78,.63,.87,.84],[10,-2.18,.48,1.14,.81]
 ]){
  const ring=axis[index],base=V(...ring),w=ring[3]*.52
  const u=V(cos(a),0,sin(a)),side=V(-u.z,0,u.x),bend=r(-.19,.19)
  const pos=(t,h)=>base.clone().addScaledVector(u,length*t).addScaledVector(side,bend*t*t).setY(base.y+h*rise)
  const shoulder=pos(.68,.94),end=pos(1,1)
  wood([[...base,w],[...pos(.24,.46),w*.78],[...shoulder,w*.51],[...end,.006]],true,6)
  const tone=r(-.06,.06)
  tuft(shoulder,[.61*size,.5*size,.58*size],u.clone().setY(.45),0,tone)
  tuft(end,[.53*size,.38*size,.51*size],u,0,tone)
  for(const s of [-1,0,1]){
   const dir=u.clone().addScaledVector(side,s*.68).setY(-1.46)
   const tip=end.clone().addScaledVector(u,r(.09,.32)*size).addScaledVector(side,s*.39*size)
   tip.y-=r(.23,.52)*size
   tuft(tip,[.5*size,.26*size,.29*size],dir,0,tone-.022)
  }
 }
 tuft(V(...axis.at(-1)),[.53,.42,.44],V(.21,1,.09),0,.07)
}
// A young, single-leader pine. Long lower whorls spread sideways,
// then the shorter shoots near the leader turn increasingly upright.
function youngPine(){
 const axis=flaredStem(pineCenter,[
  [-.07,0,0,.235],[.14,0,0,.165],[.46,.005,0,.129],
  [.95,.009,-.007,.116],[1.54,.012,-.012,.105],[2.17,.019,-.015,.092],
  [2.93,.02,-.025,.074],[3.58,.018,-.028,.06],[4.14,.02,-.03,.049],
  [4.68,.023,-.023,.039],[5.17,.028,-.016,.027],[5.58,.026,-.013,.016],
  [6,.024,-.006,.006]
 ],false)
 let phase=r(0,TAU)
 for(const [i,reach] of [1.23,1.31,1.14,1,.83,.66,.49,.33,.18].entries()){
  const base=V(...axis[3+i]),f=i/9,count=i<5?6:5
  phase+=r(1.77,3.1)
  for(let j=0;j<count;j++){
   const a=phase+TAU*j/count+r(-.19,.19),u=V(cos(a),0,sin(a)),side=V(-u.z,0,u.x)
   const len=reach*r(.78,1.1),bend=r(-.17,.17)*len,rise=r(-.095,.22)+.26*f
   const lift=sin(phase+1.8*j)*.105
   const pos=t=>base.clone().addScaledVector(u,t*len).addScaledVector(side,bend*t*t)
    .setY(base.y+rise*t*t+lift*t-.11*len*t*(1-t))
   const w=.04*(1-f*.76)
   wood([[...base,w],[...pos(.43),w*.68],[...pos(.81),w*.39],[...pos(1),.004]],false,5)
   const size=1-.67*f,tone=r(-.057,.057)
   for(const t of [.19,.56,.94]){
    const up=u.clone().addScaledVector(side,bend*t).setY(.08+rise*t+.27*f)
    const at=pos(t),m=size*(1.07-.22*t)
    tuft(at,[.55*m,(.415-.14*t)*m,.415*m],up,1,tone)
    for(const s of [-1,1]){
     const dir=up.clone().addScaledVector(side,s*.86).setY(.25+.54*f+.16*t)
     const bud=at.clone().addScaledVector(dir.clone().normalize(),m*r(.28,.42))
     tuft(bud,[.34*m,.17*m,.185*m],dir,1,tone+.034)
    }
   }
  }
 }
 // A few shorter shoots close the spaces around the leader, leaving
 // windows between whorls mostly at the perimeter.
 for(let i=4;i<11;i++){
  const u=V(cos(2.4*i),0,sin(2.4*i)),w=.73-.038*i
  const at=V(...axis[i]).lerp(V(...axis[i+1]),.48).addScaledVector(u,w*.36)
  tuft(at,[w,.78*w,.81*w],u.setY(1.24),1,-.04)
 }
 tuft(V(...axis[11]),[.35,.27,.23],V(.08,1,.04),1,.04)
 tuft(V(...axis[12]),[.28,.11,.125],V(.04,1,.016),1,.095)
}
export function trees(pair=false,part=null,seed=369621,foliage){
 resetSeed(seed)
 if(foliage){
  if(part===0)openBirch()
  else youngPine()
  solids(true).position.copy(part===0?birchCenter:pineCenter).negate()
 }else{
  birch()
  if(pair){solids(true);scene.children.at(-1).position.copy(birchCenter).negate().x-=2.28}
  pine()
  if(pair){solids(true);scene.children.at(-1).position.copy(pineCenter).negate().x+=2.28}
 }
 // Preserve the original random sequence for brush shapes and positions.
 for(const mark of marks)mark.jitter=r(-.018,.018)
 const offsets=[],ink=[],directions=[],shape=[],normals=[],radials=[]
 for(const {point,normal,dir,kind,scale,bias,jitter} of marks){
  if(part!==null&&Number(kind)!==part){r();r();r();continue}
  const center=kind?pineCenter:birchCenter
  offsets.push(...point)
  ink.push(paletteRow(kind?fir:autumn),.155+.073*(point.y/6)+bias*.79,jitter)
  normals.push(...normal,0)
  radials.push(point.x-center.x,point.z-center.z)
  directions.push(...dir,kind)
  shape.push(scale*(kind?1.42:1.15),scale*r(.62,.94),r(-.5,.5),floor(r(0,16)))
 }
 // Smaller firs reuse a subset of the primary canopy, with independent yaw and scale.
 const total=offsets.length/3
 for(const [x,y,z,k,a] of pair?[]:[[1.48,.92,-2.54,.565,-.35],[4.58,.45,-.84,.419,.58]]){
  const axis=V(0,1,0),base=V(x,y,z)
  wood([[x,y-.08,z,.18*k],[x,y+1.5*k,z,.109*k],[x,y+4*k,z,.023]],false,7)
  for(let i=0;i<total;i+=4){
   if(!directions[i*4+3])continue
   const p=V().fromArray(offsets,i*3).sub(pineCenter).applyAxisAngle(axis,a).multiplyScalar(k).add(base)
   const d=V().fromArray(directions,i*4).applyAxisAngle(axis,a)
   offsets.push(...p);directions.push(...d,1)
   ink.push(ink[i*3],ink[i*3+1]-.091,ink[i*3+2])
   const n=V().fromArray(normals,i*4).applyAxisAngle(axis,a)
   normals.push(...n,0)
   radials.push((p.x-x)/k,(p.z-z)/k)
   shape.push(shape[i*4]*k*1.48,shape[i*4+1]*k*1.42,shape[i*4+2],shape[i*4+3])
  }
 }
 if(!pair)solids(true)
 const mesh=renderMarks(offsets,ink,directions,shape,paint(),true,false,normals,radials)
 const g=mesh.geometry
 marks.length=0
 if(pair){
  if(part!==null&&!foliage){
   const omitted=scene.children[1-part]
   scene.remove(omitted);omitted.material.dispose();omitted.geometry.dispose();omitted.userData.draft.dispose()
   scene.children[0].position.x+=part?-2.28:2.28
  }
  // Reposition the two finished specimens before collecting their world-space shadow casters.
  const p=g.attributes.anchor
  for(let i=0;i<p.count;i++){
   const pine=g.attributes.direction.getW(i)>0
   const v=pine?pineCenter:birchCenter
   p.setXYZ(i,p.getX(i)-v.x+(part!==null?0:pine?2.28:-2.28),p.getY(i)-v.y,p.getZ(i)-v.z)
  }
 }
 return mesh.material.uniforms.brush.value
}
