import * as T from 'three'
import {branchOwner,V,r,solids,palette,scene} from '../../src/materials/batches.js'
import {renderMarks,fir} from '../../src/materials/brush.js'
import {paletteRow} from '../../src/lighting/light.js'
import {leafBrush,finishLeaves} from '../../library/models/leaf-brushes.js'
import {pineBark} from '../../library/models/pine-bark.js'

const {cos,sin,sqrt,abs,floor}=Math
const bark=palette('141c22 1f262d 2a3035 383939 48443b 6c604c 988764')
const blue=palette('0f1c24 162427 203127 33422d 58602f 8d893e b7a953 decd7a')
const leaf=t=>fir(t).lerp(blue(t),.79)
const axis=a=>V(cos(a),0,sin(a))

// A pine trained by a prevailing crosswind. Units in the scaffold are metres
// at the default size. Positive X is the long, leeward side. No view vector
// or lighting direction participates in either the scaffold or its colours.
export function windswept(asset,{stature,spread,girth,density}){
 const h=stature/12.4,w=spread/4.6,k=girth/.85
 const strokes=pineBark(bark)
 const pads=[],forks=[]
 const point=([x,y,z])=>V(x*w,y*h,z*w)
 const limb=(nodes,facets=6)=>{
  for(let i=1;i<nodes.length;i++)forks.push(new T.Line3(point(nodes[i-1]),point(nodes[i])))
  strokes.limb(nodes.map(p=>[...point(p),p[3]*k]),facets,.092)
 }
 branchOwner(0)
 // Two leaders separate low down. Interrupt the taper with elbows and
 // short shoulders at the forks. The tips belong to a few unequal tiers.
 limb([[0,0,0,1.19],[0,.45,0,1.03],[.31,.94,.06,.88],[.22,1.76,.16,.73],[.03,2.65,.05,.81],
  [.43,3.92,.18,.61],[.8,4.48,.31,.52],[.76,5.41,.35,.54],[1.29,6.43,.22,.43],
  [1.87,6.92,-.12,.37],[1.97,7.62,-.32,.344],[1.79,8.27,-.37,.31],
  [2.06,9.18,-.29,.238],[2.81,9.92,-.37,.202],[3.07,10.49,-.42,.153],
  [3.96,11.28,-.64,.103],[4.62,11.46,-.51,.071],[5.58,11.87,-.27,.015]],12)
 limb([[.06,2.45,0,.55],[.93,2.96,-.21,.43],[1.41,3.26,-.26,.378],
  [1.89,3.57,-.12,.328],[2.19,3.87,-.08,.288],[2.4,4.39,-.09,.261],
  [2.6,4.84,-.16,.199],[2.82,5.18,-.12,.179],[3.1,5.49,-.15,.167],
  [3.55,5.86,-.35,.146],[4.3,6.29,-.59,.113],[5.36,6.7,-.58,.078],
  [6.56,6.93,-.46,.014]],10)
 // The old side bough loses height in two steps. The upper fork
 // carries the live leader, the lower one has shed its needles.
 limb([[2.4,4.39,-.09,.151],[2.69,4.52,-.11,.119],[3.1,4.44,-.13,.104],
  [3.53,4.24,-.12,.091],[3.87,4.25,-.14,.087],[4.41,4.03,-.12,.07],
  [4.86,4.11,-.09,.052],[5.31,4.06,.02,.038],[5.94,4.27,.03,.027],[6.67,4.35,.02,.007]],7)
 limb([[3.53,4.24,-.12,.065],[3.65,4.11,-.14,.047],[3.78,4.04,-.18,.039],[3.99,4.01,-.19,.036],
  [4.04,3.83,-.21,.032],[4.12,3.63,-.18,.031],[4.31,3.54,-.13,.019],[4.53,3.52,-.1,.017],[4.69,3.43,-.1,.01],[4.89,3.44,-.06,.003]],5)
 limb([[4.12,3.63,-.18,.026],[4.13,3.54,-.15,.019],[4.06,3.47,-.14,.016],[4.18,3.32,-.16,.01],[4.22,3.18,-.1,.003]],5)
 limb([[4.53,3.52,-.1,.018],[4.64,3.57,-.08,.012],[4.7,3.66,-.07,.004]],4)
 limb([[3.1,4.44,-.13,.04],[3.2,4.59,-.21,.026],[3.37,4.61,-.25,.018],[3.48,4.7,-.25,.008],[3.57,4.7,-.25,.003]],5)
 limb([[1.94,7.47,-.22,.248],[3.12,7.03,.34,.205],[3.97,6.98,.85,.16],
  [4.82,6.58,.94,.139],[5.81,6.27,.79,.101],[6.69,6.34,.71,.073],
  [7.53,6.24,.45,.041],[8.82,6.39,.67,.007]],8)
 limb([[1.77,3.51,-.21,.102],[2.12,3.43,-.24,.074],[2.39,3.17,-.31,.06],
  [2.66,3.1,-.27,.043],[3.01,2.79,-.19,.034],[3.44,2.78,-.18,.024],[3.81,2.89,-.15,.005]],6)
 limb([[2.39,3.17,-.31,.041],[2.37,2.96,-.24,.023],[2.56,2.78,-.17,.014],[2.79,2.73,-.13,.004]],5)
 limb([[3.01,2.79,-.19,.021],[3.16,2.65,-.12,.014],[3.34,2.63,-.09,.005]],4)
 limb([[2.82,5.18,-.12,.078],[3.19,5.22,-.03,.051],[3.53,5.03,-.11,.034],
  [3.87,5.07,-.16,.023],[4.18,4.93,-.09,.006]],5)
 limb([[3.53,5.03,-.11,.021],[3.61,4.9,-.14,.013],[3.81,4.84,-.2,.004]],4)
 limb([[4.41,4.03,-.12,.042],[4.88,4.31,-.17,.035],[5.12,4.31,-.16,.023],
  [5.39,4.54,-.18,.02],[5.85,4.6,-.16,.005]],5)
 // Buttresses begin inside the lower bole. Follow a different seam on
 // each side, flattening the run as the shoulder reaches the ground.
 const roots=[
  [[.23,1.73,.09,.48],[.78,1.02,.22,.407],[1.25,.56,.45,.298],[1.72,.31,.52,.227],[2.07,.15,.82,.146],[2.52,-.074,.86,.043]],
  [[.24,1.32,.14,.41],[.59,.83,.72,.352],[.94,.47,1.19,.266],[1.45,.27,1.42,.194],[1.79,.074,1.84,.117],[1.83,-.074,2.24,.035]],
  [[.27,1.5,.03,.34],[.81,.86,-.41,.293],[1.15,.46,-.81,.204],[1.53,.22,-.89,.154],[1.89,.093,-1.16,.103],[2.27,-.074,-1.27,.032]],
  [[.13,1.24,-.13,.33],[.02,.71,-.74,.28],[-.27,.34,-1.21,.195],[-.24,.12,-1.73,.115],[.08,-.074,-2.29,.042]],
  [[.12,1.01,.08,.36],[-.55,.67,-.17,.29],[-.95,.36,-.12,.19],[-1.24,.12,-.38,.112],[-1.72,-.074,-.43,.041]],
  [[.22,1.18,.16,.28],[-.18,.78,.59,.237],[-.54,.39,.92,.179],[-.51,.14,1.41,.095],[-.78,-.074,1.79,.033]]
 ]
 for(const path of roots)limb(path,8)
 // Fork at a real parent ring. Share the knot across all three levels.
 for(const [i,j,run] of [
  [0,3,[[1.96,.22,.18,.087],[2.28,.116,.06,.057],[2.47,-.058,-.21,.021]]],
  [1,2,[[.91,.32,1.55,.124],[.59,.17,1.88,.079],[.64,-.07,2.3,.026]]],
  [2,2,[[1.14,.25,-1.16,.088],[1.27,.11,-1.51,.067],[1.18,-.067,-1.83,.019]]]
 ]){
  const [x,y,z,b]=roots[i][j]
  limb([[x,y,z,b*.56],...run],6)
 }
 const silhouetteSegments=forks.length
 function shelf(center,angle,span,thickness,tone=0,join=false){
  const p=point(center)
  // Connect the centre of each fan to the closest elbow in the scaffold.
  if(join){
   let parent,t,dist=Infinity
   for(const limb of forks){
    const u=limb.closestPointToPointParameter(p,true)
    const d=limb.at(u,V()).distanceToSquared(p)
    if(d<dist){parent=limb;t=u;dist=d}
   }
   if(dist>.0001){
    // The shoot departs upstream of its pad, turns at a knuckle and
    // flattens into the needles. Avoid a row of straight hanging rods.
    const span=sqrt(dist)
    const u=Math.max(.02,t-.69*span/parent.distance())
    const root=parent.at(u,V())
    const bend=root.clone().lerp(p,.52)
    bend.y-=Math.min(.19*h,.36*span)
    bend.z+=.12*span*sin(7*p.x)
    const end=bend.clone().lerp(p,.45)
    end.x+=.12*span;end.y-=.086*span
    strokes.limb([[...root,k*.049],[...bend,k*.033],[...end,k*.024],[...p,k*.008]],5,.057)
   }
  }
  pads.push({p,a:angle,radius:span*w,depth:thickness*h,tone})
 }
 // The long arm has an open fork under the top tier. Leave the spaces
 // below it for light and the distant ridge.
 for(const [p,a,s,d,t] of [
  [[2.69,3.14,-.26],-.21,.23,.17],[[3.43,2.79,-.18],.18,.49,.19],
  [[3.83,2.89,-.17],-.22,.38,.19],[[3.85,5.11,-.16],.27,.19,.14],
  [[4.34,4.09,-.13],-.31,.36,.24],[[4.76,4.09,-.09],.21,.42,.24],
  [[5.41,4.49,-.18],-.14,.47,.33],[[5.92,4.58,-.13],.2,.63,.31],
  [[5.56,4.1,.02],-.26,.63,.28],[[6.44,4.27,.03],.18,.47,.23],
  [[3.57,5.84,-.36],-.4,.78,.36],[[4.76,6.03,-.75],.13,1.19,.48],
  [[5.22,5.8,.07],-.16,.77,.42],[[6.18,6.1,.4],-.13,.86,.41],
  [[6.94,5.9,.41],.04,.52,.31],[[8.32,6.48,.39],-.22,1.22,.34],
  [[9.07,6.55,.58],.07,.65,.21],[[6.39,7,-.41],-.07,1.17,.38],
  [[5.41,11.86,-.17],-.21,1.83,.58]
 ])shelf(p,a,s,d,t,true)
 // Grow into all four quadrants, with one broad awning to the lee.
 // A side or overhead camera sees separate, staggered sprays and real forks.
 for(const [base,tip,size,thick] of [
  [[.38,3.86,.15],[-1.75,3.61,-1.69],1.32,.105],
  [[.59,4.48,.28],[-1.45,4.21,1.77],1.27,.119],
  [[.79,5.44,.31],[1.55,5.94,-2.19],1.24,.144],
  [[1.26,6.39,.25],[-.8,6.12,2.53],1.68,.161],
  [[1.84,6.91,-.12],[.47,6.31,-2.44],1.85,.173],
  [[3.8,6.01,-.44],[4.3,6.19,-2.11],1.34,.104],
  [[1.96,7.57,-.32],[4.23,7.62,2.78],1.47,.193],
  [[1.8,8.29,-.37],[-.05,8.47,-2.11],1.55,.153],
  [[2,9.13,-.32],[4.27,8.57,-3.22],1.62,.152],
  [[2.26,9.49,-.32],[6.85,9.12,.29],1.75,.153],
  [[2.82,9.93,-.37],[1.27,9.81,1.57],1.23,.13],
  [[3.07,10.49,-.42],[5.42,10.28,1.94],1.63,.134],
  [[3.47,10.88,-.55],[3.97,11.01,-2.26],1.59,.112],
  [[4.39,11.39,-.53],[6.42,11.5,-.7],1.31,.075]
 ]){
  const p=V(...base),q=V(...tip),u=Math.atan2(q.z-p.z,q.x-p.x),side=axis(u+1.57)
  q.addScaledVector(side,r(-.33,.29))
  const elbow=p.clone().lerp(q,.43).addScaledVector(side,r(-.43,.44))
  elbow.y-=r(.06,.46)
  const joint=elbow.clone().lerp(q,.59).addScaledVector(side,r(-.31,.31))
  joint.y-=r(.07,.31)
  const off=joint.clone().addScaledVector(side,r(.67,1.09)*size)
  off.y+=r(-.31,.44)
  limb([[...p,thick],[...elbow,thick*.72],[...joint,thick*.39],[...q,.008]],7)
  limb([[...elbow,thick*.46],[...joint.clone().lerp(off,.57),thick*.27],[...off,.008]],5)
  shelf(q.toArray(),u,size,.35*size,r(-.04,.041))
  shelf(off.toArray(),u+.87,size*.68,.22*size,r(-.064,.022))
 }
 // Paint the foliage as fans of overlapping, broken horizontal strokes.
 // Adjacent marks share a shoot normal. Only a few narrow touches project
 // beyond the upper edge. Never place stamps on a spherical shell.
 const offsets=[],ink=[],dirs=[],shape=[],normals=[],radial=[]
 const row=paletteRow(leaf),shoots=[]
 for(const {p,a,radius,depth,tone} of pads){
  const along=axis(a),across=axis(a+1.57)
  const count=radius/w>1.1?6:radius/w<.35?3:4
  for(let i=0;i<count;i++){
   const u=i?cos(2.4*i)*sqrt(i/count):0,v=i?sin(2.4*i)*sqrt(i/count):0
   const tip=p.clone().addScaledVector(along,radius*u*.83).addScaledVector(across,radius*v*.64)
   tip.y+=depth*(.16-.61*abs(u)+r(-.39,.44))
   const knee=p.clone().lerp(tip,.58).addScaledVector(along,r(-.14,.13)*radius)
   knee.y-=depth*.38
   if(i)strokes.limb([[...p,k*.021],[...knee,k*.013],[...tip,k*.003]],4,.055)
   shoots.push({tip,angle:a+r(-.48,.48),span:radius*r(.394,.58),
    depth:depth*r(.52,.87),tone:tone+r(-.028,.025)})
  }
 }
 for(const {tip,angle,span,depth,tone} of shoots){
  const along=axis(angle),across=axis(angle+Math.PI*.5)
  const size=span/sqrt(density)
  const slope=r(-.23,.24)
  const count=Math.ceil(density*(5+2.45*span/w))
  const base=along.clone().multiplyScalar(r(-.42,.34)).addScaledVector(across,r(-.47,.52))
  for(let i=0;i<count;i++){
   const a=i*2.4,d=sqrt(i/count),u=d*cos(a),v=d*sin(a)
   const top=i?r(-.57,.67)*(1-.27*d):.08
   const q=tip.clone().addScaledVector(along,span*u*.81).addScaledVector(across,.59*span*v)
   q.y+=depth*(top-.24*d*d+slope*u)
   // The body is a single wash. Small touches along its rim catch the
   // current light, using the fan's tilt and the normal of the broken edge.
   const n=base.clone().addScaledVector(along,.36*u).addScaledVector(across,.32*v)
   n.y=.4+.86*top-.19*d
   n.normalize()
   // Gather the spray into one connected wash. The last two
   // marks break only the rim, like a loaded flat brush lifted away.
   const rim=i>0&&i>=count-2
   const scale=i?size*r(1.09,1.48)*(1-.39*d*d):span*2.21
   const tile=rim?floor(r(11,16)):floor(r(0,11))
   offsets.push(...q)
   ink.push(row,.14+tone,r(-.023,.024))
   dirs.push(along.x,r(-.058,.088),along.z,1)
   shape.push(scale,scale*(rim?r(.55,.78):r(.68,.95)),slope+r(-.13,.14),tile)
   normals.push(...n,0)
   radial.push(.38*u+.11*along.x,.38*v+.11*along.z)
  }
 }
 solids(true)
 const trunk=scene.children.at(-1)
 // The first cross section sits level even under a leaning bole.
 // Sink the tapered undersides into the common substrate and blend
 // the radial normals into the shoulder before the root turns out.
 const {position,normal,color}=trunk.geometry.attributes
 const n=V(),out=V(),{smoothstep:s}=T.MathUtils
 for(let i=0;i<position.count;i++){
  const y=position.getY(i)/h
  if(y>1.93)continue
  const x=position.getX(i),z=position.getZ(i),d=Math.hypot(x,z)
  const flare=s(d,.44*k,1.16*k)*(1-s(y,1.21,1.93))
  position.setY(i,h*Math.max(0,y-.154*(1-s(y,.02,.75))*flare))
  const shoulder=flare*(1-s(d,1.05*k,1.81*k))
  n.fromBufferAttribute(normal,i).lerp(out.set(x,.18*d,z).normalize(),.7*shoulder).normalize()
  normal.setXYZ(i,n.x,n.y,n.z)
  color.setZ(i,color.getZ(i)*(1-.34*flare))
 }
 trunk.userData.silhouetteSegments=silhouetteSegments
 scene.userData.openCrown=true
 strokes.apply(trunk)
 branchOwner(null)
 finishLeaves(renderMarks(offsets,ink,dirs,shape,leafBrush(asset.foliage),true,true,normals,radial))
}
