import {tint,rubble,roller,V} from './mason.js'
import {ROCK,SOIL} from '../../../src/materials/house-paint.js'
import {elevations,ascent} from './terraces.js'

// Each terrace has a dry stone face, roughly staggered mortar joints and
// a thin platform. The sides run back into the slope, not down to sea level.
function terrace(m,q,extent,depth,r,opening){
 const half=q.a+.036
 const course=.225,count=Math.ceil(depth/course)
 const front=q.b+q.extra+extent
 m.at(q.x,q.y,q.z,Math.atan2(q.s,q.c),()=>{
  m.block(0,-depth*.5,(front+.15)*.5,half*2,depth,front-.15,0x917d65,ROCK)
  m.level(1,()=>{
   for(let row=0;row<count;row++){
    let x=-half
    const h=course*(row+.5)
    while(x<half-.044){
     const width=Math.min(half-x,r(.303,.726))
     const center=x+.5*width
     const ink=tint(rubble[Math.floor(r(0,rubble.length))],r(.772,1.081))
     m.block(center,-h,front+.024,width-.014,course*r(.876,1.01),r(.115,.193),ink,ROCK,.978)
     x+=width
    }
   }
  })
  for(let i=-1;i<=1;i+=2){
   m.block(i*(half-.066),-.5*depth,(front+.114)*.5,.316,depth+.099,front-.08,0xa18b70,ROCK)
   m.block(i*(half-.066),.028,(front+.114)*.5,.368,.111,front-.08,0xba9f7a,ROCK)
  }
  const n=Math.ceil(half*2/.561)
  for(let j=0;j<n;j++){
   const x=((j+.5)*2/n-1)*half
   const tall=opening&&Math.abs(x)<.984?.021:.129
   m.brick(x,tall*.303,front-.026,half*2/n-.008,tall,.388,tint(0xc2ac88,r(.884,1.14)),ROCK)
  }
 })
}

function stair(m,{a,b,y,dx,dz,rise,run:length,n,width},r,bed){
 const run=length/n
 m.at(a,y,b,Math.atan2(dx,dz),()=>{
  function depth(u,x,top){
   if(!bed)return .6
   let lowest=top-.56
   for(const t of [-.5,.5])for(const w of [-.26,.26]){
    const v=u+run*t
    lowest=Math.min(lowest,bed(a+dx*v+dz*(x+w),b+dz*v-dx*(x+w))-y-.136)
   }
   return top-lowest
  }
  for(let i=0;i<n;i++){
   const u=(i+.5)*run,top=(i+1)*rise/n-.008
   const w=width+r(-.048,.062),foundation=depth(u,0,top)
   m.block(0,top-.004-foundation*.5,u,w,foundation-.008,run+.048,0x968469,ROCK)
   const division=r(.226,.792)*w
   for(const [x,span] of [[(division-w)*.5,division],[division*.5,w-division]]){
    const ink=tint(0xc4ab82,r(.869,1.106))
    m.brick(x,top+.014,u-.026,span-.007,.096,run+.096,ink)
   }
   for(const s of [-1,1]){
    const rail=s*(w*.5+.08),foot=bed?depth(u,rail,top)+.061:.661
    m.block(rail,top+(.255-foot)*.5,u,.242,.255+foot,run+.061,0x9d8667)
    m.brick(rail,top+.25,u,.284,.124,run+.062,tint(0xc1a47d,r(.864,1.104)))
   }
  }
 })
}

function flight(m,k,width,r){
 const [a,b]=ascent[k],[c,d]=ascent[k+1]
 const y=elevations[k],rise=elevations[k+1]-y
 const length=Math.hypot(c-a,d-b)
 const n=Math.ceil(rise/.193)
 stair(m,{a,b,y,dx:(c-a)/length,dz:(d-b)/length,rise,run:length,n,width},r)
}
// Pave between the exact ends of two flights. Interpolate each side
// independently so the slabs meet even at the angled turning landings.
function rest(m,f,g,bed,r){
 const {width}=f
 const h=g.y+.053
 function point(t,x,off=0){
  const u=f.a+f.dx*f.run+x*f.dz,v=f.b+f.dz*f.run-x*f.dx
  return V(u+(g.a+x*g.dz-u)*t,h+off,v+(g.b-x*g.dx-v)*t)
 }
 const a=point(0,0),b=point(1,0),n=Math.max(2,Math.round(a.distanceTo(b)/.365))
 function slab(lo,hi,l,r,y,thick,ink){
  const rim=k=>[point(lo,l,k),point(lo,r,k),point(hi,r,k),point(hi,l,k)]
  const cap=rim(y),base=rim(y-thick)
  m.strip(cap,base,ink);m.face(cap.reverse(),ink);m.face(base,ink)
 }
 for(let j=0;j<n;j++){
  const l=j/n,h1=(j+1)/n
  const p=point(l,-width*.65),q=point(h1,width*.65)
  const depth=h-Math.min(h-.21,bed(p.x,p.z),bed(q.x,q.z),bed(p.x,q.z),bed(q.x,p.z))+.322
  slab(l-.004,h1+.004,-width*.51,width*.51,-.052,depth,0x8e8168)
  const joint=r(-.24,.24)
  for(const [a,b] of [[-width*.5,joint-.003],[joint+.003,width*.5]]){
   slab(l+.003,h1-.003,a,b,r(-.006,.006),.105,tint(0xbca27e,r(.897,1.12)))
  }
  if(!f.raised)continue
  for(const s of [-1,1]){
   const x=s*(width*.5+.08)
   slab(l,h1,x-.129,x+.129,.196,depth+.224,0x948165)
   slab(l+.003,h1-.003,x-.14,x+.14,.26,.123,tint(0xbfa688,r(.86,1.108)))
  }
 }
}

// Continue the same stair stone through the arch. Follow both turns
// with one centre line and bed each corner in the actual triangular soil.
function upperLane(m,{heightAt,lots},r){
 const first=ascent[10],bend=ascent[11],last=ascent[12]
 const tower=lots.find(q=>q.kind==='belfry')
 const foot=[tower.x+tower.s*(tower.b+.56),tower.z+tower.c*(tower.b+.56)]
 const centre=z=>{
  const [a,b]=z>bend[1]?[first,bend]:z>last[1]?[bend,last]:[last,foot]
  return a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])
 }
 const top=(x,z,h)=>V(x,heightAt(x,z)+h,z)
 let back=first[1]+.14
 while(back>foot[1]-.26){
  const front=back-r(.278,.4)
  const a=centre(front),b=centre(back)
  const w=.94+.69*Math.min(1,Math.max(0,(7.9-front)/1.64))
  let u=-w+r(-.11,.087)
  while(u<w-.09){
   const v=Math.min(w,u+r(.376,.741))
   const h=r(.029,.059),ink=tint(rubble[Math.floor(r(0,rubble.length))],r(1.03,1.24))
   const course=[top(b+u,back,h),top(b+v,back,h),top(a+v,front,h),top(a+u,front,h)]
   m.face(course,ink,ROCK)
   m.strip(course,course.map(p=>V(p.x,p.y-.135,p.z)),tint(ink,.746),ROCK)
   u=v+r(.009,.019)
  }
  back=front-.012
 }
}

// Stone revetment below a narrow terrace. The back runs into the
// hillside; its irregular face and joints have real thickness, including
// when looking down from the road above. Share the existing wall batch.
function revetment(m,line,heightAt,r){
 for(let i=1;i<line.length;i++){
  const [x,z,h]=line[i-1],[a,b,c]=line[i]
  const length=Math.hypot(a-x,b-z),yaw=Math.atan2(z-b,a-x)
  let foot=h
  for(let k=0;k<=16;k++){
   const t=k/16
   for(const s of [0,.19,.4])foot=Math.min(foot,heightAt(x+(a-x)*t+s*Math.sin(yaw),z+(b-z)*t+s*Math.cos(yaw)))
  }
  const courses=Math.max(1,Math.ceil((Math.max(h,c)-foot+.412)/.253))
  m.at(x,h,z,yaw,()=>{
   function block(left,right,y,high,back,front,ink){
    const rim=(v,w)=>[[left,back],[right,back],[right,w],[left,w]].map(([u,s])=>V(u,v+(c-h)*u/length,s))
    const A=rim(y,front),B=rim(y+high,front-.013)
    m.strip(B,A,ink)
    m.face(A,ink);m.face(B.reverse(),ink)
   }
   block(-.044,length+.044,-courses*.253,courses*.253,-.774,-.024,0x766b59)
   for(let row=0;row<courses;row++){
    const top=-.253*row,cap=!row
    let u=-.026
    while(u<length-.015){
     let end=u+r(.34,.796)
     if(end>length-.169)end=length+.022
     const ink=cap?tint(0xbba47c,r(.874,1.075)):tint(rubble[Math.floor(r(0,rubble.length))],r(.817,.983))
     block(u,end,top-.25,.243+(cap?.042:r(-.012,.009)),cap?-.814:-.062,
      (cap?.089:r(.027,.063))+.002*row,ink)
     u=end+.009
    }
   }
  })
 }
}

function terraceBed(m,[x,a,z,h],heightAt,r){
 const len=a-x,n=Math.ceil(len/.51)
 let foot=h-.335
 for(let j=0;j<=n;j++)foot=Math.min(foot,heightAt(x+len*j/n,z+.669)-.284)
 m.at(x,h,z,0,()=>{
  m.block(len/2,(foot-h)*.5,.271,len,h-foot,.629,0x665939,SOIL)
  for(const x of [.07,len-.07])m.brick(x,(foot-h)*.5,.323,.152,h-foot+.1,.692,0x90775f,ROCK)
  for(let i=0;i<n;i++){
   const u=(i+.5)*len/n
   m.block(u,(foot-h)*.5,.563,len/n-.009,h-foot,.153,tint(0x9c866d,r(.78,1.069)))
   m.brick(u,.036,.566,len/n-.006,.106,.177,tint(0xb29878,r(.85,1.113)))
  }
 })
}

export function streets(m,ground,seed){
 const r=roller(seed+3101)
 if(!ground.houses)for(const [i,e,h,door] of [[18,.087,1.88],[21,.096,2.679,true],[22,.066,3.64],[24,.044,2.71],
  [25,.113,1.69,true],[27,.073,1.23],[28,.134,3.03],[29,.165,1.197],[30,.186,1.63,true]]){
  terrace(m,ground.lots[i],e,h,r,door)
 }
 if(ground.flights)for(const f of ground.flights)stair(m,f,r,ground.heightAt)
 else for(const i of [7,8,9])flight(m,i,1.692,r)
 if(ground.heightAt&&!ground.houses)upperLane(m,ground,r)
 for(const [f,g] of ground.landings??[])rest(m,f,g,ground.heightAt,r)
 for(const line of ground.retaining??[])revetment(m,line,ground.heightAt,r)
 for(const bed of ground.beds??[])terraceBed(m,bed,ground.heightAt,r)
}
