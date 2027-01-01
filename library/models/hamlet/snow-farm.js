// Winter members of the hamlet kit. Same local wall frames, warped
// ridge, fascia, timber joinery and depth-only shadow drafts as the barn.
import {terrainStrokes} from '../../../src/environment/terrain-strokes.js'
import {V,mason,tint,iron} from './mason.js'
import {walls,beam} from './joinery.js'
import {roof} from './roof.js'
import {eaves} from './tiles.js'
import {housePaint,OAK,CHALK,IRON,GLASS,ROCK} from '../../../src/materials/house-paint.js'

const snow=0xf9f7f1,wood=0x423637
export function snowSheet(m,sheet,side){
 // The deck and the cap share their grid, including the two gable corners.
 // The snow rolls out over the fascia, then turns down to the solid timber.
 const span=sheet(0,0).distanceTo(sheet(1,0))
 const length=sheet(.5,0).distanceTo(sheet(.5,1))
 const n=Math.ceil(span*4.3),k=23
 const thin=span<6?.88:1
 const wind=terrainStrokes(519+side,-1,span+1,.61)
 const chips=terrainStrokes(251+side,-1,span+1,.26)
 function section(i,j){
  const u=i/n,t=j/k,v=sheet(u,t)
  const drift=.047*Math.cos(6*u-2*t)+.026*Math.sin(13*u+2.5*t)
  const cornice=.037*Math.sin(31*u+side)+.018*Math.cos(47*u-3*t)
  const edge=1-t,ridge=wind(u*span)+.46*chips(u*span)
  const roll=edge**6*ridge
  const crown=v.clone()
  crown.y+=thin*(.313+drift+.085*roll+edge**5*cornice+.037*edge**2*Math.cos(5*u+4*t))
  crown.x+=.052*thin*(2*u-1)
  crown.z+=side*edge*thin*(.107+edge**3*cornice+.051*roll)
  const board=v.clone()
  board.y-=.131*thin
  // The lip curls across the timber in a few linked planes. Their
  // different depths give it a real silhouette and a shadow underneath.
  const fold=crown.clone().lerp(v,.33+.097*roll)
  const lower=crown.clone().lerp(v,.81)
  fold.z+=side*edge*(.069+.026*ridge)
  // Keep the return tucked under the projecting lip. If its height and
  // overhang vary independently the underside flips from sun to shade
  // every few panels. Shape both with the same local bank thickness.
  const reach=thin*(.125+.032*roll+.35*cornice)
  lower.z=v.z+side*edge*reach
  const end=(2*u-1)**9
  fold.x+=end*.032;lower.x+=end*.047
  lower.y=v.y+(.36+.035*roll)*reach
  // The ridge, verge and lip bound a single field of brushwork.
  const margin=Math.min(span*u,span*(1-u),length*edge,length*t)
  return {crown,fold,lower,foot:v,board,margin}
 }
 const grid=Array.from({length:n+1},(_,i)=>Array.from({length:k+1},(_,j)=>section(i,j)))
 function fascia(a,b){
  const stroke=(upper,lower,col)=>{
   const points=[a[upper],b[upper],b[lower],a[lower]]
   const along=Math.abs(a.foot.x-b.foot.x)>.001
   m.face(points,col,CHALK,{uv:points.map(p=>[2.48*(along?p.x:p.z),5.73*p.y+.53*p.x])})
  }
  stroke('crown','fold',0xf3f5fb)
  stroke('fold','lower',0xe4e9f4)
  stroke('lower','foot',0xd5deee)
  m.face([a.foot,b.foot,b.board,a.board],wood,OAK)
 }
 for(let i=0;i<n;i++)for(let j=0;j<k;j++){
  const a=grid[i][j],b=grid[i+1][j],c=grid[i+1][j+1],d=grid[i][j+1]
  // Keep the stroke axes continuous from ridge to eave even where the
  // rolled edge turns far enough to change the dominant normal axis.
  const top=[a.crown,b.crown,c.crown,d.crown]
  m.face(top,snow,CHALK,{margin:[a.margin,b.margin,c.margin,d.margin],
   uv:top.map(p=>[p.y*1.09,p.x*1.56+.16*p.y])})
  m.face([a.board,d.board,c.board,b.board],wood,OAK)
  if(!j)fascia(a,b)
  if(!i)fascia(a,d)
  if(i===n-1)fascia(b,c)
 }
 eaves(m,sheet,span,length)
}
function sash(m,x,y,w,h,rows){
 const trim=0xaaa49a
 m.at(x,y,.098,0,()=>{
  m.block(0,0,.01,w+.19,h+.2,.082,0x241f25,OAK)
  m.block(0,0,.07,w,h,.045,0x3b4651,GLASS)
  for(const s of [-1,1]){
   m.block(s*w*.5,0,.12,.083,h+.167,.147,trim,OAK)
   m.block(0,s*h*.5,.14,w+.196,.085,.175,trim,OAK)
   m.brick(0,s*h*.5+.074,.175,w+.235,.093,.194,snow,CHALK,.13)
  }
  for(let i=1;i<rows;i++)m.block(0,h*(i/rows-.5),.102,w,.023,.052,0x827c76,OAK)
  m.block(0,0,.133,.043,h,.071,trim,OAK)
 })
}
// A short transverse gable. The roof continues inside the main slope,
// so the valley is the intersection of two closed, snow-loaded decks.
export const wing={x:-3.36,z:2.22,w:4.23,d:4.58,h:1.403,rise:2.344}
function crossGable(m){
 const {x,z,w,d,h,rise}=wing
 m.at(x,0,z,0,()=>{
  m.block(0,h*.5,0,w,h+.36,d,0x352e2b,OAK)
  roof(m,h,w,d,rise,0,0,beam,.302,snowSheet)
  for(const s of [-1,1]){
   for(let i=0;i<21;i++){
    const u=w*((i+.5)/21-.5)
    m.box(u,h*.5,s*d*.5,w/21-.007,h+.04,.093,tint(0x4c3e38,m.r(.74,1.19)))
   }
   m.block(0,h-.024,s*(d*.5+.052),w,.139,.153,0x332928,OAK)
  }
  m.at(-w*.5,0,0,-Math.PI/2,()=>{
   for(let i=-10;i<=10;i++){
    const height=h+(rise-.14)*(1-Math.abs(i)/10.5)
    const ink=tint(0xc9874e,m.r(.72,1.23))
    m.box(i*d/21,height*.5,.031,d/21-.006,height,.09,ink)
   }
   for(const a of [-1,1]){
    m.block(a*.714,1.142,.119,.109,2.33,.123,wood,OAK)
    m.bar(V(0,3.56,.087),V(a*2.24,1.45,.087),.119,.156,beam)
   }
   for(const v of [.374,1.366,2.287])m.block(0,v,.137,v>2?2.543:d,.128,.13,wood,OAK)
  })
 })
}
export function snowFarm(m){
 const w=5.36,d=14.92,h=2.386,rise=3.296
 const {bar,block,at,pick,r}=m
 block(0,h*.5-.05,0,w-.047,h+.08,d-.046,0x241f24,OAK)
 block(0,-.124,0,w+.11,.396,d+.16,0x746b65,ROCK)
 at(0,0,0,Math.PI/2,()=>roof(m,h,d,w,rise,0,0,beam,.398,snowSheet))
 // Carry each side wall up into the deck, also behind the corner posts.
 for(const side of [-1,1]){
  block(side*(w*.5-.055),h+.09,0,.208,.618,d+.094,wood,OAK)
  block(side*(w*.5+.092),h+.065,0,.137,.198,d+.167,0x332927,OAK)
 }
 walls(m,w,d,(span,i)=>{
  const end=i%2===0,n=Math.ceil(span/.211)
  const gaps=Array.from({length:n+1},(_,j)=>span*(j/n-.5)+(j&&j<n?r(-.021,.021):0))
  for(let j=0;j<n;j++){
   const a=gaps[j],b=gaps[j+1],x=(a+b)/2,z=r(.004,.024)
   const y=h+(end?(rise-.131)*(1-Math.abs(2*x/span)):0)
   const tone=tint(pick([0x574845,0x493e3b,0x423638,0x4c4240,0x675649]),r(.85,1.07))
   m.box(x,y*.5,z,b-a-.008,y,.074,tone,OAK,.011)
   m.level(1,()=>{
    for(let j=0;j<8;j++){
     const l=r(.107,.66),s=r(.11,y-l),u=r(a+.011,b-.011)
     bar(V(u,s,z+.037),V(u+r(-.013,.013),s+l,z+.039),r(.006,.028),.008,tint(tone,r(.47,1.72)),OAK,.3)
    }
   })
  }
  for(const s of [-1,1])m.box(s*(span/2-.028),h*.5,.042,.156,h+.14,.157,wood)
  if(end){
   sash(m,0,3.218,.77,.94,2)
   sash(m,.838,1.205,.872,1.021,5)
   if(!i)block(-1.22,.961,.061,.87,1.863,.038,0x382f30,OAK)
  }else{
   const bay=i===3?6.13:-3.55
   at(bay,0,0,0,()=>{
    if(i!==3){
     sash(m,-2.52,1.336,.78,1.03,3)
     sash(m,2.21,1.336,.78,1.03,3)
    }
    block(0,1.067,.077,1.34,2.23,.071,0x211d21,OAK)
    for(let j=-3;j<=3;j++)m.box(j*.17,1.044,.146,.164,2.079,.06,0x694437)
    block(.461,1.11,.203,.057,.226,.08,iron,IRON)
    block(0,.065,.423,1.58,.173,.653,0xb4b1aa,ROCK)
    block(0,2.248,.112,1.6,.134,.29,snow,CHALK)
   })
   for(const u of [-4.71,-2.21])sash(m,i===3?u:-u,1.41,.82,1.07,3)
  }
 })
 crossGable(m)
}

// Run along X. A terrain sampler can raise each end of a bay independently.
export function rails(m,length,bays,ground=()=>0){
 const {r,cyl}=m
 let prev
 for(let i=0;i<=bays;i++){
  const x=length*(i/bays-.5),y=ground(x),z=r(-.045,.045)
  const height=r(.861,1.181),lean=r(-.07,.052),w=r(.052,.087)
  const at=f=>V(x+lean*f,y+height*f,z+.038*f)
  const tone=tint(0x564539,r(.71,1.2))
  cyl(at(-.34),at(1),w*1.18,w,tone,OAK,7)
  cyl(at(1),at(1.047),w*1.07,w*.82,snow,CHALK,7)
  const ends=[]
  for(const [j,h] of [.295,.724].entries()){
   const q=at(h+r(-.042,.04)),s=j?1:-1
   q.z+=s*(w+.026)
   if(prev){
    const a=prev[j].clone(),b=q.clone()
    a.x-=.17;b.x+=r(.09,.26)
    const mid=a.clone().lerp(b,r(.38,.64))
    mid.y+=r(-.06,.04);mid.z+=r(-.027,.025)
    const radius=r(.036,.052)
    cyl(a,mid,radius,radius*.93,tone)
    cyl(mid,b,radius*.93,radius*.79,tone)
    for(const [p,t] of [[a,mid],[mid,b]]){
     const u=p.clone(),v=t.clone()
     u.y+=radius*.84;v.y+=radius*.84
     cyl(u,v,radius*r(.84,1.29),radius*.93,snow,CHALK,9)
    }
   }
   ends.push(q)
   m.level(1,()=>{for(const sign of [-1,1]){
    const a=at(h+.047*sign),b=at(h-.065*sign)
    a.z-=s*w;b.z+=s*(w+.078)
    cyl(a,b,.011,.01,iron,IRON,5)
   }})
  }
  prev=ends
 }
}
export function snowLight(material){
 material.defines.SNOW_LIGHT=1
 material.uniforms.squall={value:0}
 return material
}
export function railFence(parent,seed){
 const m=mason(parent,snowLight(housePaint()),seed,'覆雪木栅')
 rails(m,5.1,3)
 m.finish()
}
