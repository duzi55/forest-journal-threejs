// Grey fired tiles on a wall cap or a small gate. The two slopes share
// one ridge. The wall version keeps a full module at both ends.
import {Group} from 'three'
import {V,mason,tint} from './hamlet/mason.js'
import {housePaint,ROCK,OAK} from '../../src/materials/house-paint.js'

const kiln=[0x313b42,0x25292e,0x353d48,0x424b4f,0x434c4b,0x212833,0x28333c]
const flake=[0x8e928c,0x99a6af,0xb9c1be,0xa3a8a7]
const limed=[0x515954,0x626652,0x50564a,0x47524e]

// Porous fired clay and weathered timber share a flat, charcoal-grey
// pigment. Keep the directional response of each individual curved tile.
export function tilePaint(){
 const material=housePaint()
 material.fragmentShader=material.fragmentShader.replace('vec3 color=mix(shaded,lit,exposed);',`
    vec3 color=mix(shaded,lit,exposed);
    float gray=dot(color,vec3(.25,.58,.17));
    float slip=clamp(.82+.34*v+.21*grain,.64,1.28);
    color=mix(vec3(gray),color,.18)*vec3(.97,.987,1.013)*slip;
    if(mat==3.){
     float ridge=smoothstep(.845,1.,f)*exposed;
     color*=.71+.57*smoothstep(.15,.89,exposed)+.32*ridge;
     color+=.119*ridge;
    }
 `)
 return material
}

export function greyRoof(m,{width,base,rise,reach,z,gate=false}){
 const {block,face,r,pick,level}=m
 const half=width/2,lanes=gate?11:Math.round(width/.166),unit=width/lanes
 const pan=[[-.5,.029],[-.25,.008],[0,0],[.25,.008],[.5,.029]]
 const cover=[[-.232,.013],[-.164,.044],[0,.057],[.164,.044],[.232,.013]]
 const rows=Math.max(2,Math.ceil(Math.hypot(reach,rise)/.194))
 const lift=x=>gate?.091*(x/half)**6:0
 const y=(x,t)=>base+lift(x)*(1-.55*t)+rise*t*(.69+.31*t)
 for(const side of [-1,1]){
  const pt=(x,t,h=0)=>V(x,y(x,t)+h,z+side*reach*(1-t))
  // A continuous bed closes the underside. Keep its flared corners and
  // the first row of tiles on the coarse model and in the solar pass.
  for(let j=0;j<lanes;j++){
   const left=j*unit-half,right=left+unit,x=left+unit/2
   const fore=.021/reach
   const eave=!gate&&(!j||j===lanes-1)?0:r(-.011,.009)/reach
   const bed=(t,h)=>[pt(left,t,h),pt(right,t,h)]
   for(let k=0;k<rows;k++){
    const lo=k/rows,hi=(k+1)/rows
    const A=bed(k?lo:fore,-.005),B=bed(hi,-.005)
    const C=bed(k?lo:fore,-.074),D=bed(hi,-.074)
    face([...A,B[1],B[0]],0x343638,ROCK)
    face([...C,D[1],D[0]],0x3c3632,OAK)
    if(!k)face([...A,C[1],C[0]],0x312f30,OAK)
    if(!j)face([A[0],B[0],D[0],C[0]],0x3a393a,ROCK)
    if(j===lanes-1)face([A[1],B[1],D[1],C[1]],0x3a393a,ROCK)
    const edge=k?lo-r(.012,.025)/reach:eave
    const clay=tint(pick(r()<.056?limed:kiln),r(.92,1.11))
    // Concave pan with a heavy drip lip. The narrower convex cover
    // straddles the join, overlapping the next course by a few cm.
    function tile(center,profile,ink){
     const line=(t,h)=>profile.map(([u,v])=>pt(center+u*unit,t,v+h))
     const lip=line(edge,.014),top=line(hi,.001)
     for(let n=0;n<profile.length-1;n++){
      const a=lip[n],b=lip[n+1]
      face([a,b,top[n+1],top[n]],ink,ROCK,
       {ao:profile===pan?[.73,.73,.62,.62]:[1,1,.81,.81]})
      // Slightly pointed drip tiles alternate with the round cap ends.
      function lower(p,i){
       const tip=!k&&profile===pan?.028*(1-2*Math.abs(profile[i][0]))**2:0
       return p.clone().add(V(0,-.017-tip,side*tip*.27))
      }
      const c=lower(b,n+1),d=lower(a,n)
      face([a,b,c,d],ink,ROCK)
      if(!k&&r()<.44)level(2,()=>{
       const lipMark=(u,t)=>a.clone().lerp(b,u).lerp(d.clone().lerp(c,u),t)
        .add(V(0,0,.001*side))
       const u=r(0,.46),v=r(.51,1)
       face([lipMark(u,.24),lipMark(v,.32),lipMark(u+.11,.62)],pick(flake),ROCK)
      })
      // Lime bloom on broken tile lips. The flecks follow the clay,
      // so a moving sun can still put the entire mark in shade.
      if(r()<.24)level(2,()=>{
       const point=(u,t)=>{
        const low=a.clone().lerp(b,u),high=top[n].clone().lerp(top[n+1],u)
        return low.lerp(high,t).add(V(0,.001,0))
       }
       const u=r(.04,.48),v=r(.59,.99)
       face([point(u,.01),point(v,.01),point((u+v)*.5,r(.05,.36))],pick(flake),ROCK)
      })
     }
    }
    level(k?1:0,()=>{
     tile(x,pan,clay)
     const glaze=tint(pick(kiln),r(.92,1.15))
     tile(left,j?cover:cover.slice(2),glaze)
     if(j===lanes-1)tile(right,cover.slice(0,3),glaze)
    })
   }
   // Two half-discs at a module join make one complete end tile without
   // overhanging the neighbouring wall or depending on its random seed.
   if(!gate&&(!j||j===lanes-1)){
    const a=pt(j?right:left,-.003/reach,.033)
    function halfDisc(radius,offset,ink){
     const rim=Array.from({length:6},(_,i)=>{
      const u=i*Math.PI/5
      return a.clone().add(V((j?-1:1)*radius*Math.sin(u),radius*Math.cos(u),side*offset))
     })
     m.strip(rim,rim.map(v=>v.clone().add(V(0,0,-side*(offset||.024)))),ink,ROCK)
     face(rim,ink,ROCK)
    }
    halfDisc(.043,0,0x35383d)
    level(2,()=>{halfDisc(.032,.005,0x24282d);halfDisc(.011,.01,0x545a57)})
   }
   // Rounded tile ends interrupt the thin straight timber line.
   if(j){
    const a=pt(left,eave-.003/reach,.033)
    m.rod(a.clone().add(V(0,0,-side*.024)),a,.042,0x35383d,.043,9,ROCK)
    level(2,()=>{
     m.rod(a,a.clone().add(V(0,0,side*.005)),.032,0x24282d,.03,9,ROCK)
     const start=r(0,Math.PI*2)
     const fleck=(u,radius)=>a.clone().add(V(radius*Math.cos(start+u),radius*Math.sin(start+u),side*.001))
     face([fleck(0,.038),fleck(.32,.033),fleck(.86,.037),fleck(.28,.04)],pick(flake),ROCK)
     m.rod(a.clone().add(V(0,0,side*.005)),a.clone().add(V(0,0,side*.01)),.013,0x545a57,.008,7,ROCK)
    })
   }
  }
 }
 // Mortared spine and rounded ridge tiles.
 const count=Math.round(width/.255)
 for(let i=0;i<count;i++){
  const a=width*i/count-half,b=width*(i+1)/count-half
  const ridge=x=>V(x,y(x,1)+.084,z)
  const h=rise+base+.045+lift((a+b)/2)*.45
  block((a+b)/2,h,z,b-a,.101,.144,0x515455,ROCK)
  const A=ridge(a),B=ridge(b)
  m.rod(A,B,.076,tint(pick(kiln),1.12),.081,10,ROCK)
 }
}

export function tiledEaves({seed=173,roofDepth=1}={}){
 const root=new Group(),m=mason(root,tilePaint(),seed,'黛瓦墙檐')
 m.block(0,.029,-.115,6,.066,.332,0x8b8a82,ROCK)
 m.block(0,.067,-.115,6,.041,.405,0x49494b,ROCK)
 const reach=.305*roofDepth
 greyRoof(m,{width:6,base:.086,rise:.167*roofDepth,reach,z:.19-reach})
 m.finish()
 return root
}
