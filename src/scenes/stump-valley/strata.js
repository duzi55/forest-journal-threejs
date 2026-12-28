// Oblique gullies across the scarp. The two walls have unequal runs.
// Each incision widens below its head, leading into a fan at the toe.
// Columns are azimuth, left/right half-widths, lateral drift and depth.
const gullies=[
 [-.647,.042,.027,-.029,.63],[-.571,.063,.023,.078,1],
 [-.504,.019,.041,.032,.48],[-.428,.023,.052,.103,1],
 [-.347,.042,.017,.074,.62],[-.284,.019,.059,.023,.91],
 [-.178,.051,.017,-.059,.67],[-.115,.017,.032,.019,.44],
 [-.026,.061,.019,.113,.76],[.066,.02,.046,-.061,.92],
 [.198,.063,.033,-.021,.68],[.285,.026,.051,.041,.94],
 [.386,.058,.027,.06,.71],[.47,.034,.016,.017,.58],
 [.537,.018,.049,-.044,.85],[.675,.065,.029,-.071,.67]
]
const clamp=x=>Math.max(0,Math.min(x,1))
const rise=(x,a,b)=>clamp((x-a)/(b-a))

export function drainage(a,k,u){
 const t=1-u
 let cut=0
 const strike=k===1?-.84*a+.158:k===2?a:k===3?.73*a-.192:-.92*a-.101
 for(const [center,left,right,drift,depth] of gullies){
  const offset=strike-center+drift*t
  const run=(offset<0?left:right)*(.64+1.4*t)
  cut=Math.max(cut,depth*(1-Math.abs(offset)/run))
 }
 return cut
}

// Independent lifts of the cap rock, thick bed and scree. Both ends
// coincide with the ridge shared by neighbouring valleys.
export function escarpment(u,lower,upper,floor,fault,cut){
 const foot=lower+(floor-lower)*rise(u,0,.326)
 const relief=upper-floor
 const cap=.19+Math.max(-.065,fault),slab=.32-.52*fault
 const lift=.19*rise(u,.326,.749)+(.49-cap)*rise(u,.671,.792)+
  .085*rise(u,.792,.928)+slab*rise(u,.892,.928)+
  (cap+.235-slab)*rise(u,.928,.976)
 const plane=foot+relief*lift
 return plane-cut*relief*rise(u,.38,.76)*
  (.133*rise(u,1,.85)+.055*rise(u,1,.957))
}

// Joint lines along the exposed beds. Every station is a point on the
// lip and the local throw. Runs taper into the slope at both ends.
// The scarp, its shallow bevel, cap and apron are continuous strips.
export function outcrops(points,bands,ids,rockwork){
 function bed(layer,drift,run,stations){
  const near=layer<1
  const stationsAlong=[],joints=new Set()
  for(let j=1;j<stations.length;j++){
   const a=stations[j-1],b=stations[j]
   const n=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/(near?1.95:5.33))
   joints.add(stationsAlong.length)
   for(let i=0;i<n;i++)stationsAlong.push(a.map((v,k)=>v+(b[k]-v)*i/n))
  }
  stationsAlong.push(stations.at(-1))
  const sections=stationsAlong.map(([x,y,z,h],i)=>{
   const joint=Math.sin(.41*x+.55*y)+.51*Math.cos(1.71*x+z)
   const split=Math.abs(Math.sin((near?.41:.112)*x+y*.083))
   const cap=near?1-.28*split:.91-.41*split
   const end=i===0||i===stationsAlong.length-1
   const r=run*(.74+.13*joint)
   y-=.051*h*(joint+.8)
   z-=run*(.305-.061*joint)
   if(end){z-=run*.58;y-=h*.28}
   // Vary the thickness of the lower wedge along each bed. Broken
   // ledges taper out as the weathered wall merges into the slope.
   const throwY=h*(.26+.32*split+.05*joint)
   const root=z+r*.93
   return [
    [x+drift,-12,z,0,0],
    [x+drift,y-h*1.13,root,.98,0],
    [x+drift*.79,y-h*.78,z+r*.51,.72,0],
    [x+drift*.68,y-throwY-h*.054,z+r*.45,.15,0],
    [x+drift*.52,y-throwY,z+r*(.16+.26*split),0,.39],
    [x+drift*.19,y-h*.17,z+r*.14,0,0],
    [x,y-h*.071,z,0,0],
    [x-.034*drift,y,z-.13*r,0,.24],
    [x-.12*drift,y+h*(near?.049:.008+.072*split),z-r*cap,0,.89],
    [x-.12*drift,-12,z-r*1.53,0,0]
   ]
  })
  // Weld the strips inside each face, keep the break at major joints.
  function strip(station){
   const p=points.length/3
   for(const [x,y,z,talus,soil] of station){
    points.push(x,y,z)
    bands.push(layer,.51,1,+near)
    rockwork.push(0,talus,soil)
   }
   return p
  }
  let a=strip(sections[0])
  for(let i=1;i<sections.length;i++){
   const b=strip(sections[i])
   for(let j=0;j<sections[i].length-1;j++)ids.push(a+j,b+j,a+j+1,a+j+1,b+j,b+j+1)
   a=joints.has(i)?strip(sections[i]):b
  }
  // Close each end against the buried base. These faces can come
  // into view when looking across the pass from the far bank.
  for(const end of [0,sections.length-1]){
   const p=strip(sections[end])
   for(let j=1;j<sections[end].length-1;j++){
    if(end)ids.push(p,p+j+1,p+j)
    else ids.push(p,p+j,p+j+1)
   }
  }
 }
 bed(2.95,-7,17,[
  [-243,59,-395,28],[-221,68,-378,28],[-216,70,-374,24],[-214,70,-377,29],[-211,68,-378,19],
  [-201,63,-381,30],[-198,63,-381,24],[-195,60,-379,28],[-193,62,-378,21],[-188,56,-391,17],[-181,48,-405,12]
 ])
 bed(2.88,-8,18,[
  [-202,37,-390,14],[-188,49,-375,23],[-179,52,-373,24],
  [-176,52,-376,19],[-172,52,-381,24],[-165,50,-382,23],[-160,45,-390,21],[-155,42,-389,28],[-142,29,-413,17]
 ])
 bed(2.95,-6,18,[
  [-195,61,-406,14],[-181,67,-389,24],[-176,69,-392,25],
  [-171,63,-397,16],[-166,62,-395,22],[-163,56,-396,21],[-160,54,-399,25],[-144,40,-427,21]
 ])
 bed(2.94,2,11,[
  [-154,33,-413,12],[-148,41,-397,18],[-142,39,-405,17],[-136,38,-406,14],
  [-128,34,-415,18],[-118,24,-432,20],[-115,21,-453,13]
 ])
 bed(1.92,-4,10,[
  [-148,23,-329,14],[-133,24,-307,10],[-131,24,-306,14],[-126,24,-308,11],
  [-122,23,-306,13],[-116,19,-310,11],[-106,16,-326,7]
 ])
 bed(1.9,-4,12,[
  [-186,31,-319,17],[-166,34,-305,21],[-161,33,-308,21],[-157,32,-305,16],
  [-151,29,-304,12],[-145,24,-310,13],[-133,18,-329,14]
 ])
 bed(.31,-2.2,5,[
  [-111,10,-195,5],[-103,13.7,-174,6],[-97,13.6,-169,6.2],[-95,13.7,-171,5.4],
  [-89,12.95,-173,5.8],[-85,11.4,-173,4.2],[-80,9,-185,5]
 ])
 bed(.31,-2.8,4,[
  [-89,8.1,-162,2.3],[-80,11.2,-151,3.2],[-76,11.32,-149,4.2],
  [-72,10.8,-150,4.6],[-69,10.7,-148,4.3],[-64,8.4,-148,4.2],[-62,5.2,-154,3]
 ])
 bed(.31,1.4,3.1,[
  [-77,6,-149,2.8],[-68,8.5,-139,2.5],[-62,8.1,-136,2.7],[-61,7.71,-137,3.4],
  [-56,7.43,-138,2.7],[-54,6.4,-140,2.4],[-53,2.2,-142,2]
 ])
}
