import {MathUtils} from 'three'
import {bankAt} from './course.js'

const {smoothstep:s,lerp,clamp}=MathUtils
const {abs,sin,cos,hypot,max,min,floor}=Math
export const extent=[-96,-164,96,48]
export const platform=[-5.93,2.55,-27.32]
export const bole=[18.90,2.21,-82]
export const streamReach=z=>1-s(z,26,32)

// A broken edge rather than a periodic ripple. Never use the noise alone
// for relief. The position, length and section of each shelf are drawn below.
function stone(i,j){
 let n=Math.imul(i,1524143)^Math.imul(j,781711)
 n=Math.imul(n^(n>>>16),1597334677)
 return (n^(n>>>15))/2147483648
}
function tooth(x,z){
 const i=floor(x),j=floor(z),u=x-i,v=z-j
 const a=stone(i,j+1),b=stone(i+1,j)
 return u+v<1?stone(i,j)*(1-u-v)+u*b+v*a:stone(i+1,j+1)*(u+v-1)+(1-v)*b+(1-u)*a
}
const ramp=(t,a,b)=>clamp((t-a)/(b-a),0,1)
const stroke=(x,a,b,c,d)=>ramp(x,a,b)*(1-ramp(x,c,d))

// Survey lines, left to right. Each station specifies x, the z of the
// crest, rise, distance to the toe, and run of the backslope. The short
// face may break into two exposed ledges or taper out completely.
function spur(x,z,stations){
 if(x<=stations[0][0]||x>=stations.at(-1)[0])return 0
 let k=1
 while(x>stations[k][0])k++
 const a=stations[k-1],b=stations[k],t=(x-a[0])/(b[0]-a[0])
 const d=z-lerp(a[1],b[1],t)
 const back=lerp(a[4],b[4],t),face=lerp(a[3],b[3],t)
 if(d< -back||d>face)return 0
 const h=lerp(a[2],b[2],t)
 if(d<0)return h*(1+d/back)*(.93+.07*s(d,-back,0))
 const u=d/face
 const step=1-.13*ramp(u,0,.28)-.49*ramp(u,.24,.46)-.13*ramp(u,.39,1)-.25*ramp(u,.64,.84)
 // Spurs turn into long runs of scree in patches. Interrupting the face
 // changes the silhouette as well as the material at each outcrop.
 const scree=s(-z,40,92)*s(tooth(.056*x,.071*z)+.41*tooth(.14*x,.086*z),-.44,.53)
 return h*lerp(step,(1-u)*(1-.19*u),.97*scree)
}
// Survey the exposed edges separately from the long backslope.
// Keep the broken scarp narrow, without a matching second step or
// a rounded toe around the entire landform.
function brink(x,z,line){
 if(x<=line[0][0]||x>=line.at(-1)[0])return 0
 let i=1
 while(x>line[i][0])i++
 const a=line[i-1],b=line[i],t=(x-a[0])/(b[0]-a[0])
 const d=z-lerp(a[1],b[1],t),run=lerp(a[3],b[3],t)
 const length=lerp(a[4],b[4],t),rise=lerp(a[2],b[2],t)
 return rise*(ramp(d,-length,-1)*.86+.14*ramp(d,-1,0)-
  .77*ramp(d,0,run)-.23*ramp(d,run,run+2.7))
}
const edges=[
 [[-32,-73,0,2,10],[-23,-71,.63,1.5,13],[-14,-69,1.31,.86,16],[-10,-69,1.41,.72,15],[-7,-67,.64,2.8,12],[2,-63,0,3,13]],
 [[-9,-61,0,1,11],[-4,-63,.32,1.7,13],[1,-62,.88,.76,16],[7,-64,1.16,.79,11],[10,-64,.71,1.5,14],[16,-66,0,2,11]],
 [[9,-58,0,2,9],[17,-60,.47,1.4,15],[26,-63,1.22,.84,13],[31,-61,1.46,1.18,17],[41,-55,.89,2,17],[49,-51,0,1.9,12]],
 [[-26,-49,0,2,10],[-17,-47,.7,.89,14],[-11,-46,.77,.43,7],[-7,-47,.44,.52,6],[-4,-48,0,2,8]],
 [[6,-39,0,1,4],[11,-38,.46,.55,9],[15,-39,.61,.42,9],[19,-41,.36,1.5,12],[27,-42,0,3,8]],
 [[5,-33,0,1.3,5],[10,-31,.34,.91,7],[15,-29,.87,.58,10],[18,-29,.64,.5,8],[24,-26,1.19,2,7],[32,-23,0,3,8]]
]
const shelves=[
 // The high pass is split into receding, offset shoulders. Leave a
 // depression for the foot of the solitary snag on the left.
 [[-80,-116,0,9,24],[-60,-122,1.31,8,20],[-46,-124,2.37,9,19],[-39,-117,1.27,6,11],[-23,-106,0,9,19]],
 [[-61,-91,0,9,13],[-46,-96,.74,9,13],[-39,-97,1.28,4,15],[-27,-101,.48,6,16],[-21,-98,0,12,14]],
 [[-53,-85,0,15,34],[-42,-86,-.59,16,31],[-33,-87,-1.48,14,25],[-28,-89,-1.24,11,27],[-23,-93,-.7,13,26],[-14,-95,0,8,22]],
 [[-52,-78,0,10,24],[-41,-78,1.33,3,19],[-37,-74,1.08,4,16],[-30,-71,.34,6,21],[-24,-74,0,6,23]],
 [[-30,-82,0,6,17],[-23,-86,.67,4,11],[-14,-81,1.43,4,16],[-7,-86,1.27,9,8],[6,-90,0,7,11]],
 [[18,-120,0,9,18],[34,-112,.81,3,15],[49,-113,1.97,8,21],[57,-118,1.18,5,16],[72,-114,.43,5,13],[91,-117,0,9,15]],
 [[25,-95,0,6,12],[36,-94,.86,5,11],[46,-90,1.19,4,12],[52,-90,.28,3,9],[61,-92,1.45,6,19],[79,-98,.58,8,17],[92,-92,0,10,21]],
 [[35,-83,0,9,31],[43,-80,.78,5,14],[51,-77,1.04,4,22],[60,-77,.83,8,16],[71,-76,1.35,5,18],[88,-68,0,5,18]],
 [[-1,-55,0,6,7],[2,-54,.36,4,10],[7,-53,.28,3,8],[16,-49,-.43,6,8],[24,-52,-.66,6,11],[32,-57,0,7,8]],

 // One long sunlit shoulder, broken by an angled ravine. The back
 // apron continues into the mountain pass. Avoid parallel cliff bands.
 [[-115,-74,0,13,24],[-84,-89,3.8,14,24],[-74,-95,3.1,21,27],[-61,-103,.9,19,23],[-37,-122,0,20,19]],
 [[-76,-114,0,21,22],[-52,-120,.8,11,21],[-41,-123,.28,17,18],[-32,-112,.74,17,29],[-25,-108,2.29,22,26],[-16,-115,3.52,18,31],[-9,-116,4.29,10,26],[-1,-120,4.68,13,32],[6,-113,3.48,19,20],[20,-105,.91,9,27],[37,-93,0,20,26]],
 [[-63,-65,0,12,35],[-47,-70,1.22,8,24],[-36,-77,.43,16,17],[-26,-88,.37,17,14],[-16,-97,1.08,10,21],[-4,-99,1.16,13,20],[11,-95,0,6,17]],
 [[-11,-141,0,6,27],[13,-127,2.42,11,18],[28,-133,1.68,17,18],[42,-128,1.26,19,17],[63,-131,2.03,24,18],[94,-121,1.31,26,28],[117,-121,0,25,24]],
 [[24,-99,0,17,27],[47,-105,1.25,19,28],[57,-102,1.81,12,22],[71,-89,2.35,23,30],[91,-75,3.42,11,28],[111,-71,0,16,21]],
 // At the outer edge of the lower meadow the steps are lower and
 // eventually disappear behind the fallen trunk.
 [[-87,-41,0,8,36],[-62,-52,3.5,9,31],[-52,-56,3.47,9,25],[-41,-53,1.9,14,18],[-31,-61,.43,11,16],[-15,-65,0,6,17]],
 [[-53,-32,0,7,14],[-36,-34,2.1,5,21],[-27,-35,1.32,8,11],[-20,-38,.66,9.8,12],[-15,-43,.53,11,8],[-5,-52,0,13,7]],
 [[-32,-74,0,5,12],[-20,-76,.62,2,8],[-5,-72,.44,2.6,8],[5,-70,0,6,10]],
 [[11,-43,0,4,10],[16,-45,.63,3.2,10],[22,-46,.89,5,11],[27,-48,.84,4,9],[36,-44,1.88,6,13],[48,-46,2.6,3,26],[59,-40,3.1,4,14],[72,-39,0,8,17]],
 [[-4,-30,0,5,7],[.7,-31,.23,3.6,9],[4,-32,.39,3.4,5],[6,-30,.23,4,12],[9,-31,.09,4.5,6],[14,-34,0,9,7]],
 [[5,-27,0,1,3.2],[7.5,-26,.18,1.68,4],[9,-25,.29,1.5,3.4],[14,-25,0,1,5]],
 [[-57,8,0,9,32],[-31,-7,4.9,5,27],[-18,-13,4.7,3,16],[-13,-16,3.8,4,9],[-9,-19,1.77,2.9,5],[-6,-21,0,2,5]],
 [[-18,-24,0,4,10],[-12,-23,1.43,2,9],[-9.61,-23,2.9,3.2,6],[-8.33,-22,1.86,3,6],[-7.13,-21,.66,2.73,6],[-6.22,-18,0,1,3]],
 [[-4,-17,0,4,6],[-1,-16,.21,3.7,6],[2,-14,.48,3.6,6],[4,-13,.87,4,8],[6,-13,.34,4.2,6],[8,-14,0,3,7]],
 [[-31,26,0,6,18],[-15,17,3.1,6,17],[2,12,1,4,11],[14,11,0,6,12]],
 [[30,5,0,7,26],[46,1,3.14,6,21],[61,4,4.8,4,18],[81,9,2.92,7,33],[112,6,0,7,17]]
]
const approach=[[-25,0],[-21,.12],[-18,.51],[-14,1.27],[-12.4,1.93],[-9,2.58],[-6,4.14],[-3.2,4.81],[-.7,6.09],[.6,6.18],[6,5.88],[12,6.77],[54,7.9]]
function cut(t,points){
 if(t<=points[0][0])return points[0][1]
 for(let i=1;i<points.length;i++){
  const [a,u]=points[i-1],[b,v]=points[i]
  if(t<=b)return lerp(u,v,(t-a)/(b-a))
 }
 return points.at(-1)[1]
}
function grassY(x,z){
 const j=tooth(x*.17-.086*z,z*.37+.09*x)
 const k=tooth(.47*x+.21*z,.65*z)
 const u=x+1.47*tooth(.066*x,.092*z)+.31*j
 const v=z+1.25*tooth(.086*x+.036*z,.083*z)+.52*j+.18*k
 const foot=ramp(abs(u-2+.21*v),38,98)*(7.1+1.25*tooth(.061*u,.041*v))*(1-.61*s(-v,52,102))
 const pass=stroke(u,-94,-61,-34,-6)+.47*stroke(u,32,62,82,103)
 const back=1.72*ramp(-v,116,180)+5.6*ramp(v,17,64)-3.31*pass*ramp(-v,100,149)
 let strata=0
 for(const line of shelves)strata+=spur(u,v,line)
 const seam=z+.32*tooth(.206*x,.145*z)+.087*k
 for(const line of edges)strata+=brink(x,seam,line)
 // A descending trail, cut into the flank of the dark left promontory.
 // Let the shelf break and recede behind the lookout. A constant run
 // on the high return slope produces a straight exposed rock band.
 const turn=s(z,-6,9)
 const flank=x+z*.25+turn*(1.37*tooth(.067*x,.109*z)+.169*j+1.1*sin(.32*z))
 const spread=turn*(1.82+1.16*tooth(.09*x-.08*z,.123*z))
 const bluff=cut(z+.19*max(0,-x-4)+.35*j+.19*k,approach)*
  (1-.49*ramp(flank,.7,6.85+2.59*spread)-.27*ramp(flank,4.81-spread,5.84+3.41*spread)-.24*ramp(flank,5.9,15))
 const fold=.205*tooth(.067*x+.026*z,.115*z)+.049*j+.019*k+.009*tooth(1.52*x,1.92*z)
 const lip=stroke(x,-1.26,4.74,11,16.28)*stroke(v,-28,-21,-15,-10)
 const fan=2.21+fold-.79*lip-.43*stroke(v,-52,-46,-42,-36)*stroke(x,-14,-7,6,14)
  +.33*stroke(x,9.3,14.7,20,27)*stroke(v,-29,-26,-23,-20)
 const spring=.38*stroke(v,-75,-68,-63,-57)*stroke(x,-21,-13,-7,-3)
 // The inside of the meander is a low, depositional point bar.
 // It narrows behind the overlook instead of lifting a continuous lip.
 const bar=.64*stroke(x,-9,-5,2,8)*stroke(z+.18*x,-46,-41,-38,-32)
 return fan+foot+back+bluff+strata+spring-bar
}

// The outside of each bend bites into a bank. Opposite it, a shallow
// strand of fine stones runs into the ford. The line moves independently
// of the water mesh, inside the submerged skirt.
function bankEdge(x,z,centre,half){
 const side=x>centre?1:-1
 const skew=tooth(.94*z,7*side)+.34*tooth(z*3.01,side)
 const retreat=.217*tooth(.41*z,side*3)+.113*skew
 return abs(x-centre)-half-retreat*min(1,half)
}
export function waterMargin(x,z){
 const f=streamReach(z)
 if(!f)return 11
 const {x:cx,half}=bankAt(z)
 return lerp(11,bankEdge(x,z,cx,half),f)
}
const leftBank=[[-64,.34],[-53,.72],[-47,.23],[-43,.34],[-41,.29],[-39,.33],[-37,.15],[-33,.04],[-31,.19],[-29,1],[-26.2,.84],[-24.8,.27],[-22,.23],[-18,.91],[-11,.18],[1,.22],[18,.97],[32,.56]]
const rightBank=[[-64,.78],[-51,.25],[-47,.96],[-45,.74],[-44,.29],[-41,.09],[-39,.68],[-36,.82],[-34,.09],[-32,.15],[-30,.47],[-27,.15],[-25.88,.38],[-25.51,.41],[-25.13,.18],[-24.72,.25],[-24.32,.43],[-23.9,.19],[-22.8,.36],[-22,.11],[-20.5,.19],[-16,.48],[-10,.94],[1,.68],[9,.13],[26,.52],[32,.21]]
export function land(x,z){
 let y=grassY(x,z)
 const f=streamReach(z)
 if(!f)return y
 const {x:cx,half,y:level,slope}=bankAt(z)
 // Match the rise perpendicular to a bend. Cross-stream slices alone
 // make a gentle bank look like a cliff where the stream turns quickly.
 const raw=bankEdge(x,z,cx,half)
 const edge=raw>0?raw/hypot(1,.741*slope):raw
 // Regrade the old hanging basin across its full floodplain, well
 // beyond the incised bank. Water stays below the adjoining meadow.
 if(z< -64){
  const terrace=level+.48+.036*max(0,edge)+.27*tooth(.12*x,.15*z)
  y=lerp(y,max(y,terrace),s(-z,64,86)*(1-s(edge,7,26)))
 }
 if(edge>6.4)return y
 const a=tooth(.87*x+.38*z,1.48*z),b=tooth(2*x-.6*z,3.9*z)
 const ford=1-s(abs(z+33),1.01,3.06)
 const ledge=clamp(cut(z,x>cx?rightBank:leftBank)+.067*a,0,1)*(1-ford)
 const floor=level-lerp(.41,.116,ford)*s(-edge,-.036,min(half,.94))
 const gravel=(.058+.08*a)*ramp(edge,-.16,.42)+.09*ramp(edge,0,1.19)
 const toe=.16+.81*(1-ledge)+.038*a+.027*b
 const width=lerp(.81,.169,ledge)
 const bench=ramp(edge,toe,toe+width)*.68+ramp(edge,toe+width,toe+width+.51)*.32
 const stone=(.049*a+.025*b)*s(edge,-.15,.22)+.014*b
 const height=max(.18,y-level)
 const head=gravel+min(.74,height*.79)*ledge*bench+stone
 const bank=lerp(floor+head,max(y,level+.16),ramp(edge,toe+.44,5.2-2.94*ledge+.5*a))
 // A gravel hollow must not dip below the stream again after the lip.
 const rim=level+min(.076,.41*edge-.043)
 return lerp(y,max(bank,rim),f)
}
export const trail=z=>{
 const u=-z
 // Pass the low end of the front slab before turning toward the river.
 return -5.81*s(u,8.2,23.9)-1.57*s(u,21,27)-.43*s(u,27,30.9)+3.14*s(u,31,35.5)+
  10.91*s(u,33,46)+5.59*s(u,46,56)+1.25*s(u,61,67)
}
export const canopy=(x,z)=>s(4.5-x-.24*z,1,14)*stroke(z,-35,-19,6,19)
export function turf(x,z){
 const w=z+.17*x+1.8*tooth(.17*x,.084*z)
 const l=tooth(.091*x-.041*z,.23*w),m=tooth(.288*x+.14*z,.52*z)
 // The only large scale albedo change is the damp strip by the water.
 // Sunlit patches and penumbras belong to the scene's light, not to turf.
 const wash=tooth(.044*x+.017*z,.607*w+.31*m)
 const wet=1-s(waterMargin(x,z),.18,2.71)
 return .524+.181*l+.101*m+.058*wash-.091*wet
}
export function bareStone(x,z){
 const t=hypot((x-platform[0])/3.24,(z-platform[2])/1.61)
 return s(t,.91,1.27)*s(hypot(x-bole[0],z-bole[2]),6.4,9.8)
}
