import {Group,ShapeUtils,Vector2} from 'three'
import {mason,V,tint} from './hamlet/mason.js'
import {OAK,ROCK} from '../../src/materials/house-paint.js'
import {greyRoof,tilePaint} from './court-tiles.js'

const lacquer=0x11161b,ebony=0x202428,axis=.704
// Sweep a single closed section. The back, rebated centre stile and the
// grooves between boards share edges, even seen edge-on from inside.
function door(root,material,s,seed){
 const hinge=new Group()
 hinge.position.x=s*axis
 root.add(hinge)
 const m=mason(hinge,material,seed,s<0?'左扇':'右扇')
 const {face,r,pick}=m,outline=[],ink=[]
 function edge(x,z,col){
  outline.push(new Vector2(s*x,z))
  ink.push(col)
 }
 const groove=0x07090a
 // Only the rear edges meet at rest. The bevel stays inside the radius
 // of the hinge so the leading corners clear each other as they turn.
 edge(0,0,groove)
 edge(.006,.078,groove)
 edge(.049,.078,0x10161b)
 for(let j=0;j<5;j++){
  const l=j?j*.14+.002:.049,u=j===4?axis:(j+1)*.14-.002
  const z=r(.055,.063),col=tint(pick([0x08101b,0x0e121a,0x0b0e13,0x101821]),r(.84,1.13))
  edge(l,z,groove)
  edge(u,z,col)
  if(j<4)edge(u+.002,.046,groove)
  m.level(2,()=>{
   for(let k=0;k<16;k++){
    const x=s*r(l+.007,u-.007),y=r(.515,2.85),h=Math.min(2.93-y,.025+r()**2*.375)
    const d=z+.002+.00015*k
    face([V(x,y,d),V(x+r(.001,.006),y+h*.37,d),V(x+r(-.005,.005),y+h,d)],
     tint(col,r()<.56?.65:1.83),OAK)
   }
  })
 }
 edge(axis,0,ebony)
 const ring=y=>outline.map(p=>V(p.x,y,p.y))
 const a=ring(.502),b=ring(2.944)
 for(let i=0;i<a.length;i++){
  const j=(i+1)%a.length
  const q=[a[i],a[j],b[j],b[i]]
  face(s>0?q:q.reverse(),ink[j],OAK)
 }
 for(const tri of ShapeUtils.triangulateShape(outline,[])){
  face(tri.map(i=>a[i]),ebony,OAK)
  face(tri.map(i=>b[i]).reverse(),ebony,OAK)
 }
 m.finish().position.x=-hinge.position.x
}

export function courtyardGate({seed=123}={}){
 const root=new Group(),material=tilePaint(),m=mason(root,material,seed,'乌木院门')
 const {bar,block,rod,face,strip}=m
 // Level the tread tops exactly. Each course starts at the last ring of
 // the one below it, without a second horizontal face at the joint.
 for(const [h,w,d] of [[.19,2.087,1],[.38,1.908,.613]]){
  const rim=(y,inset)=>{
   const x=w/2-inset,z=d-inset
   return [[-x,0],[x,0],[x,z-.023],[x-.022,z],[-x+.027,z],[-x,z-.018]].map(([u,v])=>V(u,y,v))
  }
  const foot=rim(h-.19,.017),lip=rim(h-.052,.017),edge=rim(h-.043,0),top=rim(h,.006)
  strip(foot,lip,0x727572,ROCK)
  strip(lip,edge,0x565951,ROCK)
  strip(edge,top,0x99988e,ROCK)
  face(top,0x99988e,ROCK)
 }
 // The sill crosses the full thickness of the wall as one stone. Its
 // ends abut the piers and its underside already lies on the top step.
 const cross=(y,z)=>[V(-.71,y,z),V(.71,y,z)]
 const span=(y,z,Y,Z,ink,kind=OAK)=>face([...cross(y,z),...cross(Y,Z).reverse()],ink,kind)
 span(.38,.263,.494,.263,0x494540,ROCK)
 span(.494,.263,.494,-.259,0x494540,ROCK)
 span(.494,-.259,.38,-.259,0x494540,ROCK)
 // The door stop hangs from the lintel, clear of the moving panels.
 span(2.955,.09,2.932,.09,lacquer)
 span(2.932,.09,2.932,.148,lacquer)
 span(2.932,.148,2.955,.148,lacquer)
 for(const s of [-1,1]){
  const x=s*.803
  // Both faces of each post turn into the reveal. The stone foot flares
  // outwards on both sides, keeping 6 mm clear of the hinge throughout.
  const pier=(y,w,d)=>{
   const back=-.331-(d-.254)*.35,outer=w-.043
   const row=[[.71,back+.01],[.72,back],[outer-.01,back],[outer,back+.01],
    [outer,-.233],[.774,-.233],[.774,.003],[w,.003],[w,d-.012],
    [w-.012,d],[.72,d],[.71,d-.01]].map(([u,z])=>V(s*u,y,z))
   return s>0?row:row.reverse()
  }
  const a=pier(.38,.938,.334),b=pier(.651,.938,.334),c=pier(.667,.915,.318)
  const d=pier(.708,.915,.318),e=pier(.724,.897,.254)
  strip(a,b,0x737671,ROCK)
  strip(b,c,0x898881,ROCK)
  strip(c,d,0x898881,ROCK)
  strip(d,e,0x62635d,ROCK)
  strip(e,pier(2.955,.897,.254),ebony,OAK)
  const trim=y=>[[.71,.09],[.686,.09],[.686,.148],[.71,.148]].map(([u,z])=>V(s*u,y,z))
  const lower=trim(.494),upper=trim(2.932)
  for(let i=0;i<3;i++)face([lower[i],lower[i+1],upper[i+1],upper[i]],0x111418,OAK)
  // Stepped timber corbels carry the eaves purlin beyond the posts.
  block(x,3.037,.351,.215,.104,.262,ebony,OAK)
  block(x,3.14,.464,.266,.098,.482,0x303639,OAK)
  bar(V(x,2.692,.23),V(x,3.069,.58),.095,.132,0x27282a,OAK)
  bar(V(x,2.808,.191),V(x-s*.292,3.008,.191),.087,.113,ebony,OAK)
  block(x,3.223,.55,.325,.064,.642,ebony,OAK)
 }
 // One stepped lintel spans the wall. Its back edge carries a short
 // second run of rafters as the roof projects into the white courtyard.
 const tier=(y,w,back,front)=>[V(-w,y,back),V(w,y,back),V(w,y,front),V(-w,y,front)]
 const a=tier(2.955,.9565,-.348,.211),b=tier(3.089,.9565,-.348,.211)
 const c=tier(3.101,.982,-.365,.219),d=tier(3.159,.982,-.365,.219)
 const e=tier(3.172,1.064,-.4,.219),f=tier(3.188,1.064,-.4,.219)
 face(a,lacquer,OAK)
 strip(a,b,lacquer,OAK)
 strip(b,c,ebony,OAK)
 strip(c,d,0x2e3033,OAK)
 strip(d,e,lacquer,OAK)
 strip(e,f,ebony,OAK)
 face(f,ebony,OAK)
 block(0,3.229,.735,2.141,.093,.121,ebony,OAK)
 for(const x of [-.506,-.157,.157,.506]){
  block(x,3.031,.254,.085,.082,.089,0x333638,OAK)
  rod(V(x,3.031,.296),V(x,3.031,.319),.034,0x313538,.024,8,OAK)
 }
 for(let i=-6;i<=6;i++){
  const x=i*.164
  bar(V(x,3.486,.021),V(x,3.218,.857),.068,.074,ebony,OAK)
 }
 greyRoof(m,{width:2.25,base:3.253,rise:.484,reach:.665,z:.218,gate:true})
 for(const s of [-1,1])bar(V(s*.81,2.79,-.315),V(s*.92,3.012,-.346),.079,.089,ebony,OAK)
 for(let i=-6;i<=6;i++){
  const x=i*.164,lift=.091*(x/1.125)**6
  bar(V(x,3.185+.65*lift,-.408),V(x,3.314+.72*lift,-.219),.06,.076,ebony,OAK)
 }
 m.finish()
 for(const s of [-1,1])door(root,material,s,seed*7+s)
 return root
}
